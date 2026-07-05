import { Types } from "mongoose";
import { Pin } from "../models/Pin";
import { AccessLog } from "../models/AccessLog";
import { doorState } from "../utils/doorState";
import { AccessSource, DoorState } from "../types";
import logger from "../utils/logger";
import { AppError } from "../utils/AppError";
import { getSocket } from "../config/socket";

export const verifyPinAndOpenDoor = async (params: {
  pin: string;
  source: AccessSource;
  triggeredBy?: string;
  ipAddress?: string;
}): Promise<DoorState> => {
  const { pin, source, triggeredBy, ipAddress } = params;

  if (!pin || pin.length !== 6 || !/^\d{6}$/.test(pin)) {
    throw new AppError("PIN must be exactly 6 numeric digits", 400);
  }

  const current = doorState.getState();
  if (current.isOpen) {
    throw new AppError("Door is already open", 409);
  }

  const activePin = await Pin.findOne().sort({ updatedAt: -1 });
  if (!activePin) {
    throw new AppError("No PIN configured on system", 500);
  }

  const isPinCorrect = await activePin.comparePin(pin);

  if (!isPinCorrect) {
    await logAccess({ source, status: "failed", triggeredBy, ipAddress, note: "Wrong PIN" });
    throw new AppError("Incorrect PIN", 401);
  }

  const newState = doorState.open(source);
  await logAccess({ source, status: "success", triggeredBy, ipAddress });
  emitDoorState(newState);

  return newState;
};

// Called when the ESP8266 motor cycle completes and the door physically closes.
// Also available as an admin override from the webapp.
export const closeDoor = async (source: AccessSource): Promise<DoorState> => {
  const newState = doorState.close(source);
  emitDoorState(newState);
  return newState;
};

export const getCurrentDoorState = (): DoorState => {
  return doorState.getState();
};

export const getAccessLogs = async (params: {
  page: number;
  limit: number;
  source?: AccessSource;
  status?: "success" | "failed";
}) => {
  const { page, limit, source, status } = params;
  const skip = (page - 1) * limit;

  const filter: Record<string, unknown> = {};
  if (source) filter.source = source;
  if (status) filter.status = status;

  const [logs, total] = await Promise.all([
    AccessLog.find(filter)
      .populate("triggeredBy", "name email")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    AccessLog.countDocuments(filter),
  ]);

  return {
    logs,
    pagination: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    },
  };
};

export const updatePin = async (params: {
  currentPin: string;
  newPin: string;
  updatedBy: string;
}): Promise<void> => {
  const { currentPin, newPin, updatedBy } = params;

  if (!newPin || newPin.length !== 6 || !/^\d{6}$/.test(newPin)) {
    throw new AppError("New PIN must be exactly 6 numeric digits", 400);
  }

  const activePin = await Pin.findOne().sort({ updatedAt: -1 });
  if (!activePin) {
    throw new AppError("No PIN configured on system", 500);
  }

  const isCurrentPinCorrect = await activePin.comparePin(currentPin);
  if (!isCurrentPinCorrect) {
    throw new AppError("Current PIN is incorrect", 401);
  }

  activePin.pin = newPin;
  activePin.updatedBy = updatedBy as unknown as Types.ObjectId;
  await activePin.save();

  logger.info(`PIN updated by user ${updatedBy}`);
};

const emitDoorState = (state: DoorState): void => {
  getSocket().emit("door:state", state);
};

const logAccess = async (params: {
  source: AccessSource;
  status: "success" | "failed";
  triggeredBy?: string;
  ipAddress?: string;
  note?: string;
}): Promise<void> => {
  try {
    await AccessLog.create(params);
  } catch (error) {
    logger.error("Failed to write access log:", error);
  }
};
