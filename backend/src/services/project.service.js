import Project from "../models/project.model.js";
import Task from "../models/task.model.js";
import Activity from "../models/activity.model.js";
import User from "../models/user.model.js";
import { HttpError } from "../utils/http.js";

export const listProjects = (user) =>
  Project.find({ "members.user": user._id }).sort({ createdAt: 1 }).populate("members.user");

export async function createProject(user, data) {
  const project = await Project.create({ ...data, members: [{ user: user._id, role: "owner" }] });
  return project.populate("members.user");
}

export async function updateProject(project, data) {
  project.set(data);
  await project.save();
  return project.populate("members.user");
}

export async function deleteProject(project) {
  await Promise.all([
    Task.deleteMany({ project: project._id }),
    Activity.deleteMany({ project: project._id }),
    project.deleteOne(),
  ]);
}

export async function addMember(project, { email, role }) {
  const user = await User.findOne({ email: email.toLowerCase() });
  if (!user) throw new HttpError(404, "No user with that email. Ask them to sign up first.");
  if (project.members.some((m) => m.user.equals(user._id))) {
    throw new HttpError(409, "Already a member");
  }
  project.members.push({ user: user._id, role });
  await project.save();
  return project.populate("members.user");
}

export async function removeMember(project, actorRole, userId) {
  const member = project.members.find((m) => m.user.equals(userId));
  if (!member) throw new HttpError(404, "Member not found");
  if (member.role === "owner") throw new HttpError(400, "The owner cannot be removed");
  if (member.role === "admin" && actorRole !== "owner") {
    throw new HttpError(403, "Only the owner can remove an admin");
  }
  project.members.pull({ user: member.user });
  await project.save();
  await Task.updateMany({ project: project._id, assignee: userId }, { assignee: null });
  return project.populate("members.user");
}
