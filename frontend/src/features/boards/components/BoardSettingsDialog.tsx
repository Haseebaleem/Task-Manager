import { LogOut, Plus, Trash2, UserMinus } from "lucide-react";
import { useEffect, useState } from "react";
import { Avatar } from "@/components/common/Avatar";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { LabelChip } from "@/components/common/LabelChip";
import { RoleBadge } from "@/components/common/StatusBadge";
import { Field } from "@/components/forms/Field";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Tabs, TabsList, TabsPanel, TabsTab } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { BOARD_COLORS, LABEL_COLORS, tagStyle } from "@/constants/colors";
import { useAuthStore } from "@/store/auth.store";
import type { BoardData, BoardRole } from "@/types/api";
import { cn } from "@/utils/cn";
import { useBoardSettings, useDeleteBoard } from "../hooks/useBoards";

export type SettingsTab = "general" | "members" | "labels" | "danger";

export function ColorPicker({ colors, value, onChange, label }: { colors: readonly string[]; value: string; onChange: (c: string) => void; label: string }) {
  return (
    <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={label}>
      {colors.map((c) => (
        <button
          key={c}
          type="button"
          role="radio"
          aria-checked={value === c}
          aria-label={c}
          onClick={() => onChange(c)}
          className={cn("tag-solid size-7 rounded-lg ring-offset-2 ring-offset-popover transition-transform hover:scale-110", value === c && "ring-2 ring-foreground")}
          style={tagStyle(c)}
        />
      ))}
    </div>
  );
}

function General({ data }: { data: BoardData }) {
  const s = useBoardSettings(data.board.id);
  const [name, setName] = useState(data.board.name);
  const [description, setDescription] = useState(data.board.description ?? "");
  const [color, setColor] = useState(data.board.color);
  const owner = data.board.myRole === "OWNER";
  const changed = name.trim() !== data.board.name || (description.trim() || null) !== data.board.description || color !== data.board.color;
  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (name.trim().length >= 2) s.update.mutate({ name: name.trim(), description: description.trim() || null, color });
      }}
    >
      {!owner && <p className="rounded-lg bg-muted px-3 py-2 text-xs text-muted-foreground">Only an owner can change these.</p>}
      <Field label="Name" error={name.trim().length < 2 ? "At least 2 characters" : undefined}>
        <Input value={name} onChange={(e) => setName(e.target.value)} maxLength={60} disabled={!owner} />
      </Field>
      <Field label="Description" optional>
        <Textarea rows={3} value={description} onChange={(e) => setDescription(e.target.value)} maxLength={300} disabled={!owner} />
      </Field>
      <div className="space-y-1.5">
        <span className="text-sm font-medium">Colour</span>
        <ColorPicker colors={BOARD_COLORS} value={color} onChange={(c) => owner && setColor(c)} label="Board colour" />
      </div>
      <p className="text-xs text-muted-foreground">
        Card key: <span className="num font-medium text-foreground">{data.board.key}</span> (cards are numbered {data.board.key}-1, {data.board.key}-2…)
      </p>
      {owner && (
        <Button type="submit" disabled={!changed || name.trim().length < 2} loading={s.update.isPending}>
          Save changes
        </Button>
      )}
    </form>
  );
}

