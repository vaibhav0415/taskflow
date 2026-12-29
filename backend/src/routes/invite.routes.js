import { Router } from "express";
import { authenticate } from "../middleware/auth.js";
import { answerInvite, myInvites } from "../services/project.service.js";
import { asyncHandler } from "../utils/http.js";

const router = Router();
router.use(authenticate);

router.get("/", asyncHandler(async (req, res) => res.json({ invites: await myInvites(req.user) })));
router.post(
  "/:inviteId/accept",
  asyncHandler(async (req, res) => {
    await answerInvite(req.user, req.params.inviteId, true);
    res.status(204).end();
  })
);
router.delete(
  "/:inviteId",
  asyncHandler(async (req, res) => {
    await answerInvite(req.user, req.params.inviteId, false);
    res.status(204).end();
  })
);

export default router;
