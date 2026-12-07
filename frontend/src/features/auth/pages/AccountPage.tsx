import { zodResolver } from "@hookform/resolvers/zod";
import { KeyRound, Trash2, UserRound } from "lucide-react";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { Avatar } from "@/components/common/Avatar";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { PageHeader } from "@/components/common/PageHeader";
import { Field } from "@/components/forms/Field";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { errorMessage } from "@/services/api-client";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";
import { useAuthStore } from "@/store/auth.store";
import { cn } from "@/utils/cn";
import { formatDateTime } from "@/utils/format";
import { passwordRule } from "@/utils/password";
import { useChangePassword, useDeleteAccount, useDemoAccounts, useUpdateMe } from "../hooks/useAuth";

const HUES = [283, 250, 220, 190, 160, 130, 85, 55, 25, 345];

const nameSchema = z.object({ name: z.string().trim().min(2, "Enter your name").max(60) });
const pwSchema = z
  .object({ currentPassword: z.string().min(1, "Enter your current password"), newPassword: passwordRule, confirm: z.string() })
  .refine((v) => v.newPassword === v.confirm, { path: ["confirm"], message: "The passwords do not match" });

export default function AccountPage() {
  const user = useAuthStore((s) => s.user)!;
  const updateMe = useUpdateMe();
  const changePw = useChangePassword();
  const del = useDeleteAccount();
  const demo = useDemoAccounts().data;
  const isDemo = Boolean(demo?.enabled && demo.accounts.some((a) => a.email === user.email));
  const [hue, setHue] = useState(user.avatarHue);
  const [deleting, setDeleting] = useState(false);
  const [delPw, setDelPw] = useState("");
  const nameForm = useForm({ resolver: zodResolver(nameSchema), values: { name: user.name } });
  const pwForm = useForm({ resolver: zodResolver(pwSchema), defaultValues: { currentPassword: "", newPassword: "", confirm: "" } });

  useDocumentTitle("My account");
  useEffect(() => setHue(user.avatarHue), [user.avatarHue]);

  return (
    <>
      <div data-tour="page-header">
        <PageHeader title="My account" description="How you appear to your team, your password, and your data." />
      </div>
      {isDemo && (
        <p className="mb-6 rounded-xl border border-primary/30 bg-primary/5 px-4 py-3 text-sm">
          This is a shared demo account: its name and password stay fixed so every visitor can sign in. Create your own free account to try everything here.
        </p>
      )}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card data-tour="profile">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <UserRound className="size-4 text-primary" /> Profile
            </CardTitle>
            <CardDescription className="flex flex-wrap items-center gap-2">
              {user.email} {user.role === "ADMIN" && <Badge tone="brand">Admin</Badge>}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <form className="space-y-4" onSubmit={nameForm.handleSubmit((v) => updateMe.mutate({ name: v.name }))}>
              <Field label="Name" error={nameForm.formState.errors.name?.message} hint="Shown on cards, comments and @mentions.">
                <Input autoComplete="name" disabled={isDemo} {...nameForm.register("name")} />
              </Field>
              <div className="flex items-center justify-between gap-3">
                <span className="text-xs text-muted-foreground">{user.lastLoginAt ? `Last sign-in ${formatDateTime(user.lastLoginAt)}` : ""}</span>
                <Button type="submit" loading={updateMe.isPending && updateMe.variables?.name !== undefined} disabled={!nameForm.formState.isDirty || isDemo}>
                  Save
                </Button>
              </div>
            </form>
            <div className="space-y-2" data-tour="avatar-colour">
              <span className="text-sm font-medium">Avatar colour</span>
              <div className="flex flex-wrap items-center gap-2">
                <Avatar person={{ name: user.name, avatarHue: hue }} size="lg" />
                <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Avatar colour">
                  {HUES.map((h) => (
                    <button
                      key={h}
                      type="button"
                      role="radio"
                      aria-checked={hue === h}
                      aria-label={`Colour ${h}`}
                      onClick={() => {
                        setHue(h);
                        updateMe.mutate({ avatarHue: h });
                      }}
                      className={cn("size-7 rounded-full ring-offset-2 ring-offset-card transition-transform hover:scale-110", hue === h && "ring-2 ring-foreground")}
                      style={{ background: `oklch(0.62 0.17 ${h})` }}
                    />
                  ))}
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card data-tour="password">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <KeyRound className="size-4 text-primary" /> Password
            </CardTitle>
            <CardDescription>At least 10 characters, with upper case, lower case and a digit.</CardDescription>
          </CardHeader>
          <CardContent>
            <form
              className="space-y-4"
              onSubmit={pwForm.handleSubmit((v) =>
                changePw.mutate(v, {
                  onSuccess: () => pwForm.reset(),
                  onError: (e) => pwForm.setError("currentPassword", { message: errorMessage(e) }),
                }),
              )}
            >
              <Field label="Current password" error={pwForm.formState.errors.currentPassword?.message}>
                <PasswordInput autoComplete="current-password" disabled={isDemo} {...pwForm.register("currentPassword")} />
              </Field>
              <Field label="New password" error={pwForm.formState.errors.newPassword?.message}>
                <PasswordInput autoComplete="new-password" disabled={isDemo} {...pwForm.register("newPassword")} />
              </Field>
              <Field label="Repeat new password" error={pwForm.formState.errors.confirm?.message}>
                <PasswordInput autoComplete="new-password" disabled={isDemo} {...pwForm.register("confirm")} />
              </Field>
              <div className="flex justify-end">
                <Button type="submit" loading={changePw.isPending} disabled={isDemo}>
                  Change password
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
        <Card className="border-danger/30 lg:col-span-2" data-tour="delete-account">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-danger">
              <Trash2 className="size-4" /> Delete my account
            </CardTitle>
            <CardDescription>
              Your sign-in, comments, history and notifications are removed. Boards you own pass to their longest-standing editor, or are deleted when they have none. Cards you
              created stay on their boards, shown as created by “Deleted user”.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button variant="outline" className="border-danger/40 text-danger hover:bg-danger/10" disabled={isDemo} onClick={() => setDeleting(true)}>
              Delete my account
            </Button>
          </CardContent>
        </Card>
      </div>
      <ConfirmDialog
        open={deleting}
        onOpenChange={(o) => {
          setDeleting(o);
          setDelPw("");
          del.reset();
        }}
        danger
        title="Delete your account?"
        description="This cannot be undone. Enter your password to confirm."
        confirmLabel="Delete for good"
        loading={del.isPending}
        onConfirm={() => delPw && del.mutate(delPw)}
      >
        <div className="space-y-2">
          <PasswordInput value={delPw} onChange={(e) => setDelPw(e.target.value)} aria-label="Password" autoComplete="current-password" autoFocus />
          {del.error && <p className="text-sm text-danger">{errorMessage(del.error)}</p>}
        </div>
      </ConfirmDialog>
    </>
  );
}