function Members({ data, onLeft }: { data: BoardData; onLeft: () => void }) {
  const s = useBoardSettings(data.board.id);
  const me = useAuthStore((st) => st.user?.id);
  const owner = data.board.myRole === "OWNER";
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<"EDITOR" | "VIEWER">("EDITOR");
  const [removing, setRemoving] = useState<{ id: string; name: string } | null>(null);
  const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
  return (
    <div className="space-y-5">
      {owner && (
        <form
          className="flex flex-col gap-2 sm:flex-row"
          onSubmit={(e) => {
            e.preventDefault();
            if (emailOk) s.addMember.mutate({ email: email.trim().toLowerCase(), role }, { onSuccess: () => setEmail("") });
          }}
        >
          <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="teammate@company.com" aria-label="Email of the person to add" className="flex-1" />
          <Select aria-label="Role" className="sm:w-32" value={role} onChange={(v) => setRole(v as "EDITOR" | "VIEWER")} options={[{ value: "EDITOR", label: "Editor" }, { value: "VIEWER", label: "Viewer" }]} />
          <Button type="submit" disabled={!emailOk} loading={s.addMember.isPending}>
            <Plus /> Add
          </Button>
        </form>
      )}
      {owner && <p className="-mt-3 text-xs text-muted-foreground">They need an account first. Try bob@demo.local or dan@demo.local on a demo board.</p>}
      <ul className="divide-y rounded-xl border">
        {data.members.map((m) => (
          <li key={m.id} className="flex items-center gap-3 px-3 py-2.5">
            <Avatar person={m} size="md" />
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-medium">
                {m.name} {m.id === me && <span className="text-xs font-normal text-muted-foreground">(you)</span>}
              </div>
              <div className="truncate text-xs text-muted-foreground">{m.email}</div>
            </div>
            {owner && m.id !== me ? (
              <Select
                aria-label={`Role of ${m.name}`}
                className="h-8 w-28"
                value={m.role}
                onChange={(r) => s.memberRole.mutate({ userId: m.id, role: r as BoardRole })}
                options={[
                  { value: "OWNER", label: "Owner" },
                  { value: "EDITOR", label: "Editor" },
                  { value: "VIEWER", label: "Viewer" },
                ]}
              />
            ) : (
              <RoleBadge role={m.role} />
            )}
            {(owner || m.id === me) && (
              <Button variant="ghost" size="icon-sm" aria-label={m.id === me ? "Leave board" : `Remove ${m.name}`} onClick={() => setRemoving({ id: m.id, name: m.name })}>
                {m.id === me ? <LogOut /> : <UserMinus />}
              </Button>
            )}
          </li>
        ))}
      </ul>
      <dl className="grid gap-1 text-xs text-muted-foreground sm:grid-cols-3">
        <div><dt className="font-medium text-foreground">Owner</dt><dd>Everything, incl. members and deleting the board.</dd></div>
        <div><dt className="font-medium text-foreground">Editor</dt><dd>Adds, edits and moves cards, columns and labels.</dd></div>
        <div><dt className="font-medium text-foreground">Viewer</dt><dd>Sees the board and reads comments.</dd></div>
      </dl>
      <ConfirmDialog
        open={Boolean(removing)}
        onOpenChange={(o) => !o && setRemoving(null)}
        danger
        title={removing?.id === me ? "Leave this board?" : `Remove ${removing?.name}?`}
        description={removing?.id === me ? "You lose access straight away. An owner can add you back." : "They lose access and are unassigned from its cards. Their comments and history stay."}
        confirmLabel={removing?.id === me ? "Leave" : "Remove"}
        loading={s.removeMember.isPending}
        onConfirm={() =>
          removing &&
          s.removeMember.mutate(removing.id, {
            onSuccess: () => {
              const left = removing.id === me;
              setRemoving(null);
              if (left) onLeft();
            },
          })
        }
      />
    </div>
  );
}

