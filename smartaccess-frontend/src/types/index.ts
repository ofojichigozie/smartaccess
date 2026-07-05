export type AccessSource = "hardware" | "webapp";
export type AccessStatus = "success" | "failed";

export interface User {
  _id: string;
  name: string;
  email: string;
  createdAt: string;
}

export interface DoorState {
  isOpen: boolean;
  lastUpdated: string;
  lastSource: AccessSource | null;
}

export interface AccessLog {
  _id: string;
  source: AccessSource;
  status: AccessStatus;
  triggeredBy?: { name: string; email: string } | null;
  ipAddress?: string | null;
  note?: string | null;
  createdAt: string;
}

export interface Pagination {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface AccessLogsResponse {
  logs: AccessLog[];
  pagination: Pagination;
}

export interface ApiResponse<T = unknown> {
  status: "success" | "error";
  message: string;
  data?: T;
}

export interface AuthResponse {
  token: string;
  user: User;
}
