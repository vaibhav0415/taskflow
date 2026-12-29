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

export function nextDueDate(from, repeat, day = new Date(from).getUTCDate()) {
  const next = new Date(from);
  if (repeat === "daily") next.setUTCDate(next.getUTCDate() + 1);
  if (repeat === "weekly") next.setUTCDate(next.getUTCDate() + 7);
  if (repeat === "monthly") {
    // Day 0 of the month after next is the last day of next month.
    const last = new Date(Date.UTC(next.getUTCFullYear(), next.getUTCMonth() + 2, 0)).getUTCDate();
    next.setUTCMonth(next.getUTCMonth() + 1, Math.min(day, last));
  }
  return next;
}

async function scheduleNext(task, user) {
  const from = task.dueDate ?? new Date();
  const repeatDay = task.repeatDay ?? from.getUTCDate();
  const next = await Task.create({
    project: task.project,
    title: task.title,
    description: task.description,
    priority: task.priority,
    assignee: task.assignee,
    labels: task.labels,
    repeat: task.repeat,
    dueDate: nextDueDate(from, task.repeat, repeatDay),
    repeatDay,
    checklist: task.checklist.map(({ text }) => ({ text, done: false })),
    createdBy: user._id,
  });
  await log(next, user, `created this ${task.repeat} repeat`);
}

// The conditional update lets only one of two simultaneous requests win.
async function repeatOnce(task, user) {
  const claim = await Task.updateOne({ _id: task._id, repeated: { $ne: true } }, { repeated: true });
  if (!claim.modifiedCount) return;
  try {
    await scheduleNext(task, user);
  } catch (error) {
    await Task.updateOne({ _id: task._id }, { repeated: false });
    throw error;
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

const checklistKey = (list) => JSON.stringify(list.map(({ text, done }) => [text, done]));

export async function updateTask(project, user, taskId, { checklistWas, ...changes }) {
  assertAssignee(project, changes.assignee);
  const task = await findTask(project, taskId);
  const events = [];

  if (changes.checklist && checklistWas && checklistKey(task.checklist) !== checklistKey(checklistWas)) {
    throw new HttpError(409, "Someone else changed this checklist. Close the task and open it again.");
  }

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
  // A new due date picks a new day of month.
  if (changes.dueDate !== undefined) task.repeatDay = undefined;
  await task.save();
  if (task.status === "done" && task.repeat !== "none") await repeatOnce(task, user);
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

export async function getStats(project, timeZone = "UTC", now = new Date()) {
  let formatter;
  try {
    formatter = new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" });
  } catch {
    throw new HttpError(400, "Unknown time zone");
  }
  const dayOf = (date) => formatter.format(date);
  const tasks = await Task.find({ project: project._id }).lean();
  const count = (keys, field) =>
    Object.fromEntries(keys.map((k) => [k, tasks.filter((t) => t[field] === k).length]));

  const completedPerDay = [];
  for (let daysAgo = 13; daysAgo >= 0; daysAgo--) {
    const day = dayOf(new Date(now.getTime() - daysAgo * 86400000));
    completedPerDay.push({
      day,
      count: tasks.filter((t) => t.completedAt && dayOf(t.completedAt) === day).length,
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