function Labels({ data }: { data: BoardData }) {
  const s = useBoardSettings(data.board.id);
  const canEdit = data.board.myRole !== "VIEWER";
  const [name, setName] = useState("");
  const [color, setColor] = useState<string>("blue");
  const [editing, setEditing] = useState<string | null>(null);
  const counts = new Map<string, number>();
  for (const c of data.cards) for (const l of c.labelIds) counts.set(l, (counts.get(l) ?? 0) + 1);
  return (
    <div className="space-y-5">
      {canEdit && (
        <form
          className="space-y-3 rounded-xl border p-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (name.trim()) s.createLabel.mutate({ name: name.trim(), color }, { onSuccess: () => setName("") });
          }}
        >
          <div className="flex gap-2">
            <Input value={name} onChange={(e) => setName(e.target.value)} maxLength={24} placeholder="New label, e.g. Bug" aria-label="Label name" />
            <Button type="submit" disabled={!name.trim()} loading={s.createLabel.isPending}>
              <Plus /> Add
            </Button>
          </div>
          <ColorPicker colors={LABEL_COLORS} value={color} onChange={setColor} label="Label colour" />
        </form>
      )}
      {data.labels.length === 0 && <p className="text-sm text-muted-foreground">No labels yet.</p>}
      <ul className="space-y-1.5">
        {data.labels.map((l) => (
          <li key={l.id} className="rounded-xl border px-3 py-2">
            <div className="flex items-center gap-3">
              <LabelChip label={l} />
              <span className="text-xs text-muted-foreground">{counts.get(l.id) ?? 0} cards</span>
              <span className="flex-1" />
              {canEdit && (
                <>
                  <Button variant="ghost" size="sm" onClick={() => setEditing(editing === l.id ? null : l.id)}>
                    {editing === l.id ? "Done" : "Edit"}
                  </Button>
                  <Button variant="ghost" size="icon-sm" aria-label={`Delete label ${l.name}`} onClick={() => s.deleteLabel.mutate(l.id)}>
                    <Trash2 />
                  </Button>
                </>
              )}
            </div>
            {editing === l.id && (
              <div className="mt-3 space-y-3">
                <Input
                  defaultValue={l.name}
                  maxLength={24}
                  aria-label="Label name"
                  onBlur={(e) => {
                    const v = e.target.value.trim();
                    if (v && v !== l.name) s.updateLabel.mutate({ id: l.id, name: v });
                  }}
                />
                <ColorPicker colors={LABEL_COLORS} value={l.color} onChange={(c) => s.updateLabel.mutate({ id: l.id, color: c })} label="Label colour" />
              </div>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

function Danger({ data }: { data: BoardData }) {
  const del = useDeleteBoard();
  const [confirm, setConfirm] = useState(false);
  const [typed, setTyped] = useState("");
  return (
    <div className="space-y-3 rounded-xl border border-danger/30 bg-danger/5 p-4">
      <h3 className="text-sm font-semibold text-danger">Delete this board</h3>
      <p className="text-sm text-muted-foreground">Every column, card, comment and its history are removed for everyone. This cannot be undone.</p>
      {data.board.isDemo ? (
        <p className="text-sm">Demo boards stay so every visitor can try them. Create your own board to try deleting.</p>
      ) : (
        <Button variant="danger" onClick={() => setConfirm(true)}>
          <Trash2 /> Delete board
        </Button>
      )}
      <ConfirmDialog
        open={confirm}
        onOpenChange={(o) => {
          setConfirm(o);
          setTyped("");
        }}
        danger
        title={`Delete ${data.board.name}?`}
        description={<>Type the board&apos;s key <b>{data.board.key}</b> to confirm.</>}
        confirmLabel="Delete for good"
        loading={del.isPending}
        onConfirm={() => typed.trim().toUpperCase() === data.board.key && del.mutate(data.board.id)}
      >
        <Input value={typed} onChange={(e) => setTyped(e.target.value)} aria-label="Board key" placeholder={data.board.key} autoFocus />
      </ConfirmDialog>
    </div>
  );
}

export function BoardSettingsDialog({ open, tab, onTab, data, onClose, onLeft }: { open: boolean; tab: SettingsTab; onTab: (t: SettingsTab) => void; data: BoardData; onClose: () => void; onLeft: () => void }) {
  // The general form starts from the saved board each time it opens.
  const [key, setKey] = useState(0);
  useEffect(() => {
    if (open) setKey((k) => k + 1);
  }, [open]);
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="lg" title="Board settings" description={data.board.name}>
        <Tabs value={tab} onValueChange={(v) => onTab(v as SettingsTab)}>
          <TabsList>
            <TabsTab value="general">General</TabsTab>
            <TabsTab value="members">Members ({data.members.length})</TabsTab>
            <TabsTab value="labels">Labels</TabsTab>
            {data.board.myRole === "OWNER" && <TabsTab value="danger">Danger zone</TabsTab>}
          </TabsList>
          <div className="pt-5">
            <TabsPanel value="general">
              <General key={key} data={data} />
            </TabsPanel>
            <TabsPanel value="members">
              <Members data={data} onLeft={onLeft} />
            </TabsPanel>
            <TabsPanel value="labels">
              <Labels data={data} />
            </TabsPanel>
            {data.board.myRole === "OWNER" && (
              <TabsPanel value="danger">
                <Danger data={data} />
              </TabsPanel>
            )}
          </div>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
