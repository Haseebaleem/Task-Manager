import { ArrowRight, Code2, Database, Lock, Radio } from "lucide-react";
import { Link } from "react-router";
import { buttonVariants } from "@/components/ui/button";
import { SITE } from "@/constants/site";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";
import { ProsePage } from "../components/Prose";

const STACK = [
  { icon: Code2, title: "Front end", body: "React 19, TypeScript, Vite, Tailwind CSS 4, TanStack Query, dnd-kit for drag and drop, Base UI. Every page is its own download." },
  { icon: Database, title: "Back end", body: "Node.js with Express 5, Prisma 7 on PostgreSQL, Zod validation on every request, Redis for caching with an in-memory fallback." },
  { icon: Radio, title: "Real time", body: "Socket.io rooms per board, joined only by members. Card changes, presence and notifications are pushed, not polled." },
  { icon: Lock, title: "Safety", body: "Board roles checked on the server for every request and socket event, rate-limited sign-in, suspended accounts signed out at once." },
];

export default function AboutPage() {
  useDocumentTitle("About");
  return (
    <ProsePage eyebrow="About" title="A board the whole team can trust" intro={SITE.description}>
      <section>
        <h2>Why it exists</h2>
        <p>
          Small teams lose hours asking “where is this at?”. A board only answers that if it is up to date and everyone sees the same thing.
          Task-Manager keeps one live board per project: when someone moves a card, every open screen moves it too, and the history says who did it
          and why.
        </p>
      </section>
      <section>
        <h2>What makes it different</h2>
        <ul>
          <li>Real-time by default: changes, presence (who is on the board, which card they have open) and notifications arrive over a socket.</li>
          <li>A card sent back to an earlier column needs a reason, which goes into its history and to the people on it.</li>
          <li>Cards keep their order exactly, even when two people drag at the same time, using fractional positions on the server.</li>
          <li>Owners, editors and viewers per board; platform admins manage accounts but cannot read private boards.</li>
        </ul>
      </section>
      <section>
        <h2>How it is built</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          {STACK.map((s) => (
            <div key={s.title} className="rounded-xl border bg-card p-4 shadow-elev">
              <s.icon className="size-5 text-primary" />
              <h3 className="mt-2 font-semibold">{s.title}</h3>
              <p className="mt-1 text-sm">{s.body}</p>
            </div>
          ))}
        </div>
      </section>
      <section>
        <h2>A portfolio project</h2>
        <p>
          This is a working demonstration, not a commercial service. The demo boards are reset once a day. The source code is on{" "}
          <a href={SITE.github} target="_blank" rel="noreferrer" className="text-primary hover:underline">
            GitHub
          </a>
          .
        </p>
        <Link to="/login" className={buttonVariants({ variant: "brand" })}>
          Try the demo <ArrowRight />
        </Link>
      </section>
    </ProsePage>
  );
}
