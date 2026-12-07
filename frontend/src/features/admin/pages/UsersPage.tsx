import { Search, ShieldCheck, ShieldOff, UserCheck, UserX } from "lucide-react";
import { useState } from "react";
import { useSearchParams } from "react-router";
import { Avatar } from "@/components/common/Avatar";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { ErrorAlert } from "@/components/common/ErrorAlert";
import { PageHeader } from "@/components/common/PageHeader";
import { Pagination } from "@/components/common/Pagination";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";
import { useAuthStore } from "@/store/auth.store";
import type { AdminUser } from "@/types/api";
import { cn } from "@/utils/cn";
import { formatDate, timeAgo } from "@/utils/format";
import { useAdminUsers, useUpdateUser } from "../hooks/useAdmin";

type Status = "all" | "active" | "suspended" | "admins";
const TABS: { id: Status; label: string }[] = [
  { id: "all", label: "Everyone" },
  { id: "active", label: "Active" },
  { id: "suspended", label: "Suspended" },
  { id: "admins", label: "Admins" },
];

export default function UsersPage() {
  useDocumentTitle("People");
  const me = useAuthStore((s) => s.user?.id);
  const [params, setParams] = useSearchParams();
  const status = (params.get("status") as Status) || "all";
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const q = useDebouncedValue(search.trim(), 300);
  const { data, isLoading, error, refetch } = useAdminUsers({ status, page, ...(q ? { search: q } : {}) });
  const update = useUpdateUser();
  const [confirm, setConfirm] = useState<{ user: AdminUser; action: "suspend" | "admin" | "unadmin" } | null>(null);

  const run = (user: AdminUser, action: "suspend" | "unsuspend" | "admin" | "unadmin") => {
    if (action === "unsuspend") return update.mutate({ id: user.id, suspended: false });
    setConfirm({ user, action });
  };

  return (
    <>
      <div data-tour="page-header">
        <PageHeader eyebrow="Admin" title="People" description="Every account. Suspended people cannot sign in; their boards and cards stay." />
      </div>
      <div className="mb-4 flex flex-wrap items-center gap-2" data-tour="filters">
        <div className="flex flex-wrap gap-1.5">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setParams(t.id === "all" ? {} : { status: t.id }, { replace: true });
                setPage(1);
              }}
              className={cn("rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors", status === t.id ? "border-primary bg-primary/10 text-primary" : "bg-card text-muted-foreground hover:text-foreground")}
            >
              {t.label}
            </button>
          ))}
        </div>
        <label className="relative ml-auto w-full sm:w-64">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <input
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Name or email"
            aria-label="Search people"
            className="h-9 w-full rounded-lg border bg-card pr-3 pl-9 text-sm outline-none focus:border-primary/50 focus:ring-2 focus:ring-ring/30"
          />
        </label>
      </div>
      <ErrorAlert error={error} onRetry={() => void refetch()} />
      <Card className="overflow-hidden" data-tour="list">
        {isLoading && <Skeleton className="m-4 h-72" />}
        {data && data.items.length === 0 && <p className="px-4 py-12 text-center text-sm text-muted-foreground">Nobody matches.</p>}
        <ul className="divide-y">
          {data?.items.map((u) => (
            <li key={u.id} className={cn("flex flex-wrap items-center gap-3 px-4 py-3", u.suspended && "bg-muted/40")}>
              <Avatar person={u} />
              <div className="min-w-0 flex-1 basis-48">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="truncate text-sm font-medium">{u.name}</span>
                  {u.role === "ADMIN" && <Badge tone="brand">Admin</Badge>}
                  {u.isDemo && <Badge tone="info">Demo</Badge>}
                  {u.suspended && <Badge tone="danger">Suspended</Badge>}
                  {u.id === me && <span className="text-xs text-muted-foreground">(you)</span>}
                </div>
                <div className="truncate text-xs text-muted-foreground">{u.email}</div>
              </div>
              <div className="num grid grid-cols-3 gap-4 text-xs text-muted-foreground sm:w-80">
                <span>
                  <span className="block font-medium text-foreground">{u.boards}</span> boards
                </span>
                <span>
                  <span className="block font-medium text-foreground">{u.assigned}</span> assigned
                </span>
                <span title={`Joined ${formatDate(u.createdAt)}`}>
                  <span className="block font-medium text-foreground">{u.lastLoginAt ? timeAgo(u.lastLoginAt) : "never"}</span> last seen
                </span>
              </div>
              {u.id !== me && !u.isDemo ? (
                <DropdownMenu>
                  <DropdownMenuTrigger className="rounded-lg border px-2.5 py-1.5 text-xs font-medium hover:bg-accent" aria-label={`Actions for ${u.name}`}>
                    Manage
                  </DropdownMenuTrigger>
                  <DropdownMenuContent>
                    {u.suspended ? (
                      <DropdownMenuItem onClick={() => run(u, "unsuspend")}>
                        <UserCheck /> Allow sign-in again
                      </DropdownMenuItem>
                    ) : (
                      <DropdownMenuItem danger onClick={() => run(u, "suspend")}>
                        <UserX /> Suspend
                      </DropdownMenuItem>
                    )}
                    {u.role === "ADMIN" ? (
                      <DropdownMenuItem onClick={() => run(u, "unadmin")}>
                        <ShieldOff /> Remove admin
                      </DropdownMenuItem>
                    ) : (
                      <DropdownMenuItem onClick={() => run(u, "admin")}>
                        <ShieldCheck /> Make admin
                      </DropdownMenuItem>
                    )}
                  </DropdownMenuContent>
                </DropdownMenu>
              ) : (
                <span className="w-[66px]" />
              )}
            </li>
          ))}
        </ul>
        {data && <Pagination page={page} pageSize={data.pageSize} total={data.total} onPage={setPage} />}
      </Card>
      <ConfirmDialog
        open={Boolean(confirm)}
        onOpenChange={(o) => !o && setConfirm(null)}
        danger={confirm?.action === "suspend"}
        title={confirm?.action === "suspend" ? `Suspend ${confirm.user.name}?` : confirm?.action === "admin" ? `Make ${confirm.user.name} an admin?` : `Remove admin from ${confirm?.user.name}?`}
        description={
          confirm?.action === "suspend"
            ? "They are signed out and cannot sign in until you allow it again. Their boards and cards stay."
            : confirm?.action === "admin"
              ? "Admins see every account and the inbox, and can suspend people. They do not see private boards."
              : "They keep their boards and go back to a normal account."
        }
        confirmLabel={confirm?.action === "suspend" ? "Suspend" : "Confirm"}
        loading={update.isPending}
        onConfirm={() =>
          confirm &&
          update.mutate(
            confirm.action === "suspend" ? { id: confirm.user.id, suspended: true } : { id: confirm.user.id, role: confirm.action === "admin" ? "ADMIN" : "USER" },
            { onSuccess: () => setConfirm(null) },
          )
        }
      />
    </>
  );
}
