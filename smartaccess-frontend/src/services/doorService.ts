import api from "@/lib/api";
import { ApiResponse, AccessLogsResponse, DoorState } from "@/types";

export const doorService = {
  getState: async (): Promise<DoorState> => {
    const { data } = await api.get<ApiResponse<{ state: DoorState }>>("/door/state");
    return data.data!.state;
  },

  openDoor: async (pin: string): Promise<DoorState> => {
    const { data } = await api.post<ApiResponse<{ state: DoorState }>>("/door/open", { pin });
    return data.data!.state;
  },

  closeDoor: async (): Promise<DoorState> => {
    const { data } = await api.post<ApiResponse<{ state: DoorState }>>("/door/closed");
    return data.data!.state;
  },

  getLogs: async (params: {
    page?: number;
    limit?: number;
    source?: string;
    status?: string;
  }): Promise<AccessLogsResponse> => {
    const { data } = await api.get<ApiResponse<AccessLogsResponse>>("/door/logs", {
      params,
    });
    return data.data!;
  },

  changePin: async (currentPin: string, newPin: string): Promise<void> => {
    await api.patch("/door/pin", { currentPin, newPin });
  },
};
