import { createHmac, randomBytes, randomInt } from "node:crypto";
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
  const code = String(randomInt(100000, 1000000));
  const token = randomBytes(24).toString("hex");
  try {
    // One statement: matches only if the last code is over a minute old. A newer one
    // fails the filter, and the upsert then hits the unique email index.
    await Signup.updateOne(
      { email, sentAt: { $lt: new Date(Date.now() - 60000) } },
      {
        username,
        password,
        codeHash: hash(code),
        tokenHash: hash(token),
        attempts: 0,
        sentAt: new Date(),
        expiresAt: new Date(Date.now() + 600000),
      },
      { upsert: true }
    );
  } catch (error) {
    if (error.code === 11000) throw new HttpError(429, "Wait a minute before asking for another code");
    throw error;
  }
  try {
    await sendCode(email, code);
  } catch (error) {
    await Signup.deleteOne({ email });
    throw error;
  }
  return token;
}

export async function finishSignup(email, code, token) {
  // Counting the attempt in the same query stops parallel guessing.
  const pending = await Signup.findOneAndUpdate(
    { email, tokenHash: hash(token), attempts: { $lt: 5 }, expiresAt: { $gt: new Date() } },
    { $inc: { attempts: 1 } }
  );
  if (!pending) throw new HttpError(400, "Code expired, sign up again");
  if (pending.codeHash !== hash(code)) throw new HttpError(400, "Wrong code");
  await pending.deleteOne();
  return createAccount(pending);
}
