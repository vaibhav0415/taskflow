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

// Invites saved before the status field existed count as pending.
const PENDING = { $in: ["pending", null] };

// Nobody joins a project until they accept.
export async function inviteMember(project, inviter, { email, role }) {
  const user = await User.findOne({ email: email.toLowerCase() });
  if (!user) throw new HttpError(404, "No user with that email. Ask them to sign up first.");
  if (project.members.some((m) => m.user.equals(user._id))) {
    throw new HttpError(409, "Already a member");
  }
  if (await Invite.exists({ project: project._id, user: user._id, status: PENDING })) {
    throw new HttpError(409, "Already invited");
  }
  // One record per person and project; inviting again reopens it.
  await Invite.findOneAndUpdate(
    { project: project._id, user: user._id },
    { role, invitedBy: inviter._id, status: "pending" },
    { upsert: true }
  );
}

// Every pending invite (each can still be accepted) plus recent finished ones.
export async function projectInvites(project) {
  const find = (status) =>
    Invite.find({ project: project._id, status }).sort({ updatedAt: -1 }).populate("user");
  const [pending, finished] = await Promise.all([find(PENDING), find({ $nin: ["pending", null] }).limit(100)]);
  return [...pending, ...finished];
}

export async function cancelInvite(project, inviteId) {
  const result = await Invite.updateOne(
    { _id: inviteId, project: project._id, status: PENDING },
    { status: "cancelled" }
  );
  if (!result.modifiedCount) throw new HttpError(404, "Invite not found");
}

export const myInvites = (user) =>
  Invite.find({ user: user._id, status: PENDING }).populate("project", "name").populate("invitedBy");

export async function answerInvite(user, inviteId, accept) {
  // Only a pending invite can change, so a double click cannot add the member twice.
  const invite = await Invite.findOneAndUpdate(
    { _id: inviteId, user: user._id, status: PENDING },
    { status: accept ? "accepted" : "declined" }
  );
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
  await Invite.updateOne({ project: project._id, user: userId }, { status: "removed" });
  await Task.updateMany({ project: project._id, assignee: userId }, { assignee: null });
  return project.populate("members.user");
}
