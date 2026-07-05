import { Request, Response, NextFunction } from "express";
import {
  verifyPinAndOpenDoor,
  closeDoor,
  getCurrentDoorState,
  getAccessLogs,
  updatePin,
} from "../services/door.service";
import { AuthenticatedRequest } from "../types";

// POST /api/door/open
export const open = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const state = await verifyPinAndOpenDoor({
      pin: req.body.pin,
      source: req.source!,
      triggeredBy: req.user?.id,
      ipAddress: req.ip,
    });

    res.status(200).json({ status: "success", message: "Door opened", data: { state } });
  } catch (error) {
    next(error);
  }
};

// POST /api/door/closed
export const closed = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const state = await closeDoor(req.source!);
    res.status(200).json({ status: "success", message: "Door closed", data: { state } });
  } catch (error) {
    next(error);
  }
};

// GET /api/door/state
export const getState = (req: AuthenticatedRequest, res: Response): void => {
  const state = getCurrentDoorState();
  res.status(200).json({ status: "success", message: "Door state fetched", data: { state } });
};

// GET /api/door/logs  (webapp only)
export const logs = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const page = Math.max(1, parseInt(req.query.page as string) || 1);
    const limit = Math.min(100, parseInt(req.query.limit as string) || 20);
    const source = req.query.source as "hardware" | "webapp" | undefined;
    const status = req.query.status as "success" | "failed" | undefined;

    const result = await getAccessLogs({ page, limit, source, status });
    res.status(200).json({ status: "success", message: "Logs fetched", data: result });
  } catch (error) {
    next(error);
  }
};

// PATCH /api/door/pin  (webapp only)
export const changePin = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { currentPin, newPin } = req.body;
    await updatePin({ currentPin, newPin, updatedBy: req.user!.id });
    res.status(200).json({ status: "success", message: "PIN updated successfully", data: null });
  } catch (error) {
    next(error);
  }
};
