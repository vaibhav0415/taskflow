// Moves v1 tasks (owned by a user) into a per-user "Personal" project. Safe to re-run.
import mongoose from "mongoose";
import { connectDB } from "../src/config/db.js";
import Project from "../src/models/project.model.js";

await connectDB();
const tasks = mongoose.connection.collection("tasks");
const owners = await tasks.distinct("user", { project: { $exists: false } });

for (const owner of owners) {
  if (!owner) continue;
  const project =
    (await Project.findOne({ name: "Personal", "members.user": owner })) ??
    (await Project.create({ name: "Personal", members: [{ user: owner, role: "owner" }] }));

  const cursor = tasks.find({ user: owner, project: { $exists: false } });
  for await (const old of cursor) {
    await tasks.updateOne(
      { _id: old._id },
      {
        $set: {
          project: project._id,
          createdBy: owner,
          assignee: owner,
          status: old.completed ? "done" : "todo",
          priority: (old.priority || "Medium").toLowerCase(),
          labels: old.category && old.category !== "General" ? [old.category] : [],
          checklist: [],
          order: old._id.getTimestamp().getTime(),
          createdAt: old._id.getTimestamp(),
          completedAt: null,
        },
        $unset: { user: "", completed: "", category: "" },
      }
    );
  }
}

console.log(`Migrated tasks for ${owners.length} user(s)`);
await mongoose.disconnect();
