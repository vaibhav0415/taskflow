import { createHmac, randomInt } from "node:crypto";
import Signup from "../models/signup.model.js";
import User from "../models/user.model.js";
import { config } from "../config/env.js";
import { createProject } from "./project.service.js";
import { sendCode } from "../utils/mailer.js";
import { HttpError } from "../utils/http.js";

const hash = (code) => createHmac("sha256", config.jwtSecret).update(code).digest("hex");

export async function createAccount({ username, email, password }) {
  const user = await User.create({ username, email, password });
  await createProject(user, { name: "My First Project" });
  return user;
}

export async function startSignup({ username, email, password }) {
  const pending = await Signup.findOne({ email });
  if (pending && Date.now() - pending.sentAt < 60000) {
    throw new HttpError(429, "Wait a minute before asking for another code");
  }
  const code = String(randomInt(100000, 1000000));
  await Signup.findOneAndUpdate(
    { email },
    { username, password, codeHash: hash(code), attempts: 0, sentAt: new Date(), expiresAt: new Date(Date.now() + 600000) },
    { upsert: true }
  );
  try {
    await sendCode(email, code);
  } catch (error) {
    await Signup.deleteOne({ email });
    throw error;
  }
}

export async function finishSignup(email, code) {
  // Counting the attempt in the same query stops parallel guessing.
  const pending = await Signup.findOneAndUpdate(
    { email, attempts: { $lt: 5 }, expiresAt: { $gt: new Date() } },
    { $inc: { attempts: 1 } }
  );
  if (!pending) throw new HttpError(400, "Code expired, sign up again");
  if (pending.codeHash !== hash(code)) throw new HttpError(400, "Wrong code");
  await pending.deleteOne();
  return createAccount(pending);
}
