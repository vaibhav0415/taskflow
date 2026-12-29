import { Router } from "express";
import { z } from "zod";
import { authenticate } from "../middleware/auth.js";
import { loadProject, requireRole } from "../middleware/project.js";
import * as projects from "../services/project.service.js";
import { asyncHandler } from "../utils/http.js";
import taskRoutes from "./task.routes.js";

const router = Router();
router.use(authenticate);

const projectBody = z.object({
  name: z.string().trim().min(1).max(80),
  description: z.string().max(500).optional(),
});
const memberBody = z.object({
  email: z.string().trim().pipe(z.email()),
  role: z.enum(["viewer", "member", "admin"]).default("member"),
});

router.get(
  "/",
  asyncHandler(async (req, res) => res.json({ projects: await projects.listProjects(req.user) }))
);
router.post(
  "/",
  asyncHandler(async (req, res) => {
    const project = await projects.createProject(req.user, projectBody.parse(req.body));
    res.status(201).json({ project });
  })
);

router.use("/:projectId", loadProject);

router.patch(
  "/:projectId",
  requireRole("admin"),
  asyncHandler(async (req, res) => {
    const data = projectBody.partial().parse(req.body);
    res.json({ project: await projects.updateProject(req.project, data) });
  })
);
router.delete(
  "/:projectId",
  requireRole("owner"),
  asyncHandler(async (req, res) => {
    await projects.deleteProject(req.project);
    res.status(204).end();
  })
);
router.post(
  "/:projectId/members",
  requireRole("admin"),
  asyncHandler(async (req, res) => {
    const project = await projects.addMember(req.project, memberBody.parse(req.body));
    res.status(201).json({ project });
  })
);
router.delete(
  "/:projectId/members/:userId",
  requireRole("admin"),
  asyncHandler(async (req, res) => {
    const project = await projects.removeMember(req.project, req.role, req.params.userId);
    res.json({ project });
  })
);

router.use("/:projectId/tasks", taskRoutes);

export default router;
