import { Archive, ArchiveRestore, CalendarDays, Columns3, Flag, Link2, Tag, Trash2, Users, X } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { ActivityItem } from "@/components/activity/ActivityItem";
import { Avatar } from "@/components/common/Avatar";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { LabelChip } from "@/components/common/LabelChip";
import { MultiPicker } from "@/components/common/MultiPicker";
import { PRIORITY, PRIORITY_ORDER } from "@/constants/priority";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { Sheet } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsPanel, TabsTab } from "@/components/ui/tabs";
import { tagStyle } from "@/constants/colors";
import { useAuthStore } from "@/store/auth.store";
import type { BoardData, Priority } from "@/types/api";
import { dueDay, dueState, formatDate, timeAgo } from "@/utils/format";
import { cn } from "@/utils/cn";
import { useCard, useCardActions, useCardActivity, useCardComments } from "../hooks/useCard";
import { CardChecklist } from "./CardChecklist";
import { CardComments } from "./CardComments";

interface Props {
  cardId: string | null;
  board: BoardData;
  onClose: () => void;
  /** Moving to another column goes through the page (it may ask for a reason). */
  onMoveTo: (cardId: string, columnId: string) => void;
}

function Row({ icon, label, children }: { icon: ReactNode; label: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[7.5rem_1fr] items-center gap-2 py-1 text-sm">
      <span className="flex items-center gap-2 text-muted-foreground [&_svg]:size-4">
        {icon}
        {label}
      </span>
      <div className="min-w-0">{children}</div>
    </div>
  );
}

/** Title that grows with its text and saves on blur / Enter. */
function TitleField({ value, disabled, onSave }: { value: string; disabled: boolean; onSave: (v: string) => void }) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const [text, setText] = useState(value);
  useEffect(() => setText(value), [value]);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }, [text]);
  const save = () => {
    const t = text.trim();
    if (!t) return setText(value);
    if (t !== value) onSave(t);
  };
  return (
    <textarea
      ref={ref}
      rows={1}
      value={text}
      disabled={disabled}
      maxLength={200}
      aria-label="Card title"
      onChange={(e) => setText(e.target.value.replace(/\n/g, ""))}
      onBlur={save}
      onKeyDown={(e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          (e.target as HTMLTextAreaElement).blur();
        }
        if (e.key === "Escape") setText(value);
      }}
      className="-mx-2 w-[calc(100%+1rem)] resize-none overflow-hidden rounded-lg bg-transparent px-2 py-1 text-xl font-semibold tracking-tight outline-none hover:bg-accent/50 focus:bg-card focus:ring-2 focus:ring-ring/30 disabled:hover:bg-transparent"
    />
  );
}

function DescriptionField({ value, disabled, onSave }: { value: string | null; disabled: boolean; onSave: (v: string | null) => Promise<unknown> }) {
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(value ?? "");
  useEffect(() => {
    if (!editing) setText(value ?? "");
  }, [value, editing]);
  if (!editing) {
    return (
      <button
        type="button"
        disabled={disabled}
        onClick={() => setEditing(true)}
        className={cn("block w-full rounded-xl border border-transparent px-3 py-2 text-left text-sm whitespace-pre-wrap [overflow-wrap:anywhere]", !disabled && "hover:border-border hover:bg-accent/40", !value && "text-muted-foreground")}
      >
        {value || (disabled ? "No description." : "Add more detail: what done looks like, links, steps to reproduce…")}
      </button>
    );
  }
  return (
    <div className="space-y-2">
      <textarea
        autoFocus
        rows={6}
        maxLength={10000}
        value={text}
        aria-label="Description"
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Escape") setEditing(false);
        }}
        className="w-full resize-y rounded-xl border bg-card px-3 py-2 text-sm outline-none focus:border-primary/50 focus:ring-2 focus:ring-ring/30"
      />
      <div className="flex gap-2">
        <Button
          size="sm"
          onClick={async () => {
            await onSave(text.trim() || null);
            setEditing(false);
          }}
        >
          Save
        </Button>
        <Button size="sm" variant="ghost" onClick={() => setEditing(false)}>
          Cancel
        </Button>
      </div>
    </div>
  );
}

