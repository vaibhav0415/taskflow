import Project from "../models/project.model.js";
import Task from "../models/task.model.js";
import Activity from "../models/activity.model.js";
import User from "../models/user.model.js";
import Invite from "../models/invite.model.js";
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
    Invite.deleteMany({ project: project._id }),
    project.deleteOne(),
  ]);
}

// Nobody joins a project until they accept.
export async function inviteMember(project, inviter, { email, role }) {
  const user = await User.findOne({ email: email.toLowerCase() });
  if (!user) throw new HttpError(404, "No user with that email. Ask them to sign up first.");
  if (project.members.some((m) => m.user.equals(user._id))) {
    throw new HttpError(409, "Already a member");
  }
  if (await Invite.exists({ project: project._id, user: user._id })) {
    throw new HttpError(409, "Already invited");
  }
  await Invite.create({ project: project._id, user: user._id, role, invitedBy: inviter._id });
}

export const projectInvites = (project) => Invite.find({ project: project._id }).populate("user");

export async function cancelInvite(project, inviteId) {
  const result = await Invite.deleteOne({ _id: inviteId, project: project._id });
  if (!result.deletedCount) throw new HttpError(404, "Invite not found");
}

export const myInvites = (user) =>
  Invite.find({ user: user._id }).populate("project", "name").populate("invitedBy");

export async function answerInvite(user, inviteId, accept) {
  // Deleting first means a double click cannot add the member twice.
  const invite = await Invite.findOneAndDelete({ _id: inviteId, user: user._id });
  if (!invite) throw new HttpError(404, "Invite not found");
  if (accept) {
    await Project.updateOne(
      { _id: invite.project, "members.user": { $ne: user._id } },
      { $push: { members: { user: user._id, role: invite.role } } }
    );
  }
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
