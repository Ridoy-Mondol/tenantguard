"use client";

import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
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
// import { pendingIntegrations } from "@/services/tenantguard";
import { Brand } from "./app-shell";
export type AuthMode = "login" | "signup" | "forgot" | "reset" | "invite-password";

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
  const router = useRouter();
  const [supabase] = useState(() => createClient());

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [validation, setValidation] = useState("");
  const [notice, setNotice] = useState("");
  const [recovery, setRecovery] = useState(false);
  const [invitationToken, setInvitationToken] = useState("");
  const [invitationEmail, setInvitationEmail] = useState("");
  const [invitationLoading, setInvitationLoading] = useState(false);

  const pending = usePendingAction();

  // Verify that a valid recovery session exists before allowing a password change.
  useEffect(() => {
    if (mode !== "reset") return;

    let active = true;

    async function checkRecoverySession() {
      const { data, error } = await supabase.auth.getSession();

      if (!active) return;

      if (error || !data.session) {
        setRecovery(false);
        setValidation(
          "Your password recovery session is invalid or has expired. Request a new reset link.",
        );
        return;
      }

      setRecovery(true);
    }

    void checkRecoverySession();

    return () => {
      active = false;
    };
  }, [mode, supabase]);

  useEffect(() => {
    if (mode !== "invite-password") return;

    let active = true;

    async function validateInvitation() {
      setInvitationLoading(true);
      setValidation("");

      try {
        const token = new URLSearchParams(window.location.search).get("token");

        if (!token || !/^[a-f0-9]{64}$/i.test(token)) {
          throw new Error("This invitation link is invalid.");
        }

        const response = await fetch("/api/invitations/validate", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ token }),
        });

        const result = await response.json();

        if (!response.ok || !result.invitation) {
          throw new Error(result.error || "This invitation is invalid or expired.");
        }

        if (result.invitation.account_exists) {
          throw new Error("An account already exists for this email. Please sign in instead.");
        }

        if (!active) return;

        setInvitationToken(token);
        setInvitationEmail(result.invitation.email);
      } catch (error) {
        if (!active) return;

        setValidation(
          error instanceof Error ? error.message : "Unable to validate your invitation.",
        );
      } finally {
        if (active) setInvitationLoading(false);
      }
    }

    void validateInvitation();

    return () => {
      active = false;
    };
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
      description: "Enter your email and we’ll send you a password reset link.",
      submit: "Send reset link",
    },
    reset: {
      title: "Set a new password",
      description: "Make it strong. Make it yours.",
      submit: "Reset password",
    },
    "invite-password": {
      title: "Set your password",
      description: "Create a password to access your TenantGuard workspace.",
      submit: "Set password",
    },
  }[mode];

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setValidation("");
    setNotice("");

    if (
      (mode === "signup" || mode === "reset" || mode === "invite-password") &&
      password !== confirm
    ) {
      setValidation("Your passwords do not match. Please try again.");
      return;
    }

    if (mode === "reset" && !recovery) {
      setValidation("Your recovery session is invalid. Request a new password reset link.");
      return;
    }

    await pending.run(async () => {
      if (mode === "signup") {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            emailRedirectTo: `${window.location.origin}/auth/callback?next=/onboarding`,
          },
        });

        if (error) throw error;

        if (data.session) {
          router.replace("/onboarding");
          router.refresh();
          return;
        }

        setNotice(
          "Your account has been created. Check your email for a confirmation link before signing in.",
        );
        return;
      }

      if (mode === "login") {
        const { error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });

        if (error) throw error;

        const currentSearchParams = new URLSearchParams(window.location.search);
        const requestedNext = currentSearchParams.get("next");

        const destination =
          requestedNext &&
          (requestedNext === "/onboarding" || requestedNext.startsWith("/invite/accept?token="))
            ? requestedNext
            : "/onboarding";

        router.replace(destination);
        router.refresh();
        return;
      }

      if (mode === "forgot") {
        const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
          redirectTo: `${window.location.origin}/auth/callback?next=/reset-password`,
        });

        if (error) throw error;

        setNotice(
          "If an account exists for this email, a password reset link has been sent. Please check your inbox.",
        );
        return;
      }

      if (mode === "reset") {
        const { error } = await supabase.auth.updateUser({ password });

        if (error) throw error;

        await supabase.auth.signOut();

        router.replace("/login");
        router.refresh();
      }

      if (mode === "invite-password") {
        if (!invitationToken || !invitationEmail) {
          throw new Error(
            "Your invitation has not been verified. Please open the invitation email again.",
          );
        }

        const response = await fetch("/api/invitations/create-account", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            token: invitationToken,
            password,
          }),
        });

        const result = await response.json();

        if (!response.ok) {
          throw new Error(result.error || "Unable to create your account.");
        }

        const { error: signInError } = await supabase.auth.signInWithPassword({
          email: invitationEmail,
          password,
        });

        if (signInError) {
          throw new Error(
            "Your account was created, but automatic sign-in failed. Please sign in using your new password.",
          );
        }

        router.replace(`/invite/accept?token=${encodeURIComponent(invitationToken)}`);

        router.refresh();
        return;
      }
    });
  }

  async function googleSignIn() {
    setValidation("");
    setNotice("");

    await pending.run(async () => {
      const currentSearchParams = new URLSearchParams(window.location.search);
      const requestedNext = currentSearchParams.get("next");

      const destination =
        requestedNext &&
        (requestedNext === "/onboarding" || requestedNext.startsWith("/invite/accept?token="))
          ? requestedNext
          : "/onboarding";

      const callbackUrl = new URL("/auth/callback", window.location.origin);
      callbackUrl.searchParams.set("next", destination);

      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: callbackUrl.toString(),
        },
      });

      if (error) throw error;
    });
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
                onClick={() => void googleSignIn()}
                type="button"
              >
                <span className="text-base font-bold text-primary">G</span>
                Continue with Google
              </Button>
              <div className="auth-divider">or continue with email</div>
            </>
          )}

          <form onSubmit={submit} className={mode === "login" || mode === "signup" ? "!mt-0" : ""}>
            {mode === "invite-password" && (
              <Field label="Invited email address" htmlFor="invite-account-email">
                <Input
                  id="invite-account-email"
                  type="email"
                  value={invitationEmail}
                  readOnly
                  className="h-10"
                />
              </Field>
            )}
            {mode !== "reset" && mode !== "invite-password" && (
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
                {...(mode === "signup" || mode === "reset" || mode === "invite-password"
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

            {(mode === "signup" || mode === "reset" || mode === "invite-password") && (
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
                  No valid recovery session is active. Request a new password reset link before
                  changing your password.
                </span>
              </div>
            )}

            {(pending.error || validation) && (
              <p className="form-error" role="alert">
                {validation || pending.error}
              </p>
            )}

            {notice && (
              <p className="text-sm text-success" role="status">
                {notice}
              </p>
            )}

            <LoadingButton
              loading={pending.loading || (mode === "invite-password" && invitationLoading)}
              disabled={
                mode === "invite-password" &&
                (!invitationToken || !invitationEmail || invitationLoading)
              }
            >
              {content.submit}
            </LoadingButton>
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
              Authentication is connected to your Supabase project. Email confirmation and recovery
              depend on your Supabase Auth configuration.
            </SampleNotice>
          </div>
        </div>
      </main>
    </div>
  );
}

export function OnboardingPage() {
  const router = useRouter();

  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [description, setDescription] = useState("");
  const [createdOrganizationName, setCreatedOrganizationName] = useState("");

  const [saving, setSaving] = useState(false);
  const [created, setCreated] = useState(false);
  const [error, setError] = useState("");

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");

    const organizationName = name.trim();
    const organizationSlug = slug.trim().toLowerCase();
    const organizationDescription = description.trim();

    if (!organizationName || !organizationSlug) {
      setError("Please provide an organization name and URL identifier.");
      return;
    }

    setSaving(true);

    try {
      const supabase = createClient();

      // 1. Verify the authenticated user.
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError || !user) {
        router.replace("/login");
        return;
      }

      // 2. Create the organization.
      const { error: insertError } = await supabase.from("organizations").insert({
        name: organizationName,
        slug: organizationSlug,
        description: organizationDescription || null,
        created_by: user.id,
      });

      if (insertError) {
        if (insertError.code === "23505") {
          throw new Error("This organization URL is already taken.");
        }

        if (insertError.code === "42501") {
          throw new Error(
            "You don't have permission to create this organization. Please sign in again.",
          );
        }

        throw new Error("Unable to create your organization. Please try again.");
      }

      // 3. Save the successful result in the UI.
      setCreatedOrganizationName(organizationName);
      setCreated(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="flex flex-wrap items-center justify-between border-b bg-card px-4 pb-4 sm:px-6 sm:pb-0">
        <div className="text-foreground">
          <Brand />
        </div>
        <Link href="/" className="flex items-center gap-2 text-xs text-muted-foreground">
          workspace <ArrowUpRight className="size-3.5" />
        </Link>
      </header>
      <main className="onboarding-wrap">
        {created ? (
          <Panel>
            <div className="p-9 text-center">
              <span className="mx-auto mb-5 flex size-16 items-center justify-center rounded-full bg-success-soft text-success">
                <CheckCircle2 className="size-8" />
              </span>
              <h1 className="text-2xl font-semibold">Your workspace is ready</h1>
              <p className="mt-3 text-sm text-muted-foreground">
                Welcome to {createdOrganizationName}. You’re its administrator.
              </p>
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
                <div className="flex justify-end">
                  <LoadingButton loading={saving}>Create organization</LoadingButton>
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
