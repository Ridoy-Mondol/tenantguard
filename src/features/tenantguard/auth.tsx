"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import {
  Eye,
  EyeOff,
  ArrowLeft,
  ShieldCheck,
  Users,
  ContactRound,
  LockKeyhole,
  ArrowUpRight,
  Mail,
  CheckCircle2,
  Loader2,
  Building2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Field, LoadingButton, Panel, SampleNotice, usePendingAction } from "./shared";
import { pendingIntegrations } from "@/services/tenantguard";
import { useDemo } from "./demo-store";
import { Brand } from "./app-shell";
export type AuthMode = "login" | "signup" | "forgot" | "reset";
export function PasswordInput({
  id,
  value,
  onChange,
  placeholder = "Enter your password",
  minLength = 8,
  autoComplete = "current-password",
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  minLength?: number;
  autoComplete?: string;
}) {
  const [show, setShow] = useState(false);
  return (
    <div className="password-input">
      <Input
        id={id}
        type={show ? "text" : "password"}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        required
        minLength={minLength}
        maxLength={128}
        autoComplete={autoComplete}
        placeholder={placeholder}
        className="h-10"
      />
      <Button
        variant="ghost"
        size="icon"
        type="button"
        aria-label={show ? "Hide password" : "Show password"}
        title={show ? "Hide password" : "Show password"}
        onClick={() => setShow(!show)}
      >
        {show ? <EyeOff /> : <Eye />}
      </Button>
    </div>
  );
}
export function AuthPage({ mode }: { mode: AuthMode }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [validation, setValidation] = useState("");
  const [recovery, setRecovery] = useState(false);
  const pending = usePendingAction();
  useEffect(() => {
    if (mode === "reset") {
      const hash = new URLSearchParams(window.location.hash.slice(1));
      setRecovery(hash.get("type") === "recovery");
    }
  }, [mode]);
  const content = {
    login: {
      title: "Welcome back",
      description: "Sign in to your organization’s workspace.",
      submit: "Sign in",
    },
    signup: {
      title: "Create your account",
      description: "A new chapter for your customer relationships.",
      submit: "Create account",
    },
    forgot: {
      title: "Forgot your password?",
      description:
        "Enter your email and we’ll send a password reset link when email recovery is connected.",
      submit: "Send reset link",
    },
    reset: {
      title: "Set a new password",
      description: "Make it strong. Make it yours.",
      submit: "Reset password",
    },
  }[mode];
  function submit(e: FormEvent) {
    e.preventDefault();
    setValidation("");
    if ((mode === "signup" || mode === "reset") && password !== confirm) {
      setValidation("Your passwords do not match. Please try again.");
      return;
    }
    void pending.run(() =>
      mode === "login"
        ? pendingIntegrations.signIn(email, password)
        : mode === "signup"
          ? pendingIntegrations.signUp(email, password)
          : mode === "forgot"
            ? pendingIntegrations.resetPassword(email)
            : pendingIntegrations.updatePassword(password),
    );
  }
  return (
    <div className="auth-shell">
      <aside className="auth-story">
        <Brand />
        <div className="auth-story-content">
          <span className="mb-5 inline-flex items-center gap-2 text-xs text-sidebar-muted">
            <span className="size-1.5 rounded-full bg-success" />
            Organization-first CRM
          </span>
          <h2>
            Great relationships.
            <br />
            Strong boundaries.
          </h2>
          <p>One place for your leads, your people, and the conversations that matter.</p>
          <div className="auth-art">
            <div className="auth-art-item">
              <ContactRound />
              <span>Your relationships</span>
            </div>
            <div className="auth-art-item">
              <Users />
              <span>Your people</span>
            </div>
            <div className="auth-art-item">
              <LockKeyhole />
              <span>Your workspace</span>
            </div>
          </div>
          <div className="flex items-center gap-3 text-xs text-sidebar-muted">
            <ShieldCheck className="size-4 text-success" />
            Built around your organization.
          </div>
        </div>
        <p className="pb-6 text-[11px] text-sidebar-muted">© 2026 TenantGuard</p>
      </aside>
      <main className="auth-form-area">
        <div className="auth-form">
          <Link href="/" className="mb-10 flex items-center gap-2 text-xs text-muted-foreground">
            <ArrowLeft className="size-3.5" />
            Back to sample workspace
          </Link>
          <div className="mb-5 text-primary">
            <ShieldCheck className="size-8" />
          </div>
          <h1>{content.title}</h1>
          <p>{content.description}</p>
          {(mode === "login" || mode === "signup") && (
            <>
              <Button
                variant="outline"
                className="mt-7 h-10 w-full"
                disabled={pending.loading}
                onClick={() => void pending.run(() => pendingIntegrations.googleSignIn())}
              >
                <span className="text-base font-bold text-primary">G</span>Continue with Google
              </Button>
              <div className="auth-divider">or continue with email</div>
            </>
          )}
          <form onSubmit={submit} className={mode === "login" || mode === "signup" ? "!mt-0" : ""}>
            {mode !== "reset" && (
              <Field label="Email address" htmlFor="auth-email">
                <Input
                  id="auth-email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  type="email"
                  autoComplete="email"
                  required
                  placeholder="you@company.com"
                  className="h-10"
                />
              </Field>
            )}
            {mode !== "forgot" && (
              <Field
                label={mode === "reset" ? "New password" : "Password"}
                htmlFor="auth-password"
                {...(mode === "signup" || mode === "reset"
                  ? { hint: "At least 8 characters." }
                  : {})}
              >
                <PasswordInput
                  id="auth-password"
                  value={password}
                  onChange={setPassword}
                  autoComplete={mode === "login" ? "current-password" : "new-password"}
                />
              </Field>
            )}
            {(mode === "signup" || mode === "reset") && (
              <Field label="Confirm password" htmlFor="auth-confirm">
                <PasswordInput
                  id="auth-confirm"
                  value={confirm}
                  onChange={setConfirm}
                  autoComplete="new-password"
                  placeholder="Re-enter your password"
                />
              </Field>
            )}
            {mode === "login" && (
              <Link href="/forgot-password" className="self-end text-xs font-medium text-primary">
                Forgot password?
              </Link>
            )}
            {mode === "reset" && !recovery && (
              <div className="sample-notice">
                <Mail className="size-4 shrink-0" />
                <span>
                  No recovery link is active. Request a valid password reset link before changing
                  your password.
                </span>
              </div>
            )}
            {(pending.error || validation) && (
              <p className="form-error" role="alert">
                {validation || pending.error}
              </p>
            )}
            <LoadingButton loading={pending.loading}>{content.submit}</LoadingButton>
          </form>
          <div className="mt-6 text-center text-xs text-muted-foreground">
            {mode === "login" ? (
              <>
                New to TenantGuard?{" "}
                <Link href="/signup" className="font-medium text-primary">
                  Create an account
                </Link>
              </>
            ) : mode === "signup" ? (
              <>
                Already have an account?{" "}
                <Link href="/login" className="font-medium text-primary">
                  Sign in
                </Link>
              </>
            ) : (
              <Link href="/login" className="flex items-center justify-center gap-2 text-primary">
                <ArrowLeft className="size-3.5" />
                Back to sign in
              </Link>
            )}
          </div>
          <div className="mt-8">
            <SampleNotice>
              Authentication is not connected. No sign-in, signup, Google OAuth, or recovery email
              will be completed in this preview.
            </SampleNotice>
          </div>
        </div>
      </main>
    </div>
  );
}
export function OnboardingPage() {
  const demo = useDemo();
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [description, setDescription] = useState("");
  const [saving, setSaving] = useState(false);
  const [created, setCreated] = useState(false);
  const [error, setError] = useState("");
  async function submit(e: FormEvent) {
    e.preventDefault();
    setError("");
    if (demo.organizations.some((org) => org.slug === slug)) {
      setError("This URL identifier is already used by a sample organization.");
      return;
    }
    setSaving(true);
    await new Promise((resolve) => setTimeout(resolve, 400));
    demo.createOrganization({ name: name.trim(), slug, description: description.trim() });
    setSaving(false);
    setCreated(true);
  }
  return (
    <div className="min-h-screen bg-background">
      <header className="flex flex-wrap items-center justify-between border-b bg-card px-4 pb-4 sm:px-6 sm:pb-0">
        <div className="text-foreground">
          <Brand />
        </div>
        <Link href="/" className="flex items-center gap-2 text-xs text-muted-foreground">
          Sample workspace <ArrowUpRight className="size-3.5" />
        </Link>
      </header>
      <main className="onboarding-wrap">
        {created ? (
          <Panel>
            <div className="p-9 text-center">
              <span className="mx-auto mb-5 flex size-16 items-center justify-center rounded-full bg-success-soft text-success">
                <CheckCircle2 className="size-8" />
              </span>
              <h1 className="text-2xl font-semibold">Your sample workspace is ready</h1>
              <p className="mt-3 text-sm text-muted-foreground">
                Welcome to {demo.organization.name}. You’re its sample Admin.
              </p>
              <div className="my-6 text-left">
                <SampleNotice>
                  This organization and its admin membership exist only in this preview session. No
                  organization was created in a database.
                </SampleNotice>
              </div>
              <Button asChild className="w-full">
                <Link href="/">
                  Continue to dashboard <ArrowUpRight />
                </Link>
              </Button>
            </div>
          </Panel>
        ) : (
          <>
            <div className="mb-7 text-center">
              <span className="mx-auto mb-4 flex size-12 items-center justify-center rounded-lg bg-info-soft text-primary">
                <Building2 className="size-6" />
              </span>
              <h1 className="text-2xl font-semibold">A home for your organization</h1>
              <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-muted-foreground">
                Create a workspace for your team’s leads and private notes. Each organization has
                its own members and relationships.
              </p>
            </div>
            <Panel
              title="Create an organization"
              description="You’ll be the administrator of your new workspace."
            >
              <form onSubmit={submit} className="space-y-5 p-6">
                <Field label="Organization name" htmlFor="org-name">
                  <Input
                    id="org-name"
                    required
                    maxLength={100}
                    placeholder="e.g. Acme Inc."
                    value={name}
                    onChange={(e) => {
                      setName(e.target.value);
                      setSlug(
                        e.target.value
                          .toLowerCase()
                          .replace(/[^a-z0-9]+/g, "-")
                          .replace(/^-|-$/g, ""),
                      );
                    }}
                  />
                </Field>
                <Field
                  label="Organization URL identifier"
                  htmlFor="org-slug"
                  hint="Lowercase letters, numbers, and hyphens only."
                >
                  <div className="flex items-center rounded-md border bg-card">
                    <span className="border-r bg-muted px-3 py-2 text-xs text-muted-foreground">
                      workspace /
                    </span>
                    <Input
                      id="org-slug"
                      className="border-0 shadow-none"
                      required
                      pattern="[a-z0-9]+(-[a-z0-9]+)*"
                      maxLength={50}
                      placeholder="acme"
                      value={slug}
                      onChange={(e) => setSlug(e.target.value)}
                    />
                  </div>
                </Field>
                <Field label="Description (optional)" htmlFor="org-description">
                  <Textarea
                    id="org-description"
                    placeholder="A little about your organization..."
                    rows={3}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    maxLength={500}
                  />
                </Field>
                {error && (
                  <p role="alert" className="form-error">
                    {error}
                  </p>
                )}
                <SampleNotice>
                  Organization creation is a sample-only interaction. No real account or membership
                  is required.
                </SampleNotice>
                <div className="flex justify-end">
                  <LoadingButton loading={saving}>Create sample organization</LoadingButton>
                </div>
              </form>
            </Panel>
            <p className="mt-5 text-center text-[11px] text-muted-foreground">
              <LockKeyhole className="mr-1 inline size-3" />
              Your leads and notes belong to your organization.
            </p>
          </>
        )}
      </main>
    </div>
  );
}
