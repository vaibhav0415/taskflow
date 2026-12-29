import { Router } from "express";
import bcrypt from "bcryptjs";
import { ipKeyGenerator, rateLimit } from "express-rate-limit";
import { z } from "zod";
import User from "../models/user.model.js";
import { config } from "../config/env.js";
import { authenticate, clearSession, setSession } from "../middleware/auth.js";
import { createAccount, finishSignup, startSignup } from "../services/signup.service.js";
import { asyncHandler, HttpError } from "../utils/http.js";

const router = Router();

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  skip: () => config.isTest,
  // Behind several proxies many people can share an IP, so count per account too.
  keyGenerator: (req) =>
    req.user
      ? String(req.user._id)
      : `${ipKeyGenerator(req.ip)}:${String(req.body?.email ?? "").trim().toLowerCase()}`,
  message: { message: "Too many attempts, try again later" },
});

// Caps that changing the email address cannot reset. Generous, because proxies share IPs.
const ipLimiter = (limit, windowMs) =>
  rateLimit({
    windowMs,
    limit,
    skip: () => config.isTest,
    message: { message: "Too many attempts, try again later" },
  });
const authIpLimiter = ipLimiter(200, 15 * 60 * 1000);
// Every signup sends a mail, and the mail quota is small.
const signupIpLimiter = ipLimiter(20, 60 * 60 * 1000);

const credentials = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email()),
  password: z.string().min(1).max(72),
});
const registration = credentials.extend({
  username: z.string().trim().min(3).max(40),
  password: z.string().min(8).max(72),
});

router.post(
  "/signup",
  signupIpLimiter,
  limiter,
  asyncHandler(async (req, res) => {
    const data = registration.parse(req.body);
    if (await User.exists({ email: data.email })) {
      throw new HttpError(409, "Email already registered");
    }
    const account = { ...data, password: await bcrypt.hash(data.password, 12) };
    if (config.verifyEmail) {
      const token = await startSignup(account);
      return res.status(202).json({ verify: true, token });
    }
    const user = await createAccount(account);
    setSession(res, user);
    res.status(201).json({ user });
  })
);

const verification = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email()),
  code: z.string().trim().regex(/^\d{6}$/, "Enter the 6 digit code"),
  token: z.string().max(100),
});

router.post(
  "/verify",
  authIpLimiter,
  limiter,
  asyncHandler(async (req, res) => {
    const { email, code, token } = verification.parse(req.body);
    const user = await finishSignup(email, code, token);
    setSession(res, user);
    res.status(201).json({ user });
  })
);

router.post(
  "/login",
  authIpLimiter,
  limiter,
  asyncHandler(async (req, res) => {
    const { email, password } = credentials.parse(req.body);
    const user = await User.findOne({ email }).select("+password");
    if (!user || !(await bcrypt.compare(password, user.password))) {
      throw new HttpError(401, "Invalid email or password");
    }
    setSession(res, user);
    res.json({ user });
  })
);

const passwordChange = z.object({
  currentPassword: z.string().min(1).max(72),
  newPassword: z.string().min(8).max(72),
});

router.post(
  "/password",
  authenticate,
  limiter,
  asyncHandler(async (req, res) => {
    const { currentPassword, newPassword } = passwordChange.parse(req.body);
    const user = await User.findById(req.user._id).select("+password");
    // 400, not 401: the session is fine, only the typed password is wrong.
    if (!(await bcrypt.compare(currentPassword, user.password))) {
      throw new HttpError(400, "Current password is wrong");
    }
    user.password = await bcrypt.hash(newPassword, 12);
    user.tokenVersion += 1; // signs out every other device
    await user.save();
    setSession(res, user);
    res.status(204).end();
  })
);

router.get("/me", authenticate, (req, res) => res.json({ user: req.user }));

router.post(
  "/logout",
  authenticate,
  asyncHandler(async (req, res) => {
    await User.updateOne({ _id: req.user._id }, { $inc: { tokenVersion: 1 } });
    clearSession(res);
    res.status(204).end();
  })
);

export default router;
