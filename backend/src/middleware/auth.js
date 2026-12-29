import jwt from "jsonwebtoken";
import User from "../models/user.model.js";
import { config } from "../config/env.js";
import { asyncHandler, HttpError } from "../utils/http.js";

const COOKIE = "jwt";
const cookieOptions = () => ({
  httpOnly: true,
  secure: config.isProd,
  sameSite: "lax",
  path: "/",
});

export function setSession(res, user) {
  const token = jwt.sign({ userId: user._id, v: user.tokenVersion }, config.jwtSecret, {
    expiresIn: "7d",
  });
  res.cookie(COOKIE, token, { ...cookieOptions(), maxAge: 7 * 24 * 60 * 60 * 1000 });
}

export const clearSession = (res) => res.clearCookie(COOKIE, cookieOptions());

export const authenticate = asyncHandler(async (req, res, next) => {
  const token = req.cookies[COOKIE];
  if (!token) throw new HttpError(401, "Please log in");

  let payload;
  try {
    payload = jwt.verify(token, config.jwtSecret);
  } catch {
    throw new HttpError(401, "Session expired, please log in again");
  }

  const user = await User.findById(payload.userId);
  // tokenVersion is bumped on logout, which invalidates older tokens.
  if (!user || user.tokenVersion !== payload.v) throw new HttpError(401, "Please log in");

  req.user = user;
  next();
});
