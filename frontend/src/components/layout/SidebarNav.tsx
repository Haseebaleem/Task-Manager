import { NavLink } from "react-router";
import { BoardDot } from "@/components/common/LabelChip";
import { Badge } from "@/components/ui/badge";
import { navFor } from "@/constants/navigation";
import { useBoardList } from "@/features/boards/hooks/useBoards";
import type { Role } from "@/types/api";
import { cn } from "@/utils/cn";

const linkClass = ({ isActive }: { isActive: boolean }) =>
  cn(
    "group relative flex items-center gap-3 rounded-lg px-2.5 py-2 text-sm font-medium transition-colors",
    isActive ? "bg-sidebar-accent text-foreground" : "text-sidebar-foreground/80 hover:bg-sidebar-accent/60 hover:text-foreground",
  );

/** The grouped menu plus the user's boards, used in the desktop sidebar and the phone drawer. */
export function SidebarNav({ role, counts, onNavigate }: { role: Role; counts: { notifications: number; inbox: number }; onNavigate?: () => void }) {
  const boards = useBoardList().data;
  const sections = navFor(role);
  return (
    <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4 scroll-thin" aria-label="Main">
      {sections.map((section, i) => (
        <div key={section.heading}>
          <h3 className="px-2.5 pb-1.5 text-[10px] font-semibold tracking-[0.14em] text-muted-foreground/80 uppercase">{section.heading}</h3>
          <ul className="space-y-0.5">
            {section.items.map((item) => (
              <li key={item.to}>
                <NavLink to={item.to} end={item.to === "/app/admin" || item.to === "/app/boards"} onClick={onNavigate} data-tour={item.tour} className={linkClass}>
                  {({ isActive }) => (
                    <>
                      <span className={cn("absolute inset-y-1.5 left-0 w-0.5 rounded-full", isActive ? "bg-primary" : "bg-transparent")} />
                      <item.icon className={cn("size-4", isActive ? "text-primary" : "text-muted-foreground group-hover:text-foreground")} />
                      <span className="flex-1">{item.label}</span>
                      {item.count && counts[item.count] > 0 && (
                        <Badge tone="primary" className="num">
                          {counts[item.count]}
                        </Badge>
                      )}
                    </>
                  )}
                </NavLink>
              </li>
            ))}
          </ul>
          {i === 0 && boards && boards.length > 0 && (
            <ul className="mt-1 space-y-0.5 border-l pl-2 ml-4" aria-label="Your boards" data-tour="sidebar-boards">
              {boards.slice(0, 8).map((b) => (
                <li key={b.id}>
                  <NavLink to={`/app/boards/${b.id}`} onClick={onNavigate} className={({ isActive }) => cn("flex items-center gap-2 rounded-md px-2 py-1.5 text-[13px] transition-colors", isActive ? "bg-sidebar-accent font-medium text-foreground" : "text-sidebar-foreground/75 hover:bg-sidebar-accent/60 hover:text-foreground")}>
                    <BoardDot color={b.color} />
                    <span className="truncate">{b.name}</span>
                  </NavLink>
                </li>
              ))}
            </ul>
          )}
        </div>
      ))}
    </nav>
  );
}
