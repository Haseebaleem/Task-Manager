import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router";
import { toast } from "sonner";
import { qk } from "@/constants/query-keys";
import { errorMessage } from "@/services/api-client";
import { closeSocket } from "@/services/socket";
import { homeFor, useAuthStore, type SessionUser } from "@/store/auth.store";
import { authApi } from "../services/auth.api";

/** Only same-app paths; admin pages only for admins. */
const safeRedirect = (to: string | null | undefined, user: SessionUser) =>
  to && to.startsWith("/app/") && !to.startsWith("//") && (user.role === "ADMIN" || !to.startsWith("/app/admin")) ? to : homeFor(user.role);

function useStartSession(redirectTo?: string | null) {
  const setSession = useAuthStore((s) => s.setSession);
  const navigate = useNavigate();
  const qc = useQueryClient();
  return ({ token, user }: { token: string; user: SessionUser }, greeting: string) => {
    qc.clear(); // nothing from a previous user may show
    closeSocket();
    setSession(token, user);
    toast.success(greeting);
    navigate(safeRedirect(redirectTo, user), { replace: true });
  };
}

export function useLogin(redirectTo?: string | null) {
  const start = useStartSession(redirectTo);
  return useMutation({
    mutationFn: ({ email, password }: { email: string; password: string }) => authApi.login(email, password),
    onSuccess: (s) => start(s, `Welcome back, ${s.user.name.split(" ")[0]}`),
  });
}

export function useRegister() {
  const start = useStartSession();
  return useMutation({
    mutationFn: (body: { name: string; email: string; password: string }) => authApi.register(body),
    onSuccess: (s) => start(s, `Welcome to Task-Manager, ${s.user.name.split(" ")[0]}`),
  });
}

export function useSignOut() {
  const signOut = useAuthStore((s) => s.signOut);
  const qc = useQueryClient();
  const navigate = useNavigate();
  return () => {
    closeSocket();
    signOut();
    qc.clear();
    navigate("/login", { replace: true });
    toast("Signed out");
  };
}

/** Refreshes the signed-in user once per visit (name or role may have changed). */
export function useMe() {
  const token = useAuthStore((s) => s.token);
  const setUser = useAuthStore((s) => s.setUser);
  return useQuery({
    queryKey: qk.me,
    enabled: Boolean(token),
    staleTime: 5 * 60_000,
    queryFn: async () => {
      const { user } = await authApi.me();
      setUser(user);
      return user;
    },
  });
}

export function useUpdateMe() {
  const setUser = useAuthStore((s) => s.setUser);
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { name?: string; avatarHue?: number }) => authApi.updateMe(body),
    onSuccess: ({ user }) => {
      setUser(user);
      // Avatars on boards come from the server.
      void qc.invalidateQueries({ queryKey: ["board"] });
      void qc.invalidateQueries({ queryKey: qk.boards });
      toast.success("Profile saved");
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
}

export function useChangePassword() {
  return useMutation({
    mutationFn: (v: { currentPassword: string; newPassword: string }) => authApi.changePassword(v.currentPassword, v.newPassword),
    onSuccess: () => toast.success("Password changed"),
  });
}

export function useDeleteAccount() {
  const signOut = useAuthStore((s) => s.signOut);
  const qc = useQueryClient();
  const navigate = useNavigate();
  return useMutation({
    mutationFn: (password: string) => authApi.deleteMe(password),
    onSuccess: () => {
      closeSocket();
      signOut();
      qc.clear();
      navigate("/", { replace: true });
      toast.success("Your account was deleted");
    },
  });
}

export const useDemoAccounts = () => useQuery({ queryKey: qk.demoAccounts, queryFn: authApi.demoAccounts, staleTime: Infinity, retry: 1 });
