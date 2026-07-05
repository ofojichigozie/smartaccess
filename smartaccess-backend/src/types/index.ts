import { Request } from "express";
import { Types } from "mongoose";

export interface IUser {
  _id: Types.ObjectId;
  email: string;
  password: string;
  name: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface IPin {
  _id: Types.ObjectId;
  pin: string;
  updatedBy: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

export type AccessSource = "hardware" | "webapp";
export type AccessStatus = "success" | "failed";

export interface IAccessLog {
  _id: Types.ObjectId;
  source: AccessSource;
  status: AccessStatus;
  triggeredBy?: Types.ObjectId;
  ipAddress?: string;
  note?: string;
  createdAt: Date;
}

export interface AuthenticatedRequest extends Request {
  user?: {
    id: string;
    email: string;
  };
  source?: AccessSource;
}

export interface DoorState {
  isOpen: boolean;
  lastUpdated: Date;
  lastSource: AccessSource | null;
}

export interface ApiResponse<T = unknown> {
  status: "success" | "error";
  message: string;
  data?: T;
}

export interface LoginResult {
  token: string;
  user: Omit<IUser, "password">;
}
