import mongoose from "mongoose";
import Project, { ROLES } from "../models/project.model.js";
import { asyncHandler, HttpError } from "../utils/http.js";

// Loads :projectId and rejects anyone who is not a member.
export const loadProject = asyncHandler(async (req, res, next) => {
  const { projectId } = req.params;
  if (!mongoose.isValidObjectId(projectId)) throw new HttpError(404, "Project not found");

  const project = await Project.findOne({ _id: projectId, "members.user": req.user._id });
  if (!project) throw new HttpError(404, "Project not found");

  req.project = project;
  req.role = project.members.find((m) => m.user.equals(req.user._id)).role;
  next();
});

export const requireRole = (minimum) => (req, res, next) => {
  if (ROLES.indexOf(req.role) < ROLES.indexOf(minimum)) {
    return next(new HttpError(403, `This action needs the ${minimum} role`));
  }
  next();
};