/** Everything about one card: details, checklist, comments, history. Opens from the board (?card=). */
export function CardPanel({ cardId, board, onClose, onMoveTo }: Props) {
  const open = Boolean(cardId);
  const { data: card, isLoading, isError } = useCard(cardId);
  const comments = useCardComments(cardId);
  const activity = useCardActivity(cardId);
  const actions = useCardActions(cardId ?? "", board.board.id);
  const me = useAuthStore((s) => s.user?.id);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [tab, setTab] = useState<"comments" | "activity">("comments");

  const role = board.board.myRole;
  const canEdit = role !== "VIEWER" && !card?.archivedAt;
  const canDelete = role === "OWNER" || card?.createdBy.id === me;
  const due = card?.dueDate ? dueDay(card.dueDate) : "";

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      toast.success("Link copied");
    } catch {
      toast.error("Could not copy the link");
    }
  };

  return (
    <Sheet
      open={open}
      onOpenChange={(o) => !o && onClose()}
      className="max-w-2xl"
      title={
        <span className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
          <span className="tag-solid size-2.5 rounded-[4px]" style={tagStyle(board.board.color)} aria-hidden />
          {board.board.name}
          {card && <span className="num">· {board.board.key}-{card.number}</span>}
        </span>
      }
      footer={
        card && role !== "VIEWER" ? (
          <div className="flex w-full flex-wrap items-center gap-2">
            <Button variant="ghost" size="sm" onClick={() => void copyLink()}>
              <Link2 /> Copy link
            </Button>
            <span className="flex-1" />
            {card.archivedAt ? (
              <Button variant="outline" size="sm" onClick={() => actions.restore.mutate()} loading={actions.restore.isPending}>
                <ArchiveRestore /> Restore
              </Button>
            ) : (
              <Button variant="outline" size="sm" onClick={() => actions.archive.mutate(undefined, { onSuccess: onClose })} loading={actions.archive.isPending} data-tour="card-archive">
                <Archive /> Archive
              </Button>
            )}
            {canDelete && (
              <Button variant="ghost" size="sm" className="text-danger hover:bg-danger/10" onClick={() => setConfirmDelete(true)}>
                <Trash2 /> Delete
              </Button>
            )}
          </div>
        ) : undefined
      }
    >
      {isLoading && (
        <div className="space-y-4">
          <Skeleton className="h-8 w-3/4" />
          <Skeleton className="h-32" />
          <Skeleton className="h-24" />
        </div>
      )}
      {isError && (
        <div className="py-12 text-center text-sm text-muted-foreground">
          This card is gone: it was deleted or you lost access.
          <div className="mt-3">
            <Button variant="outline" size="sm" onClick={onClose}>
              <X /> Close
            </Button>
          </div>
        </div>
      )}
      {card && (
        <div className="space-y-6" data-card-panel={card.id}>
          {card.archivedAt && (
            <div className="rounded-xl border border-warning/30 bg-warning/10 px-3 py-2 text-sm text-warning">Archived {timeAgo(card.archivedAt)}. Restore it to edit or move it.</div>
          )}
          <div>
            <TitleField value={card.title} disabled={!canEdit} onSave={(title) => actions.update.mutate({ title })} />
            <p className="mt-1 text-xs text-muted-foreground">
              Created by {card.createdBy.name} {timeAgo(card.createdAt)}
              {card.completedAt && <> · completed {formatDate(card.completedAt)}</>}
            </p>
          </div>

          <div className="rounded-2xl border bg-card/60 px-3 py-2" data-tour="card-props">
            <Row icon={<Columns3 />} label="Column">
              <Select
                aria-label="Column"
                className="h-8"
                disabled={!canEdit}
                value={card.column.id}
                onChange={(columnId) => columnId !== card.column.id && onMoveTo(card.id, columnId)}
                options={board.columns.map((c) => ({ value: c.id, label: c.isDone ? `${c.name} ✓` : c.name }))}
              />
            </Row>
            <Row icon={<Flag />} label="Priority">
              <Select
                aria-label="Priority"
                className="h-8"
                disabled={!canEdit}
                value={card.priority}
                onChange={(p) => actions.update.mutate({ priority: p as Priority })}
                options={PRIORITY_ORDER.map((p) => ({ value: p, label: PRIORITY[p].label }))}
              />
            </Row>
            <Row icon={<CalendarDays />} label="Due date">
              <div className="flex items-center gap-2">
                <input
                  type="date"
                  aria-label="Due date"
                  disabled={!canEdit}
                  value={due}
                  onChange={(e) => actions.update.mutate({ dueDate: e.target.value || null })}
                  className={cn(
                    "h-8 rounded-lg border border-input bg-card px-2 text-sm outline-none focus:ring-2 focus:ring-ring/30",
                    card.dueDate && dueState(card.dueDate, Boolean(card.completedAt)) === "overdue" && "border-danger/50 text-danger",
                  )}
                />
                {due && canEdit && (
                  <button type="button" className="text-xs text-muted-foreground hover:text-foreground" onClick={() => actions.update.mutate({ dueDate: null })}>
                    Clear
                  </button>
                )}
              </div>
            </Row>
            <Row icon={<Users />} label="Assignees">
              <div className="flex flex-wrap items-center gap-1.5">
                {card.assignees.map((a) => (
                  <span key={a.id} className="inline-flex items-center gap-1.5 rounded-full border bg-card py-0.5 pr-2 pl-0.5 text-xs">
                    <Avatar person={a} size="xs" /> {a.name}
                  </span>
                ))}
                {canEdit && (
                  <MultiPicker
                    trigger={<button type="button" className="rounded-full border border-dashed px-2 py-0.5 text-xs text-muted-foreground hover:text-foreground">{card.assignees.length ? "Change" : "+ Assign"}</button>}
                    options={board.members.filter((m) => m.role !== "VIEWER").map((m) => ({ value: m.id, label: m.name, icon: <Avatar person={m} size="xs" />, hint: m.id === me ? "you" : undefined }))}
                    value={card.assignees.map((a) => a.id)}
                    onChange={(assigneeIds) => actions.update.mutate({ assigneeIds })}
                    placeholder="Search people"
                    empty="No editors match"
                  />
                )}
                {!canEdit && !card.assignees.length && <span className="text-muted-foreground">Nobody</span>}
              </div>
            </Row>
            <Row icon={<Tag />} label="Labels">
              <div className="flex flex-wrap items-center gap-1.5">
                {card.labels.map((l) => (
                  <LabelChip key={l.id} label={l} />
                ))}
                {canEdit && (
                  <MultiPicker
                    trigger={<button type="button" className="rounded-md border border-dashed px-2 py-0.5 text-xs text-muted-foreground hover:text-foreground">{card.labels.length ? "Change" : "+ Label"}</button>}
                    options={board.labels.map((l) => ({ value: l.id, label: l.name, icon: <span className="tag-solid size-2.5 rounded-full" style={tagStyle(l.color)} /> }))}
                    value={card.labels.map((l) => l.id)}
                    onChange={(labelIds) => actions.update.mutate({ labelIds })}
                    placeholder="Search labels"
                    empty="No labels. Add them in board settings."
                  />
                )}
                {!canEdit && !card.labels.length && <span className="text-muted-foreground">None</span>}
              </div>
            </Row>
          </div>

          <section className="space-y-2">
            <h3 className="text-sm font-semibold">Description</h3>
            <DescriptionField value={card.description} disabled={!canEdit} onSave={(description) => actions.update.mutateAsync({ description })} />
          </section>

          <CardChecklist
            items={card.checklist}
            canEdit={canEdit}
            onAdd={(text) => actions.addItem.mutateAsync(text)}
            onToggle={(id, done) => actions.toggleItem.mutate({ id, done })}
            onRename={(id, text) => actions.renameItem.mutate({ id, text })}
            onDelete={(id) => actions.deleteItem.mutate(id)}
          />

          <Tabs value={tab} onValueChange={(v) => setTab(v as typeof tab)}>
            <TabsList>
              <TabsTab value="comments">Comments{card.commentCount ? ` (${card.commentCount})` : ""}</TabsTab>
              <TabsTab value="activity">History</TabsTab>
            </TabsList>
            <TabsPanel value="comments" className="pt-4">
              {role === "VIEWER" ? (
                <p className="mb-3 text-xs text-muted-foreground">Viewers can read comments; an owner can make you an editor.</p>
              ) : null}
              {role !== "VIEWER" ? (
                <CardComments
                  comments={comments.data}
                  loading={comments.isLoading}
                  members={board.members}
                  myRole={role}
                  onAdd={(body, mentionIds, parentId) => actions.addComment.mutateAsync({ body, mentionIds, parentId })}
                  onEdit={(id, body) => actions.editComment.mutateAsync({ id, body })}
                  onDelete={(id) => actions.deleteComment.mutate(id)}
                />
              ) : (
                <ul className="space-y-4">
                  {comments.data?.map((c) => (
                    <li key={c.id} className="flex gap-2.5 text-sm">
                      <Avatar person={c.author} size="sm" />
                      <div>
                        <span className="font-medium">{c.author.name}</span> <span className="text-[11px] text-muted-foreground">{timeAgo(c.createdAt)}</span>
                        <p className="whitespace-pre-wrap">{c.body}</p>
                      </div>
                    </li>
                  ))}
                  {!comments.isLoading && !comments.data?.length && <li className="text-sm text-muted-foreground">No comments yet.</li>}
                </ul>
              )}
            </TabsPanel>
            <TabsPanel value="activity" className="pt-4">
              {activity.isLoading && <Skeleton className="h-24" />}
              <ul className="space-y-3">
                {activity.data?.map((a) => (
                  <li key={a.id}>
                    <ActivityItem activity={a} />
                  </li>
                ))}
              </ul>
            </TabsPanel>
          </Tabs>
        </div>
      )}
      <ConfirmDialog
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        danger
        title="Delete this card for good?"
        description="Its checklist, comments and history go too. Archive it instead if you may need it later."
        confirmLabel="Delete card"
        loading={actions.remove.isPending}
        onConfirm={() =>
          actions.remove.mutate(undefined, {
            onSuccess: () => {
              setConfirmDelete(false);
              onClose();
            },
          })
        }
      />
    </Sheet>
  );
}
