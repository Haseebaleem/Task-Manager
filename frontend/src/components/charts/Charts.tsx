import type { ReactNode } from "react";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { shortDay } from "@/utils/format";

const tick = { className: "chart-tick" };
type Row = Record<string, string | number>;

function ChartTooltip({ active, payload, label, lines }: { active?: boolean; payload?: ReadonlyArray<{ payload?: Row }>; label?: string | number; lines: (row: Row) => [string, string, string?][] }) {
  const row = payload?.[0]?.payload;
  if (!active || !row) return null;
  return (
    <div className="rounded-lg border bg-popover px-3 py-2 text-xs shadow-elev">
      <p className="mb-1 font-medium">{label}</p>
      {lines(row).map(([name, value, color]) => (
        <p key={name} className="num flex items-center gap-2 text-muted-foreground">
          {color && <span className="size-2 rounded-sm" style={{ background: color }} />}
          <span>{name}</span>
          <span className="ml-auto pl-3 font-medium text-foreground">{value}</span>
        </p>
      ))}
    </div>
  );
}

export function Legend({ items }: { items: [string, string][] }) {
  return (
    <div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
      {items.map(([label, color]) => (
        <span key={label} className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-sm" style={{ background: color }} /> {label}
        </span>
      ))}
    </div>
  );
}

/** Two counts per day as soft overlapping areas (e.g. cards completed vs created). */
export function TwoSeriesChart({ data, a, b, height = 240, label }: { data: Row[]; a: { key: string; name: string; color: string }; b: { key: string; name: string; color: string }; height?: number; label: string }) {
  const rows = data.map((d) => ({ ...d, label: shortDay(String(d.day)) }));
  return (
    <div className="chart" style={{ height }} role="img" aria-label={label}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={rows} margin={{ top: 8, right: 4, left: 4, bottom: 0 }}>
          <defs>
            {[a, b].map((s) => (
              <linearGradient key={s.key} id={`g-${s.key}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={s.color} stopOpacity={0.35} />
                <stop offset="100%" stopColor={s.color} stopOpacity={0.02} />
              </linearGradient>
            ))}
          </defs>
          <CartesianGrid vertical={false} />
          <XAxis dataKey="label" tick={tick} tickLine={false} axisLine={false} interval="preserveStartEnd" minTickGap={18} />
          <YAxis tick={tick} tickLine={false} axisLine={false} width={28} allowDecimals={false} />
          <Tooltip
            cursor={{ stroke: "var(--border)" }}
            content={(p) => (
              <ChartTooltip
                {...p}
                lines={(r) => [
                  [a.name, String(r[a.key]), a.color],
                  [b.name, String(r[b.key]), b.color],
                ]}
              />
            )}
          />
          <Area type="monotone" dataKey={b.key} stroke={b.color} strokeWidth={2} fill={`url(#g-${b.key})`} />
          <Area type="monotone" dataKey={a.key} stroke={a.color} strokeWidth={2} fill={`url(#g-${a.key})`} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

/** A labelled list of horizontal bars, no chart library needed. */
export function ShareBars({ rows, empty }: { rows: { label: ReactNode; key: string; value: number; color: string }[]; empty: string }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  if (!rows.some((r) => r.value > 0)) return <p className="py-6 text-center text-sm text-muted-foreground">{empty}</p>;
  return (
    <ul className="space-y-3">
      {rows.map((r) => (
        <li key={r.key} className="space-y-1">
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span className="truncate">{r.label}</span>
            <span className="num shrink-0 font-medium">{r.value}</span>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-muted">
            <div className="h-full rounded-full transition-[width] duration-500" style={{ width: `${(r.value / max) * 100}%`, background: r.color }} />
          </div>
        </li>
      ))}
    </ul>
  );
}
