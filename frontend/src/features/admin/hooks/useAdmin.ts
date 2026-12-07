import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { qk } from "@/constants/query-keys";
import { errorMessage } from "@/services/api-client";
import type { InquiryStatus, Role } from "@/types/api";
import { adminApi, inboxApi } from "../services/admin.api";

export const useAdminOverview = () => useQuery({ queryKey: qk.adminOverview, queryFn: adminApi.overview, refetchInterval: 60_000 });

export const useAdminUsers = (q: { search?: string; status: "all" | "active" | "suspended" | "admins"; page: number }) =>
  useQuery({ queryKey: qk.adminUsers(q), queryFn: () => adminApi.users(q), placeholderData: keepPreviousData });

export function useUpdateUser() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: { id: string; suspended?: boolean; role?: Role }) => adminApi.updateUser(v.id, { suspended: v.suspended, role: v.role }),
    onSuccess: ({ user }) => {
      void qc.invalidateQueries({ queryKey: qk.adminUsersAll });
      void qc.invalidateQueries({ queryKey: qk.adminOverview });
      toast.success(user.suspended ? "User suspended" : "User updated");
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
}

export const useInbox = (q: { status?: InquiryStatus; page?: number }, enabled = true) =>
  useQuery({ queryKey: qk.inquiries(q), queryFn: () => inboxApi.list(q), placeholderData: keepPreviousData, enabled, refetchInterval: 120_000 });

export function useInboxMutations() {
  const qc = useQueryClient();
  const refresh = () => {
    void qc.invalidateQueries({ queryKey: qk.inquiriesAll });
    void qc.invalidateQueries({ queryKey: qk.adminOverview });
  };
  const onError = (e: unknown) => toast.error(errorMessage(e));
  return {
    setStatus: useMutation({ mutationFn: ({ id, status }: { id: string; status: InquiryStatus }) => inboxApi.setStatus(id, status), onSuccess: refresh, onError }),
    remove: useMutation({ mutationFn: inboxApi.remove, onSuccess: () => (refresh(), toast.success("Message deleted")), onError }),
  };
}
