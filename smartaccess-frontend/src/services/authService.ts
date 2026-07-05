import api from "@/lib/api";
import { ApiResponse, AuthResponse, User } from "@/types";

export const authService = {
  login: async (email: string, password: string): Promise<AuthResponse> => {
    const { data } = await api.post<ApiResponse<AuthResponse>>("/auth/login", {
      email,
      password,
    });
    return data.data!;
  },

  getMe: async (): Promise<User> => {
    const { data } = await api.get<ApiResponse<{ user: User }>>("/auth/me");
    return data.data!.user;
  },
};
