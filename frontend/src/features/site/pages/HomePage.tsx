import { Activity, ArrowRight, AtSign, Bell, CheckCircle2, GripVertical, KanbanSquare, ListChecks, Moon, Radio, ShieldCheck, Smartphone, Undo2, Users, Zap } from "lucide-react";
import { Link } from "react-router";
import { buttonVariants } from "@/components/ui/button";
import { SITE } from "@/constants/site";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";
import { cn } from "@/utils/cn";

const FEATURES = [
  { icon: Radio, title: "Live for everyone", body: "Drag a card and everyone on the board sees it move. Avatars show who is here and which card they have open." },
  { icon: GripVertical, title: "Drag, drop, done", body: "Move cards within and between columns with a mouse, a finger (press and hold) or the keyboard. Work-in-progress limits warn when a column is full." },
  { icon: Undo2, title: "Moves back need a reason", body: "Sending a card to an earlier column asks why. The reason goes into its history and to the people on the card." },
  { icon: AtSign, title: "Talk on the card", body: "Comments with replies and @mentions. The person you mention gets a notification the same second." },
  { icon: ListChecks, title: "My tasks, everywhere", body: "One list of everything assigned to you across all boards, filtered by due date, priority or board." },
  { icon: Users, title: "Owners, editors, viewers", body: "Invite by email and choose what each person may do. Viewers read; editors work; owners manage." },
  { icon: Activity, title: "A history you can trust", body: "Every create, edit, move, archive and comment is recorded, per card and per board." },
  { icon: Moon, title: "Phone, dark mode, tours", body: "Works on a phone, in light and dark, and every page has a short guided tour." },
];

const STEPS = [
  { n: "1", title: "Create a board", body: "Start from a template (simple, software sprint, content calendar) or a blank board, and invite your team." },
  { n: "2", title: "Plan the work", body: "Add cards with assignees, labels, due dates, priority and a checklist. Press n to add one quickly." },
  { n: "3", title: "Move it forward", body: "Drag cards across as work happens. Everyone sees it live; the dashboard shows what got done." },
];

