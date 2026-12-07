import type { Person } from "@/types/api";
import { cn } from "@/utils/cn";
import { initials } from "@/utils/initials";

const SIZES = { xs: "size-5 text-[9px]", sm: "size-6 text-[10px]", md: "size-8 text-xs", lg: "size-11 text-sm" } as const;

/** Initials on the person's own colour (hue chosen at sign-up, changeable in My account). */
export function Avatar({ person, size = "md", ring, className }: { person: Pick<Person, "name" | "avatarHue">; size?: keyof typeof SIZES; ring?: boolean; className?: string }) {
  return (
    <span
      className={cn("grid shrink-0 place-items-center rounded-full font-semibold text-white select-none", SIZES[size], ring && "ring-2 ring-card", className)}
      style={{ background: `linear-gradient(135deg, oklch(0.62 0.17 ${person.avatarHue}), oklch(0.5 0.17 ${(person.avatarHue + 30) % 360}))` }}
      title={person.name}
      aria-label={person.name}
    >
      {initials(person.name)}
    </span>
  );
}

/** Overlapping avatars with a "+3" at the end. */
export function AvatarStack({ people, max = 4, size = "sm" }: { people: Pick<Person, "id" | "name" | "avatarHue">[]; max?: number; size?: keyof typeof SIZES }) {
  const shown = people.slice(0, max);
  const rest = people.length - shown.length;
  return (
    <span className="flex items-center -space-x-1.5">
      {shown.map((p) => (
        <Avatar key={p.id} person={p} size={size} ring />
      ))}
      {rest > 0 && <span className={cn("grid place-items-center rounded-full bg-muted font-medium text-muted-foreground ring-2 ring-card", SIZES[size])}>+{rest}</span>}
    </span>
  );
}
