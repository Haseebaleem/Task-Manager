import { api } from "@/services/api-client";
import type { SessionUser } from "@/store/auth.store";
import type { DemoAccount } from "@/types/api";

export const authApi = {
  login: (email: string, password: string) => api.post<{ token: string; user: SessionUser }>("/auth/login", { email, password }),
  register: (body: { name: string; email: string; password: string }) => api.post<{ token: string; user: SessionUser }>("/auth/register", body),
  me: () => api.get<{ user: SessionUser }>("/auth/me"),
  updateMe: (body: { name?: string; avatarHue?: number }) => api.patch<{ user: SessionUser }>("/auth/me", body),
  changePassword: (currentPassword: string, newPassword: string) => api.post<{ ok: true }>("/auth/password", { currentPassword, newPassword }),
  deleteMe: (password: string) => api.delete("/auth/me", { password }),
  demoAccounts: () => api.get<{ enabled: boolean; accounts: DemoAccount[] }>("/public/demo-accounts"),
};