export default function HomePage() {
  useDocumentTitle("");
  return (
    <>
      <section className="relative overflow-hidden border-b">
        <div className="bg-grid absolute inset-0 opacity-60 [mask-image:radial-gradient(ellipse_at_top,black,transparent_70%)]" aria-hidden />
        <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-4 py-16 sm:px-6 md:py-24 lg:grid-cols-[1fr_1.1fr]">
          <div className="space-y-6">
            <span className="inline-flex items-center gap-2 rounded-full border bg-card px-3 py-1 text-xs font-medium text-muted-foreground shadow-elev">
              <Zap className="size-3.5 text-primary" /> Real-time Kanban for small teams
            </span>
            <h1 className="text-4xl leading-[1.05] font-semibold tracking-tight sm:text-5xl lg:text-6xl">
              One board.
              <br />
              <span className="text-brand-gradient">Everyone in sync.</span>
            </h1>
            <p className="max-w-lg text-lg text-muted-foreground">{SITE.description}</p>
            <div className="flex flex-wrap gap-3">
              <Link to="/login" className={buttonVariants({ variant: "brand", size: "lg" })}>
                Try the live demo <ArrowRight />
              </Link>
              <Link to="/register" className={buttonVariants({ variant: "outline", size: "lg" })}>
                Create a free account
              </Link>
            </div>
            <ul className="flex flex-wrap gap-x-5 gap-y-2 text-sm text-muted-foreground">
              {["Demo accounts, no sign-up", "Open two windows to see it live", "Works on a phone"].map((t) => (
                <li key={t} className="flex items-center gap-1.5">
                  <CheckCircle2 className="size-4 text-success" /> {t}
                </li>
              ))}
            </ul>
          </div>
          <BoardPreview />
        </div>
      </section>

      <section id="features" className="mx-auto max-w-6xl scroll-mt-20 px-4 py-20 sm:px-6">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-sm font-semibold text-primary">Features</p>
          <h2 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">Less status meetings, more finished cards</h2>
          <p className="mt-3 text-muted-foreground">The board is the status. Everything else is there to keep it honest.</p>
        </div>
        <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURES.map((f) => (
            <div key={f.title} className="group rounded-2xl border bg-card p-5 shadow-elev transition-all hover:-translate-y-0.5 hover:border-primary/40">
              <div className="grid size-10 place-items-center rounded-xl bg-primary/10 text-primary transition-colors group-hover:bg-brand-gradient group-hover:text-white">
                <f.icon className="size-5" />
              </div>
              <h3 className="mt-4 font-semibold">{f.title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{f.body}</p>
            </div>
          ))}
        </div>
      </section>

      <section id="how-it-works" className="scroll-mt-20 border-y bg-sidebar">
        <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
          <div className="max-w-2xl">
            <p className="text-sm font-semibold text-primary">How it works</p>
            <h2 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">From idea to done in three columns</h2>
          </div>
          <ol className="mt-10 grid gap-6 md:grid-cols-3">
            {STEPS.map((s) => (
              <li key={s.n} className="relative rounded-2xl border bg-card p-6 shadow-elev">
                <span className="num grid size-9 place-items-center rounded-full bg-brand-gradient text-sm font-semibold text-white">{s.n}</span>
                <h3 className="mt-4 text-lg font-semibold">{s.title}</h3>
                <p className="mt-1.5 text-sm text-muted-foreground">{s.body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
        <div className="grid gap-6 md:grid-cols-2">
          <RoleCard
            icon={KanbanSquare}
            title="Sign in as a team member"
            body="Alice, Bob, Carol and Dan share three demo boards: a website relaunch, a mobile app and a marketing calendar."
            points={["Each one has their own tasks and notifications", "Sign in as two people in two windows", "Move a card and watch the other window"]}
          />
          <RoleCard
            icon={ShieldCheck}
            title="Sign in as the admin"
            body="See every account, suspend misuse, promote admins and read messages from the contact page."
            points={["Sign-ups and activity per day", "Suspended people are signed out at once", "Board contents stay private"]}
          />
        </div>
      </section>

      <section className="px-4 pb-20 sm:px-6">
        <div className="relative mx-auto max-w-6xl overflow-hidden rounded-3xl bg-brand-gradient px-6 py-14 text-center text-white shadow-2xl sm:px-12">
          <div className="bg-grid absolute inset-0 opacity-15" aria-hidden />
          <div className="relative">
            <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">Move a card in the next minute</h2>
            <p className="mx-auto mt-3 max-w-xl text-white/85">The demo boards reset once a day, so go ahead: drag, comment, mention, archive, invite.</p>
            <div className="mt-8 flex flex-wrap justify-center gap-3">
              <Link to="/login" className={cn(buttonVariants({ size: "lg" }), "bg-white text-primary hover:bg-white/90")}>
                Open the demo <ArrowRight />
              </Link>
              <Link to="/contact" className={cn(buttonVariants({ size: "lg", variant: "outline" }), "border-white/40 bg-transparent text-white hover:bg-white/10")}>
                Talk to us
              </Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}

function RoleCard({ icon: Icon, title, body, points }: { icon: typeof Users; title: string; body: string; points: string[] }) {
  return (
    <div className="rounded-2xl border bg-card p-6 shadow-elev">
      <div className="flex items-center gap-3">
        <div className="grid size-10 place-items-center rounded-xl bg-primary/10 text-primary">
          <Icon className="size-5" />
        </div>
        <h3 className="text-lg font-semibold">{title}</h3>
      </div>
      <p className="mt-3 text-sm text-muted-foreground">{body}</p>
      <ul className="mt-4 space-y-1.5 text-sm">
        {points.map((p) => (
          <li key={p} className="flex items-center gap-2">
            <CheckCircle2 className="size-4 shrink-0 text-success" /> {p}
          </li>
        ))}
      </ul>
      <Link to="/login" className="mt-5 inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline">
        Try it <ArrowRight className="size-3.5" />
      </Link>
    </div>
  );
}

/** A drawn (not screenshotted) board, so it follows the theme. */
function BoardPreview() {
  const cols: { name: string; cards: { t: string; tag: string; hue: number; who: number[]; moving?: boolean }[] }[] = [
    { name: "To do", cards: [{ t: "Pricing page copy", tag: "content", hue: 345, who: [25] }, { t: "Fix Safari login", tag: "bug", hue: 25, who: [160] }] },
    { name: "In progress", cards: [{ t: "New onboarding flow", tag: "design", hue: 300, who: [283, 220], moving: true }, { t: "Search API", tag: "backend", hue: 150, who: [55] }] },
    { name: "Done", cards: [{ t: "Dark mode", tag: "frontend", hue: 230, who: [283] }] },
  ];
  return (
    <div className="relative" aria-hidden>
      <div className="absolute -inset-6 rounded-[2rem] bg-brand-gradient opacity-20 blur-3xl" />
      <div className="relative overflow-hidden rounded-2xl border bg-card shadow-2xl">
        <div className="flex items-center gap-1.5 border-b bg-muted/50 px-4 py-2.5">
          <span className="size-2.5 rounded-full bg-danger/60" />
          <span className="size-2.5 rounded-full bg-warning/60" />
          <span className="size-2.5 rounded-full bg-success/60" />
          <span className="ml-3 text-xs text-muted-foreground">Website relaunch</span>
          <span className="ml-auto flex items-center gap-1 text-[10px] text-success">
            <span className="live-dot size-1.5 rounded-full bg-success" /> Live · 3 here
          </span>
        </div>
        <div className="grid grid-cols-3 gap-2 bg-board p-3">
          {cols.map((c) => (
            <div key={c.name} className="rounded-xl bg-column p-2">
              <div className="mb-2 flex items-center justify-between px-1 text-[11px] font-semibold">
                {c.name} <span className="num text-muted-foreground">{c.cards.length}</span>
              </div>
              <div className="space-y-2">
                {c.cards.map((card) => (
                  <div key={card.t} className={cn("rounded-lg border bg-card p-2 shadow-card", card.moving && "rotate-[-2deg] ring-2 ring-primary/40")}>
                    <span className="rounded px-1 py-0.5 text-[9px] font-medium" style={{ background: `oklch(0.92 0.06 ${card.hue})`, color: `oklch(0.4 0.14 ${card.hue})` }}>
                      {card.tag}
                    </span>
                    <div className="mt-1 text-[11px] leading-tight font-medium">{card.t}</div>
                    <div className="mt-1.5 flex -space-x-1">
                      {card.who.map((h) => (
                        <span key={h} className="size-4 rounded-full ring-2 ring-card" style={{ background: `oklch(0.62 0.17 ${h})` }} />
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
        <div className="flex items-center gap-2 border-t px-3 py-2 text-[11px] text-muted-foreground">
          <Bell className="size-3.5 text-primary" /> <b className="text-foreground">Bob</b> mentioned you on “New onboarding flow”
          <Smartphone className="ml-auto size-3.5" />
        </div>
      </div>
    </div>
  );
}
