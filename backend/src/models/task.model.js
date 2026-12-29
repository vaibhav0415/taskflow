import mongoose from "mongoose";

export const STATUSES = ["backlog", "todo", "in_progress", "review", "done"];
export const PRIORITIES = ["low", "medium", "high", "urgent"];

const { ObjectId } = mongoose.Schema.Types;

const taskSchema = new mongoose.Schema(
  {
    project: { type: ObjectId, ref: "Project", required: true },
    title: { type: String, required: true, trim: true },
    description: { type: String, default: "" },
    status: { type: String, enum: STATUSES, default: "todo" },
    priority: { type: String, enum: PRIORITIES, default: "medium" },
    assignee: { type: ObjectId, ref: "User", default: null },
    labels: [String],
    dueDate: { type: Date, default: null },
    checklist: [{ text: { type: String, required: true }, done: { type: Boolean, default: false } }],
    order: { type: Number, default: () => Date.now() },
    completedAt: { type: Date, default: null },
    createdBy: { type: ObjectId, ref: "User", required: true },
  },
  { timestamps: true }
);

taskSchema.index({ project: 1, status: 1, order: 1 });

export default mongoose.model("Task", taskSchema);
