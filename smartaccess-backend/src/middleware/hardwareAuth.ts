import { Response, NextFunction } from "express";
import { env } from "../config/env";
import { AuthenticatedRequest } from "../types";

export const authenticateHardware = (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void => {
  const apiKey = req.headers["x-api-key"];

  if (!apiKey || apiKey !== env.hardwareApiKey) {
    res.status(401).json({ status: "error", message: "Invalid hardware API key", data: null });
    return;
  }

  req.source = "hardware";
  next();
};
