import mongoose from "mongoose";

// A signup waiting for its email code. MongoDB removes it after expiresAt.
const signupSchema = new mongoose.Schema({
  email: { type: String, required: true, unique: true },
  username: { type: String, required: true },
  password: { type: String, required: true },
  codeHash: { type: String, required: true },
  // Only the browser that started this signup holds the matching token.
  tokenHash: { type: String, required: true },
  attempts: { type: Number, default: 0 },
  sentAt: { type: Date, required: true },
  expiresAt: { type: Date, required: true, expires: 0 },
});

export default mongoose.model("Signup", signupSchema);
