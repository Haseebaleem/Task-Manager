import { Dialog as Base } from "@base-ui/react/dialog";
import { Menu, X } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, Outlet, useLocation } from "react-router";
import { ErrorBoundary } from "@/components/common/ErrorBoundary";
import { Logo } from "@/components/common/Logo";
import { ThemeToggle } from "@/components/common/ThemeToggle";
import { SidebarNav } from "@/components/layout/SidebarNav";
import { UserMenu } from "@/components/layout/UserMenu";
import { Badge } from "@/components/ui/badge";
import { useInbox } from "@/features/admin/hooks/useAdmin";
import { useDemoAccounts, useMe } from "@/features/auth/hooks/useAuth";
import { NotificationBell } from "@/features/notifications/components/NotificationBell";
import { useLiveNotifications, useNotifications } from "@/features/notifications/hooks/useNotifications";
import { useDemoReset } from "@/features/auth/hooks/useDemoReset";
import { GuidedTour } from "@/features/tour/GuidedTour";
import { TourButton } from "@/features/tour/TourButton";
import { useAuthStore } from "@/store/auth.store";
import { cn } from "@/utils/cn";

export function AppLayout() {
  const user = useAuthStore((s) => s.user);
  const { pathname } = useLocation();
  const [drawer, setDrawer] = useState(false);
  useMe();
  useLiveNotifications();
  useDemoReset();
  const notifications = useNotifications({ page: 1, pageSize: 8 }).data?.unread ?? 0;
  const inbox = useInbox({}, user?.role === "ADMIN").data?.unread ?? 0;
  const demo = useDemoAccounts().data?.enabled;

  useEffect(() => setDrawer(false), [pathname]);
  if (!user) return null;

  // A board uses the whole screen and scrolls its own columns.
  const fullBleed = /^\/app\/boards\/[^/]+$/.test(pathname);
  const counts = { notifications, inbox };

  return (
    <div className="flex h-dvh overflow-hidden bg-background">
      <aside className="hidden w-64 shrink-0 flex-col border-r bg-sidebar lg:flex" data-tour="sidebar">
        <Link to="/app" className="border-b px-4 py-4">
          <Logo subtitle={demo ? "Live demo workspace" : "Team boards"} />
        </Link>
        <SidebarNav role={user.role} counts={counts} />
        <div className="border-t px-4 py-3 text-[11px] text-muted-foreground">
          Press the <span className="font-medium text-foreground">?</span> button at the top for a tour of any page
        </div>
      </aside>

      <Base.Root open={drawer} onOpenChange={setDrawer}>
        <Base.Portal>
          <Base.Backdrop className="fixed inset-0 z-50 bg-black/40 transition-opacity data-[ending-style]:opacity-0 data-[starting-style]:opacity-0 lg:hidden" />
          <Base.Popup className="fixed inset-y-0 left-0 z-50 flex w-72 max-w-[85vw] flex-col border-r bg-sidebar shadow-2xl transition-transform duration-200 data-[ending-style]:-translate-x-full data-[starting-style]:-translate-x-full lg:hidden">
            <Base.Title className="sr-only">Menu</Base.Title>
            <div className="flex items-center justify-between border-b py-4 pr-3 pl-4">
              <Logo />
              <Base.Close aria-label="Close menu" className="grid size-9 place-items-center rounded-lg text-muted-foreground hover:bg-accent">
                <X className="size-4" />
              </Base.Close>
            </div>
            <SidebarNav role={user.role} counts={counts} onNavigate={() => setDrawer(false)} />
          </Base.Popup>
        </Base.Portal>
      </Base.Root>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="glass sticky top-0 z-30 flex h-14 shrink-0 items-center gap-2 border-b px-3 sm:px-5">
          <button type="button" onClick={() => setDrawer(true)} className="grid size-9 place-items-center rounded-lg hover:bg-accent lg:hidden" aria-label="Open menu" data-tour="menu-button">
            <Menu className="size-5" />
          </button>
          <Link to="/app" className="lg:hidden">
            <Logo className="[&>span:first-child]:size-7" />
          </Link>
          <div className="hidden text-sm text-muted-foreground lg:block">
            {greeting()}, <span className="font-medium text-foreground">{user.name.split(" ")[0]}</span>
          </div>
          {demo && (
            <Badge tone="brand" className="hidden sm:inline-flex">
              Demo
            </Badge>
          )}
          <div className="ml-auto flex items-center gap-1">
            <TourButton />
            <NotificationBell />
            <ThemeToggle />
            <UserMenu user={user} />
          </div>
        </header>
        <main id="main" className={cn("min-h-0 flex-1", fullBleed ? "overflow-hidden" : "overflow-y-auto")}>
          <div className={cn(!fullBleed && "mx-auto max-w-7xl p-4 sm:p-6 lg:p-8", fullBleed && "h-full")}>
            <ErrorBoundary resetKey={pathname}>
              <Outlet />
            </ErrorBoundary>
          </div>
        </main>
      </div>
      <GuidedTour />
    </div>
  );
}

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}
