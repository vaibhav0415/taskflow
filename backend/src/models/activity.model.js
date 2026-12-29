import mongoose from "mongoose";

const { ObjectId } = mongoose.Schema.Types;

// Comments and history share one timeline per task.
const activitySchema = new mongoose.Schema(
  {
    project: { type: ObjectId, ref: "Project", required: true },
    task: { type: ObjectId, ref: "Task", required: true },
    user: { type: ObjectId, ref: "User", required: true },
    type: { type: String, enum: ["event", "comment"], default: "event" },
    message: { type: String, required: true },
  },
  { timestamps: true }
);

activitySchema.index({ task: 1, createdAt: -1 });

export default mongoose.model("Activity", activitySchema);
