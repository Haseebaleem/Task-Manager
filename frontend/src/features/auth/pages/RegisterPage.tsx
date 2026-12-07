import { zodResolver } from "@hookform/resolvers/zod";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";
import { UserPlus } from "lucide-react";
import { useForm } from "react-hook-form";
import { Link } from "react-router";
import { z } from "zod";
import { Field } from "@/components/forms/Field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { ApiError } from "@/services/api-client";
import { passwordRule } from "@/utils/password";
import { useRegister } from "../hooks/useAuth";

const schema = z.object({
  name: z.string().trim().min(2, "Enter your name").max(60),
  email: z.string().trim().min(1, "Enter your email").email("Enter a valid email"),
  password: passwordRule,
});
type Values = z.infer<typeof schema>;

export default function RegisterPage() {
  const register = useRegister();
  const form = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { name: "", email: "", password: "" } });
  useDocumentTitle("Create an account");
  const serverError = register.error instanceof ApiError ? register.error.message : register.error ? "Could not create the account. Try again." : null;

  return (
    <div className="w-full max-w-sm space-y-6">
      <div className="space-y-1.5">
        <h1 className="text-2xl font-semibold tracking-tight">Create your account</h1>
        <p className="text-sm text-muted-foreground">Free. You get a starter board with a few cards to show you around.</p>
      </div>
      <form className="space-y-4" noValidate onSubmit={form.handleSubmit((v) => register.mutate({ ...v, email: v.email.toLowerCase() }))}>
        <Field label="Your name" error={form.formState.errors.name?.message}>
          <Input autoComplete="name" placeholder="Sam Taylor" {...form.register("name")} />
        </Field>
        <Field label="Work email" error={form.formState.errors.email?.message}>
          <Input type="email" autoComplete="email" placeholder="you@company.com" {...form.register("email")} />
        </Field>
        <Field label="Password" error={form.formState.errors.password?.message} hint="10+ characters with upper case, lower case and a digit.">
          <PasswordInput autoComplete="new-password" {...form.register("password")} />
        </Field>
        {serverError && (
          <p role="alert" className="rounded-lg bg-danger/10 px-3 py-2 text-sm text-danger">
            {serverError}
          </p>
        )}
        <Button type="submit" className="w-full" size="lg" loading={register.isPending}>
          {!register.isPending && <UserPlus />} Create account
        </Button>
        <p className="text-center text-xs text-muted-foreground">
          By signing up you accept the{" "}
          <Link to="/terms" className="underline">
            terms
          </Link>{" "}
          and{" "}
          <Link to="/privacy" className="underline">
            privacy policy
          </Link>
          .
        </p>
      </form>
      <p className="text-center text-sm text-muted-foreground">
        Already have an account?{" "}
        <Link to="/login" className="font-medium text-primary hover:underline">
          Sign in
        </Link>
      </p>
    </div>
  );
}
