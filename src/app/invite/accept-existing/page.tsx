"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertTriangle,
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
  const last = parts[parts.length - 1];

  if (!first || !last) return "?";
  if (parts.length === 1) return first.slice(0, 2).toUpperCase();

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

export default function AcceptExistingInvitationPage() {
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

      setInvitation(data as unknown as InvitationDetails);
      setLoading(false);
    }

    loadInvitation();

    return () => {
      active = false;
    };
  }, [invitationId, router]);

  async function acceptInvitation() {
    if (!invitationId || !invitation) return;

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

      if (acceptError) {
        throw acceptError;
      }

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

  const unavailable = !invitation || invitation.status !== "pending" || invitation.is_expired;

  const formattedExpiry = invitation?.expires_at
    ? new Intl.DateTimeFormat(undefined, {
        dateStyle: "long",
        timeStyle: "short",
      }).format(new Date(invitation.expires_at))
    : "";

  const relativeExpiry = invitation?.expires_at ? getRelativeExpiry(invitation.expires_at) : "";

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-background px-4 py-10">
      {/* Soft brand glow behind the card */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-[28rem] bg-gradient-to-b from-primary/10 via-primary/[0.03] to-transparent"
      />

      <div className="relative w-full max-w-xl">
        {/* Brand */}
        <div className="mb-8 flex items-center justify-center gap-2.5">
          <div className="flex size-10 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-md shadow-primary/25">
            <ShieldCheck className="size-5" />
          </div>
          <span className="text-xl font-bold tracking-tight">TenantGuard</span>
        </div>

        <div
          className="overflow-hidden rounded-3xl border bg-card shadow-xl shadow-black/[0.06]"
          aria-busy={loading}
        >
          {loading ? (
            <LoadingState />
          ) : error && !invitation ? (
            <div className="p-6 sm:p-8">
              <div
                role="alert"
                className="rounded-2xl border border-destructive/30 bg-destructive/5 p-5"
              >
                <div className="flex items-start gap-3">
                  <XCircle className="mt-0.5 size-5 shrink-0 text-destructive" />
                  <div>
                    <p className="font-semibold text-destructive">Unable to load invitation</p>
                    <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{error}</p>
                  </div>
                </div>
              </div>
            </div>
          ) : invitation ? (
            <>
              {/* Pass header */}
              <div className="relative px-6 pb-9 pt-10 text-center sm:px-10">
                <div
                  aria-hidden
                  className="pointer-events-none absolute inset-0 bg-gradient-to-b from-primary/[0.07] to-transparent"
                />

                <div className="relative">
                  <div
                    className={`mx-auto flex size-24 items-center justify-center rounded-3xl text-3xl font-bold shadow-lg ${
                      unavailable
                        ? "bg-muted text-muted-foreground shadow-black/5"
                        : "bg-primary text-primary-foreground shadow-primary/30"
                    }`}
                  >
                    {getInitials(invitation.organization_name)}
                  </div>

                  <p className="mt-5 text-sm text-muted-foreground">
                    You&apos;ve been invited to join
                  </p>

                  <h1 className="mt-1.5 break-words text-3xl font-bold tracking-tight sm:text-4xl">
                    {invitation.organization_name}
                  </h1>

                  <div className="mt-4 inline-flex items-center gap-1.5 rounded-full border border-primary/20 bg-primary/10 px-3 py-1 text-sm font-medium capitalize text-primary">
                    <ShieldCheck className="size-3.5" />
                    {invitation.role}
                  </div>
                </div>
              </div>

              {/* Ticket-style perforation */}
              <div className="relative" aria-hidden>
                <div className="mx-6 border-t-2 border-dashed border-border sm:mx-8" />
                <div className="absolute -left-3 -top-3 size-6 rounded-full border bg-background" />
                <div className="absolute -right-3 -top-3 size-6 rounded-full border bg-background" />
              </div>

              {/* Details */}
              <div className="space-y-6 px-6 pb-7 pt-8 sm:px-10 sm:pb-10">
                {unavailable && (
                  <div
                    role="alert"
                    className="flex items-start gap-3 rounded-2xl border border-destructive/30 bg-destructive/5 p-4"
                  >
                    <AlertTriangle className="mt-0.5 size-5 shrink-0 text-destructive" />
                    <div className="text-sm">
                      <p className="font-semibold text-destructive">
                        {invitation.status !== "pending"
                          ? `Invitation ${invitation.status}`
                          : "Invitation expired"}
                      </p>
                      <p className="mt-0.5 leading-relaxed text-muted-foreground">
                        {invitation.status !== "pending"
                          ? `This invitation is ${invitation.status} and can no longer be accepted.`
                          : "Ask the organization administrator to send you a new invitation."}
                      </p>
                    </div>
                  </div>
                )}

                <dl className="divide-y rounded-2xl border bg-muted/20">
                  <DetailRow icon={<UserRound className="size-4" />} label="Invited by">
                    <div className="flex items-center gap-2.5">
                      <div className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">
                        {getInitials(invitation.inviter_name)}
                      </div>
                      <div className="min-w-0">
                        <p className="truncate font-medium">{invitation.inviter_name}</p>
                        {invitation.inviter_email && (
                          <p className="truncate text-xs text-muted-foreground">
                            {invitation.inviter_email}
                          </p>
                        )}
                      </div>
                    </div>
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
                      <p className="mt-0.5 flex items-center gap-1 text-xs text-muted-foreground">
                        <Clock className="size-3" />
                        {relativeExpiry}
                      </p>
                    )}
                  </DetailRow>
                </dl>

                <div className="flex items-start gap-3 rounded-2xl bg-muted/50 p-4">
                  <ShieldCheck className="mt-0.5 size-4 shrink-0 text-primary" />
                  <p className="text-sm leading-relaxed text-muted-foreground">
                    Make sure you&apos;re signed in with{" "}
                    <span className="break-all font-medium text-foreground">
                      {invitation.email}
                    </span>
                    . Only the account linked to this email can accept the invitation.
                  </p>
                </div>

                {error && (
                  <div
                    role="alert"
                    className="flex items-start gap-3 rounded-2xl border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive"
                  >
                    <XCircle className="mt-0.5 size-4 shrink-0" />
                    <span className="leading-relaxed">{error}</span>
                  </div>
                )}

                <div className="space-y-3">
                  <button
                    type="button"
                    onClick={acceptInvitation}
                    disabled={accepting || unavailable}
                    className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-primary px-4 py-4 text-sm font-semibold text-primary-foreground shadow-md shadow-primary/25 transition-all hover:bg-primary/90 hover:shadow-lg hover:shadow-primary/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50 disabled:shadow-none motion-reduce:transition-none"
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
                  </button>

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
            </>
          ) : null}
        </div>

        <p className="mt-6 text-center text-xs text-muted-foreground">
          Didn&apos;t expect this invitation? You can safely close this page.
        </p>
      </div>
    </main>
  );
}

function DetailRow({
  icon,
  label,
  children,
}: {
  icon: React.ReactNode;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex items-start gap-3.5 px-4 py-4 sm:px-5">
      <div className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-lg bg-background text-muted-foreground ring-1 ring-border">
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
    <div className="animate-pulse" role="status" aria-label="Loading invitation details">
      <div className="flex flex-col items-center px-6 pb-8 pt-9">
        <div className="size-20 rounded-2xl bg-muted" />
        <div className="mt-5 h-3.5 w-36 rounded bg-muted" />
        <div className="mt-3 h-8 w-56 rounded bg-muted" />
        <div className="mt-4 h-7 w-20 rounded-full bg-muted" />
      </div>
      <div className="mx-6 border-t-2 border-dashed border-border" />
      <div className="space-y-4 px-6 pb-8 pt-7">
        <div className="h-52 rounded-2xl bg-muted/60" />
        <div className="h-12 rounded-xl bg-muted" />
      </div>
    </div>
  );
}