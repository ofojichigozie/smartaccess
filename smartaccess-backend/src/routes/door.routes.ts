import { Router } from "express";
import { open, closed, getState, logs, changePin } from "../controllers/door.controller";
import { authenticate } from "../middleware/auth";
import { authenticateHardware } from "../middleware/hardwareAuth";

const router = Router();

// ── Webapp routes (JWT → source = "webapp") ───────────────────────────────────
router.get("/state", authenticate, getState);
router.post("/open", authenticate, open);
router.post("/closed", authenticate, closed);
router.get("/logs", authenticate, logs);
router.patch("/pin", authenticate, changePin);

// ── Hardware routes (API key → source = "hardware") ───────────────────────────
router.get("/hardware/state", authenticateHardware, getState);
router.post("/hardware/open", authenticateHardware, open);
router.post("/hardware/closed", authenticateHardware, closed);

export default router;
