import express from "express";
import cors from "cors";
import authRoutes from "./routes/auth.routes";
import doorRoutes from "./routes/door.routes";
import { errorHandler, notFound } from "./middleware/errorHandler";

const app = express();

// ── Global middleware ─────────────────────────────────────────────────────────
app.use(cors({ origin: "*", credentials: true }));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Trust proxy for accurate IP logging (useful behind Render / nginx)
app.set("trust proxy", 1);

// ── Health check ──────────────────────────────────────────────────────────────
app.get("/health", (_req, res) => {
  res.status(200).json({ status: "success", message: "Server is running", data: null });
});

// ── API routes ────────────────────────────────────────────────────────────────
app.use("/api/auth", authRoutes);
app.use("/api/door", doorRoutes);

// ── Error handling ────────────────────────────────────────────────────────────
app.use(notFound);
app.use(errorHandler);

export default app;
