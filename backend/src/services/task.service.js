import Task, { PRIORITIES, STATUSES } from "../models/task.model.js";
import Activity from "../models/activity.model.js";
import { HttpError } from "../utils/http.js";

const log = (task, user, message, type = "event") =>
  Activity.create({ project: task.project, task: task._id, user: user._id, message, type });

function assertAssignee(project, assignee) {
  if (assignee && !project.members.some((m) => m.user.equals(assignee))) {
    throw new HttpError(400, "Assignee must be a project member");
  }
}

// Always scoped by project, so an id from another project can never be touched.
export async function findTask(project, taskId) {
  const task = await Task.findOne({ _id: taskId, project: project._id });
  if (!task) throw new HttpError(404, "Task not found");
  return task;
}

export const listTasks = (project) => Task.find({ project: project._id }).sort({ order: 1 });

export async function createTask(project, user, data) {
  assertAssignee(project, data.assignee);
  const task = await Task.create({
    ...data,
    completedAt: data.status === "done" ? new Date() : null,
    project: project._id,
    createdBy: user._id,
  });
  await log(task, user, "created this task");
  return task;
}

export async function updateTask(project, user, taskId, changes) {
  assertAssignee(project, changes.assignee);
  const task = await findTask(project, taskId);
  const events = [];

  if (changes.status && changes.status !== task.status) {
    events.push(`moved this from ${task.status} to ${changes.status}`);
    task.completedAt = changes.status === "done" ? new Date() : null;
  }
  if (changes.priority && changes.priority !== task.priority) {
    events.push(`changed priority to ${changes.priority}`);
  }
  if (changes.assignee !== undefined && String(changes.assignee) !== String(task.assignee)) {
    events.push(changes.assignee ? "changed the assignee" : "removed the assignee");
  }

  task.set(changes);
  await task.save();
  await Promise.all(events.map((message) => log(task, user, message)));
  return task;
}

export async function deleteTask(project, taskId) {
  const task = await findTask(project, taskId);
  await Promise.all([task.deleteOne(), Activity.deleteMany({ task: task._id })]);
}

export async function getActivity(project, taskId) {
  const task = await findTask(project, taskId);
  return Activity.find({ task: task._id }).sort({ createdAt: -1 }).limit(100).populate("user");
}

export async function addComment(project, user, taskId, message) {
  const task = await findTask(project, taskId);
  const comment = await log(task, user, message, "comment");
  return comment.populate("user");
}

export async function getStats(project, now = new Date()) {
  const tasks = await Task.find({ project: project._id }).lean();
  const count = (keys, field) =>
    Object.fromEntries(keys.map((k) => [k, tasks.filter((t) => t[field] === k).length]));

  const completedPerDay = [];
  for (let daysAgo = 13; daysAgo >= 0; daysAgo--) {
    const day = new Date(now.getTime() - daysAgo * 86400000).toISOString().slice(0, 10);
    completedPerDay.push({
      day,
      count: tasks.filter((t) => t.completedAt?.toISOString().slice(0, 10) === day).length,
    });
  }

  return {
    total: tasks.length,
    done: tasks.filter((t) => t.status === "done").length,
    overdue: tasks.filter((t) => t.status !== "done" && t.dueDate && t.dueDate < now).length,
    byStatus: count(STATUSES, "status"),
    byPriority: count(PRIORITIES, "priority"),
    completedPerDay,
  };
}
