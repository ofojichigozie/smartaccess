import { Request, Response, NextFunction } from "express";
import logger from "../utils/logger";
import { AppError } from "../utils/AppError";

export const errorHandler = (
  err: AppError,
  _req: Request,
  res: Response,
  _next: NextFunction
): void => {
  const statusCode = err instanceof AppError ? err.statusCode : 500;
  const message = statusCode === 500 ? "Internal server error" : err.message;
  const data = err instanceof AppError ? err.data : null;

  if (statusCode === 500) {
    logger.error("Unhandled error:", err);
  }

  res.status(statusCode).json({
    status: "error",
    message,
    data,
  });
};

export const notFound = (_req: Request, res: Response): void => {
  res.status(404).json({ status: "error", message: "Route not found", data: null });
};
