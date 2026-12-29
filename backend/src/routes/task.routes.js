import { Router } from "express";
import { z } from "zod";
import { requireRole } from "../middleware/project.js";
import { PRIORITIES, REPEATS, STATUSES } from "../models/task.model.js";
import * as tasks from "../services/task.service.js";
import { asyncHandler } from "../utils/http.js";

// mergeParams exposes :projectId; membership is already checked by the parent router.
const router = Router({ mergeParams: true });

const fields = {
  title: z.string().trim().min(1).max(200),
  description: z.string().max(5000),
  status: z.enum(STATUSES),
  priority: z.enum(PRIORITIES),
  repeat: z.enum(REPEATS),
  assignee: z.string().regex(/^[a-f\d]{24}$/i).nullable(),
  labels: z.array(z.string().trim().min(1).max(30)).max(10),
  dueDate: z.coerce.date().nullable(),
  checklist: z.array(z.object({ text: z.string().trim().min(1).max(200), done: z.boolean() })).max(50),
  order: z.number(),
};
// null must stay null: z.coerce.date() would otherwise turn it into 1970.
fields.dueDate = z.union([z.null(), z.coerce.date()]);

// checklistWas is what the editor started from, to detect a conflicting save.
const updateBody = z.object({ ...fields, checklistWas: fields.checklist }).partial();
const createBody = updateBody.required({ title: true });
const commentBody = z.object({ message: z.string().trim().min(1).max(2000) });

router.get(
  "/",
  asyncHandler(async (req, res) => res.json({ tasks: await tasks.listTasks(req.project) }))
);
router.get(
  "/stats",
  asyncHandler(async (req, res) => {
    const timeZone = z.string().max(64).optional().parse(req.query.timeZone);
    res.json({ stats: await tasks.getStats(req.project, timeZone) });
  })
);
router.post(
  "/",
  requireRole("member"),
  asyncHandler(async (req, res) => {
    const task = await tasks.createTask(req.project, req.user, createBody.parse(req.body));
    res.status(201).json({ task });
  })
);
router.patch(
  "/:taskId",
  requireRole("member"),
  asyncHandler(async (req, res) => {
    const changes = updateBody.parse(req.body);
    res.json({ task: await tasks.updateTask(req.project, req.user, req.params.taskId, changes) });
  })
);
router.delete(
  "/:taskId",
  requireRole("member"),
  asyncHandler(async (req, res) => {
    await tasks.deleteTask(req.project, req.params.taskId);
    res.status(204).end();
  })
);
router.get(
  "/:taskId/activity",
  asyncHandler(async (req, res) => {
    res.json({ activity: await tasks.getActivity(req.project, req.params.taskId) });
  })
);
router.post(
  "/:taskId/comments",
  requireRole("member"),
  asyncHandler(async (req, res) => {
    const { message } = commentBody.parse(req.body);
    const comment = await tasks.addComment(req.project, req.user, req.params.taskId, message);
    res.status(201).json({ comment });
  })
);

export default router;
