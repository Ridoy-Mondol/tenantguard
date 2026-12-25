"use client";

import { Suspense, useEffect, useState, type ReactNode } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  Building2,
  CalendarClock,
  CheckCircle2,
  Clock,
  Loader2,
  Mail,
  ShieldCheck,
  UserRound,
  XCircle,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";

interface InvitationDetails {
  id: string;
  organization_id: string;
  organization_name: string;
  inviter_name: string;
  inviter_email: string | null;
  email: string;
  role: string;
  status: string;
  expires_at: string;
  is_expired: boolean;
}

function getInitials(value: string) {
  const parts = value.trim().split(/\s+/).filter(Boolean);

  const first = parts[0];

  if (!first) return "?";
  if (parts.length === 1) return first.slice(0, 2).toUpperCase();

  const last = parts[parts.length - 1];

  if (!last) return first.slice(0, 2).toUpperCase();

  return `${first.charAt(0)}${last.charAt(0)}`.toUpperCase();
}

function getRelativeExpiry(expiresAt: string) {
  const diffMs = new Date(expiresAt).getTime() - Date.now();

  if (Number.isNaN(diffMs) || diffMs <= 0) return "Expired";

  const hours = Math.floor(diffMs / (1000 * 60 * 60));

  if (hours < 1) return "Expires in less than an hour";
  if (hours < 24) return `Expires in ${hours} ${hours === 1 ? "hour" : "hours"}`;

  const days = Math.floor(hours / 24);
  return `Expires in ${days} ${days === 1 ? "day" : "days"}`;
}

function AcceptExistingInvitationContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const invitationId = searchParams.get("invitation_id");

  const [invitation, setInvitation] = useState<InvitationDetails | null>(null);
  const [loading, setLoading] = useState(true);
  const [accepting, setAccepting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    async function loadInvitation() {
      if (!invitationId) {
        setError("This invitation link is missing its invitation ID.");
        setLoading(false);
        return;
      }

      const supabase = createClient();

      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (!active) return;

      if (userError || !user) {
        const next = `/invite/accept-existing?invitation_id=${encodeURIComponent(invitationId)}`;
        router.replace(`/login?next=${encodeURIComponent(next)}`);
        return;
      }

      const { data, error: invitationError } = await supabase.rpc("get_org_invitation_details", {
        _invitation_id: invitationId,
      });

      if (!active) return;

      if (invitationError) {
        setError(invitationError.message);
        setLoading(false);
        return;
      }

      if (!data) {
        setError("This invitation could not be found.");
        setLoading(false);
        return;
      }

      setInvitation(data as unknown as InvitationDetails);
      setLoading(false);
    }

    void loadInvitation();

    return () => {
      active = false;
    };
  }, [invitationId, router]);

  const unavailable = !invitation || invitation.status !== "pending" || invitation.is_expired;

  async function acceptInvitation() {
    if (!invitationId || !invitation || unavailable) return;

    setAccepting(true);
    setError("");

    const supabase = createClient();

    try {
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError || !user) {
        throw new Error("Please sign in before accepting this invitation.");
      }

      const { data, error: acceptError } = await supabase.rpc("accept_org_invitation_by_id", {
        _invitation_id: invitationId,
      });

      if (acceptError) throw acceptError;

      const result = data as {
        success?: boolean;
        organization_id?: string;
      };

      if (!result?.success || !result.organization_id) {
        throw new Error("The invitation could not be accepted.");
      }

      router.replace("/");
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Something went wrong while accepting the invitation.",
      );
    } finally {
      setAccepting(false);
    }
  }

  const formattedExpiry = invitation?.expires_at
    ? new Intl.DateTimeFormat(undefined, {
        dateStyle: "long",
        timeStyle: "short",
      }).format(new Date(invitation.expires_at))
    : "";

  const relativeExpiry = invitation?.expires_at ? getRelativeExpiry(invitation.expires_at) : "";

  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-4 py-10">
      <div className="w-full max-w-xl">
        {/* Brand */}
        <div className="mb-8 flex items-center justify-center gap-2.5">
          <div className="flex size-9 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <ShieldCheck className="size-5" />
          </div>
          <span className="text-xl font-bold tracking-tight">TenantGuard</span>
        </div>

        <div className="rounded-xl border bg-card p-6 shadow-sm sm:p-8">
          {/* Return to home */}
          <Button asChild variant="ghost" size="sm" className="mb-7 -ml-2">
            <Link href="/">
              <ArrowLeft className="size-4" />
              Return to home
            </Link>
          </Button>

          <div className="mb-6">
            <h1 className="text-2xl font-semibold tracking-tight">Organization invitation</h1>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              Review your invitation details and join your team&apos;s TenantGuard workspace.
            </p>
          </div>

          {loading ? (
            <LoadingState />
          ) : error && !invitation ? (
            <div
              role="alert"
              className="rounded-lg border border-destructive/30 bg-destructive/5 p-4"
            >
              <div className="flex items-start gap-3">
                <XCircle className="mt-0.5 size-5 shrink-0 text-destructive" />
                <div>
                  <p className="text-sm font-semibold text-destructive">
                    Unable to load invitation
                  </p>
                  <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{error}</p>
                </div>
              </div>
            </div>
          ) : invitation ? (
            <div className="space-y-6">
              {/* Organization */}
              <section className="rounded-lg border bg-muted/20 p-5">
                <div className="flex items-center gap-4">
                  <div
                    className={`flex size-14 shrink-0 items-center justify-center rounded-xl text-lg font-semibold ${
                      unavailable ? "bg-muted text-muted-foreground" : "bg-primary/10 text-primary"
                    }`}
                  >
                    {getInitials(invitation.organization_name)}
                  </div>

                  <div className="min-w-0">
                    <p className="text-sm text-muted-foreground">
                      You&apos;ve been invited to join
                    </p>
                    <h2 className="mt-1 break-words text-xl font-semibold tracking-tight">
                      {invitation.organization_name}
                    </h2>
                    <span className="mt-2 inline-flex items-center gap-1.5 rounded-md border border-primary/20 bg-primary/10 px-2 py-1 text-xs font-medium capitalize text-primary">
                      <ShieldCheck className="size-3.5" />
                      {invitation.role}
                    </span>
                  </div>
                </div>
              </section>

              {/* Invitation status */}
              {unavailable && (
                <div
                  role="alert"
                  className="flex items-start gap-3 rounded-lg border border-destructive/30 bg-destructive/5 p-4"
                >
                  <AlertTriangle className="mt-0.5 size-5 shrink-0 text-destructive" />
                  <div className="text-sm">
                    <p className="font-semibold text-destructive">
                      {invitation.status !== "pending"
                        ? `Invitation ${invitation.status}`
                        : "Invitation expired"}
                    </p>
                    <p className="mt-1 leading-relaxed text-muted-foreground">
                      {invitation.status !== "pending"
                        ? `This invitation is ${invitation.status} and can no longer be accepted.`
                        : "Ask the organization administrator to send you a new invitation."}
                    </p>
                  </div>
                </div>
              )}

              {/* Invitation details */}
              <section>
                <h3 className="mb-3 text-sm font-semibold">Invitation details</h3>

                <dl className="divide-y rounded-lg border">
                  <DetailRow icon={<UserRound className="size-4" />} label="Invited by">
                    <p className="font-medium">{invitation.inviter_name}</p>
                    {invitation.inviter_email && (
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        {invitation.inviter_email}
                      </p>
                    )}
                  </DetailRow>

                  <DetailRow icon={<Mail className="size-4" />} label="Sent to">
                    <p className="break-all font-medium">{invitation.email}</p>
                  </DetailRow>

                  <DetailRow icon={<Building2 className="size-4" />} label="Your role">
                    <p className="font-medium capitalize">{invitation.role}</p>
                  </DetailRow>

                  <DetailRow icon={<CalendarClock className="size-4" />} label="Valid until">
                    <p className="font-medium">{formattedExpiry}</p>
                    {!unavailable && (
                      <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
                        <Clock className="size-3" />
                        {relativeExpiry}
                      </p>
                    )}
                  </DetailRow>
                </dl>
              </section>

              {/* Account reminder */}
              <div className="flex items-start gap-3 rounded-lg bg-muted/50 p-4">
                <ShieldCheck className="mt-0.5 size-4 shrink-0 text-primary" />
                <p className="text-sm leading-relaxed text-muted-foreground">
                  Make sure you&apos;re signed in with{" "}
                  <span className="break-all font-medium text-foreground">{invitation.email}</span>.
                  Only the account linked to this email can accept the invitation.
                </p>
              </div>

              {error && (
                <div
                  role="alert"
                  className="flex items-start gap-3 rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive"
                >
                  <XCircle className="mt-0.5 size-4 shrink-0" />
                  <span className="leading-relaxed">{error}</span>
                </div>
              )}

              {/* Accept invitation */}
              <div className="space-y-3">
                <Button
                  type="button"
                  onClick={acceptInvitation}
                  disabled={accepting || unavailable}
                  className="h-11 w-full"
                >
                  {accepting ? (
                    <>
                      <Loader2 className="size-4 animate-spin" />
                      Accepting invitation...
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="size-4" />
                      Accept invitation
                    </>
                  )}
                </Button>

                {!unavailable && (
                  <p className="text-center text-xs text-muted-foreground">
                    By accepting, you&apos;ll become a member of{" "}
                    <span className="font-medium text-foreground">
                      {invitation.organization_name}
                    </span>
                    .
                  </p>
                )}
              </div>
            </div>
          ) : null}
        </div>

        <p className="mt-6 text-center text-xs text-muted-foreground">
          Didn&apos;t expect this invitation? You can safely close this page.
        </p>
      </div>
    </main>
  );
}

export default function AcceptExistingInvitationPage() {
  return (
    <Suspense fallback={<LoadingState />}>
      <AcceptExistingInvitationContent />
    </Suspense>
  );
}

function DetailRow({
  icon,
  label,
  children,
}: {
  icon: ReactNode;
  label: string;
  children: ReactNode;
}) {
  return (
    <div className="flex items-start gap-3 px-4 py-3.5">
      <div className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground">
        {icon}
      </div>

      <div className="min-w-0 flex-1">
        <dt className="mb-0.5 text-xs text-muted-foreground">{label}</dt>
        <dd className="text-sm">{children}</dd>
      </div>
    </div>
  );
}

function LoadingState() {
  return (
    <div
      className="flex flex-col items-center rounded-lg border bg-muted/20 px-6 py-12 text-center"
      role="status"
      aria-label="Loading invitation details"
    >
      <Loader2 className="size-7 animate-spin text-primary" />
      <p className="mt-4 text-sm font-medium">Loading invitation</p>
      <p className="mt-1 text-xs text-muted-foreground">
        Please wait while we retrieve the invitation details.
      </p>
    </div>
  );
}
