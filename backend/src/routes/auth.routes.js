import { Router } from "express";
import bcrypt from "bcryptjs";
import { rateLimit } from "express-rate-limit";
import { z } from "zod";
import User from "../models/user.model.js";
import { config } from "../config/env.js";
import { authenticate, clearSession, setSession } from "../middleware/auth.js";
import { createProject } from "../services/project.service.js";
import { asyncHandler, HttpError } from "../utils/http.js";

const router = Router();

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  skip: () => config.isTest,
  message: { message: "Too many attempts, try again later" },
});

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
  limiter,
  asyncHandler(async (req, res) => {
    const data = registration.parse(req.body);
    if (await User.exists({ email: data.email })) {
      throw new HttpError(409, "Email already registered");
    }
    const user = await User.create({ ...data, password: await bcrypt.hash(data.password, 12) });
    await createProject(user, { name: "My First Project" });
    setSession(res, user);
    res.status(201).json({ user });
  })
);

router.post(
  "/login",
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
