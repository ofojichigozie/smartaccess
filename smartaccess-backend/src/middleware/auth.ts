import { Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { env } from "../config/env";
import { AuthenticatedRequest } from "../types";

interface JwtPayload {
  id: string;
  email: string;
}

export const authenticate = (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    res.status(401).json({ status: "error", message: "No token provided", data: null });
    return;
  }

  const token = authHeader.split(" ")[1];

  try {
    const secret = env.jwtSecret;
    const decoded = jwt.verify(token, secret) as JwtPayload;
    req.user = { id: decoded.id, email: decoded.email };
    req.source = "webapp";
    next();
  } catch {
    res.status(401).json({ status: "error", message: "Invalid or expired token", data: null });
  }
};
