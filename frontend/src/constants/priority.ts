import { AlertTriangle, ArrowDown, ArrowUp, ChevronsUp, Minus } from "lucide-react";
import type { Priority } from "@/types/api";

export const PRIORITY: Record<Priority, { label: string; className: string; icon: typeof ArrowUp }> = {
  URGENT: { label: "Urgent", className: "text-danger", icon: AlertTriangle },
  HIGH: { label: "High", className: "text-[var(--tag-orange)]", icon: ChevronsUp },
  MEDIUM: { label: "Medium", className: "text-warning", icon: ArrowUp },
  LOW: { label: "Low", className: "text-info", icon: ArrowDown },
  NONE: { label: "No priority", className: "text-muted-foreground", icon: Minus },
};

export const PRIORITY_ORDER: Priority[] = ["URGENT", "HIGH", "MEDIUM", "LOW", "NONE"];
