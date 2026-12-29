import mongoose from "mongoose";
import { ROLES } from "./project.model.js";

const { ObjectId } = mongoose.Schema.Types;

const inviteSchema = new mongoose.Schema(
  {
    project: { type: ObjectId, ref: "Project", required: true },
    user: { type: ObjectId, ref: "User", required: true },
    role: { type: String, enum: ROLES, required: true },
    status: {
      type: String,
      enum: ["pending", "accepted", "declined", "cancelled", "removed"],
      default: "pending",
    },
    invitedBy: { type: ObjectId, ref: "User", required: true },
  },
  { timestamps: true }
);

inviteSchema.index({ project: 1, user: 1 }, { unique: true });

export default mongoose.model("Invite", inviteSchema);
