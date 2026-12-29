import mongoose from "mongoose";

const userSchema = new mongoose.Schema(
  {
    username: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    password: { type: String, required: true, select: false },
    tokenVersion: { type: Number, default: 0 },
  },
  { timestamps: true }
);

// Single place that controls what a user looks like outside the server.
userSchema.set("toJSON", {
  transform: (doc, ret) => ({ _id: ret._id, username: ret.username, email: ret.email }),
});

export default mongoose.model("User", userSchema);
