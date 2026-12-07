import { CornerDownRight, MessageSquare, Pencil, Trash2 } from "lucide-react";
import { Fragment, useMemo, useRef, useState, type ReactNode } from "react";
import { Avatar } from "@/components/common/Avatar";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuthStore } from "@/store/auth.store";
import type { BoardRole, Comment, Member } from "@/types/api";
import { cn } from "@/utils/cn";
import { timeAgo } from "@/utils/format";

/** "@Alice Johnson" in a comment shows as a highlighted mention when Alice is on the board. */
function renderBody(body: string, members: Member[]): ReactNode {
  if (!members.length) return body;
  const names = [...members].sort((a, b) => b.name.length - a.name.length).map((m) => m.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  const re = new RegExp(`@(${names.join("|")})`, "g");
  const parts: ReactNode[] = [];
  let last = 0;
  for (const m of body.matchAll(re)) {
    parts.push(body.slice(last, m.index));
    parts.push(
      <span key={m.index} className="rounded bg-primary/10 px-0.5 font-medium text-primary">
        {m[0]}
      </span>,
    );
    last = (m.index ?? 0) + m[0].length;
  }
  parts.push(body.slice(last));
  return parts;
}

/** Text box with an @ menu that lists board members. */
function Composer({ members, onSubmit, placeholder, autoFocus, initial = "", submitLabel = "Comment", onCancel }: {
  members: Member[];
  onSubmit: (body: string, mentionIds: string[]) => Promise<unknown>;
  placeholder: string;
  autoFocus?: boolean;
  initial?: string;
  submitLabel?: string;
  onCancel?: () => void;
}) {
  const [text, setText] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [menu, setMenu] = useState<{ query: string; start: number } | null>(null);
  const [active, setActive] = useState(0);
  const ref = useRef<HTMLTextAreaElement>(null);
  const matches = useMemo(() => (menu ? members.filter((m) => m.name.toLowerCase().includes(menu.query.toLowerCase())).slice(0, 6) : []), [menu, members]);

  const onChange = (value: string, caret: number) => {
    setText(value);
    const upto = value.slice(0, caret);
    const at = /(^|\s)@([\p{L} ]{0,20})$/u.exec(upto);
    if (at) {
      setMenu({ query: at[2]!, start: caret - at[2]!.length - 1 });
      setActive(0);
    } else setMenu(null);
  };
  const pick = (m: Member) => {
    if (!menu) return;
    const caret = ref.current?.selectionStart ?? text.length;
    const next = `${text.slice(0, menu.start)}@${m.name} ${text.slice(caret)}`;
    setText(next);
    setMenu(null);
    requestAnimationFrame(() => {
      const pos = menu.start + m.name.length + 2;
      ref.current?.focus();
      ref.current?.setSelectionRange(pos, pos);
    });
  };
  const submit = async () => {
    const body = text.trim();
    if (!body) return;
    const mentionIds = members.filter((m) => body.includes(`@${m.name}`)).map((m) => m.id);
    setBusy(true);
    try {
      await onSubmit(body, mentionIds);
      setText("");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="relative">
      <textarea
        ref={ref}
        autoFocus={autoFocus}
        rows={2}
        value={text}
        maxLength={4000}
        placeholder={placeholder}
        aria-label={placeholder}
        onChange={(e) => onChange(e.target.value, e.target.selectionStart)}
        onKeyDown={(e) => {
          if (menu && matches.length) {
            if (e.key === "ArrowDown") return void (e.preventDefault(), setActive((a) => (a + 1) % matches.length));
            if (e.key === "ArrowUp") return void (e.preventDefault(), setActive((a) => (a - 1 + matches.length) % matches.length));
            if (e.key === "Enter" || e.key === "Tab") return void (e.preventDefault(), pick(matches[active]!));
            if (e.key === "Escape") return void setMenu(null);
          }
          if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) void submit();
          if (e.key === "Escape" && onCancel) onCancel();
        }}
        className="w-full resize-y rounded-xl border bg-card px-3 py-2 text-sm outline-none focus:border-primary/50 focus:ring-2 focus:ring-ring/30"
      />
      {menu && matches.length > 0 && (
        <ul className="absolute bottom-full left-2 z-10 mb-1 w-56 rounded-xl border bg-popover p-1 shadow-xl" role="listbox" aria-label="Mention someone">
          {matches.map((m, i) => (
            <li key={m.id}>
              <button
                type="button"
                role="option"
                aria-selected={i === active}
                onMouseDown={(e) => {
                  e.preventDefault();
                  pick(m);
                }}
                className={cn("flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-sm", i === active && "bg-accent")}
              >
                <Avatar person={m} size="xs" /> {m.name}
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="mt-2 flex items-center gap-2">
        <Button size="sm" onClick={() => void submit()} loading={busy} disabled={!text.trim()}>
          {submitLabel}
        </Button>
        {onCancel && (
          <Button size="sm" variant="ghost" onClick={onCancel}>
            Cancel
          </Button>
        )}
        <span className="ml-auto hidden text-[11px] text-muted-foreground sm:block">@ to mention · Ctrl+Enter to send</span>
      </div>
    </div>
  );
}

interface Props {
  comments: Comment[] | undefined;
  loading: boolean;
  members: Member[];
  myRole: BoardRole;
  onAdd: (body: string, mentionIds: string[], parentId?: string) => Promise<unknown>;
  onEdit: (id: string, body: string) => Promise<unknown>;
  onDelete: (id: string) => void;
}

export function CardComments({ comments, loading, members, myRole, onAdd, onEdit, onDelete }: Props) {
  const me = useAuthStore((s) => s.user?.id);
  const [replyTo, setReplyTo] = useState<string | null>(null);
  const [editing, setEditing] = useState<string | null>(null);

  const one = (c: Comment, isReply: boolean) => (
    <div className={cn("flex gap-2.5", isReply && "mt-3")}>
      <Avatar person={c.author} size="sm" />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-baseline gap-x-2 text-sm">
          <span className="font-medium">{c.author.name}</span>
          <time className="text-[11px] text-muted-foreground" dateTime={c.createdAt} title={new Date(c.createdAt).toLocaleString()}>
            {timeAgo(c.createdAt)}
          </time>
          {c.editedAt && <span className="text-[11px] text-muted-foreground">(edited)</span>}
        </div>
        {editing === c.id ? (
          <div className="mt-1.5">
            <Composer members={members} initial={c.body} autoFocus placeholder="Edit your comment" submitLabel="Save" onCancel={() => setEditing(null)} onSubmit={async (body) => {
              await onEdit(c.id, body);
              setEditing(null);
            }} />
          </div>
        ) : (
          <p className="mt-0.5 text-sm whitespace-pre-wrap [overflow-wrap:anywhere]">{renderBody(c.body, members)}</p>
        )}
        {editing !== c.id && (
          <div className="mt-1 flex gap-3 text-[11px] text-muted-foreground">
            <button type="button" className="hover:text-foreground" onClick={() => setReplyTo(isReply ? c.parentId : c.id)}>
              Reply
            </button>
            {c.author.id === me && (
              <button type="button" className="inline-flex items-center gap-1 hover:text-foreground" onClick={() => setEditing(c.id)}>
                <Pencil className="size-3" /> Edit
              </button>
            )}
            {(c.author.id === me || myRole === "OWNER") && (
              <button type="button" className="inline-flex items-center gap-1 hover:text-danger" onClick={() => onDelete(c.id)}>
                <Trash2 className="size-3" /> Delete
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );

  return (
    <section className="space-y-4" data-tour="card-comments">
      <Composer members={members} placeholder="Write a comment…" onSubmit={(body, ids) => onAdd(body, ids)} />
      {loading && <Skeleton className="h-20" />}
      {!loading && !comments?.length && (
        <p className="flex items-center gap-2 py-4 text-sm text-muted-foreground">
          <MessageSquare className="size-4" /> No comments yet. Ask a question or share progress.
        </p>
      )}
      <ul className="space-y-5">
        {comments?.map((c) => (
          <li key={c.id}>
            {one(c, false)}
            {(c.replies?.length || replyTo === c.id) && (
              <div className="mt-1 ml-4 border-l-2 pl-4">
                {c.replies?.map((r) => <Fragment key={r.id}>{one(r, true)}</Fragment>)}
                {replyTo === c.id && (
                  <div className="mt-3 flex gap-2">
                    <CornerDownRight className="mt-2 size-4 shrink-0 text-muted-foreground" />
                    <div className="flex-1">
                      <Composer members={members} autoFocus placeholder={`Reply to ${c.author.name}`} submitLabel="Reply" onCancel={() => setReplyTo(null)} onSubmit={async (body, ids) => {
                        await onAdd(body, ids, c.id);
                        setReplyTo(null);
                      }} />
                    </div>
                  </div>
                )}
              </div>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
