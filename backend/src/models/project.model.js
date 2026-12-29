import mongoose from "mongoose";

// Ordered from least to most privileged.
export const ROLES = ["viewer", "member", "admin", "owner"];

const projectSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    description: { type: String, default: "" },
    members: [
      {
        _id: false,
        user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
        role: { type: String, enum: ROLES, default: "member" },
      },
    ],
  },
  { timestamps: true }
);

projectSchema.index({ "members.user": 1 });

export default mongoose.model("Project", projectSchema);
