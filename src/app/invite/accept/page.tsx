"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, ShieldCheck } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

interface InvitationDetails {
  email: string;
  organization_id: string;
  expires_at: string;
  account_exists: boolean;
}

interface InvitationValidationResponse {
  invitation?: InvitationDetails;
  error?: string;
}

function isAuthSessionMissing(error: unknown): boolean {
  return (
    error instanceof Error &&
    (error.name === "AuthSessionMissingError" ||
      error.message.toLowerCase().includes("auth session missing"))
  );
}

export default function AcceptInvitationPage() {
  const router = useRouter();

  const [message, setMessage] = useState("Verifying your invitation...");
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let active = true;

    async function validateInvitation() {
      try {
        const token = new URLSearchParams(window.location.search).get("token");

        if (!token || !/^[a-f0-9]{64}$/i.test(token)) {
          throw new Error("This invitation link is invalid.");
        }

        const invitationPath = `/invite/accept?token=${encodeURIComponent(token)}`;

        // Validate the invitation independently of the Auth session.
        const response = await fetch("/api/invitations/validate", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ token }),
        });

        let result: InvitationValidationResponse;

        try {
          result = await response.json();
        } catch {
          throw new Error("Unable to verify this invitation. Please try again.");
        }

        if (!active) return;

        if (!response.ok || !result.invitation) {
          throw new Error(
            result.error || "This invitation is invalid, expired, or no longer active.",
          );
        }

        const invitation = result.invitation;

        if (
          typeof invitation.email !== "string" ||
          !invitation.email.trim() ||
          typeof invitation.account_exists !== "boolean"
        ) {
          throw new Error("The invitation response was invalid.");
        }

        const supabase = createClient();

        // CASE 1: New account.
        // Do not require an existing session.
        if (!invitation.account_exists) {
          router.replace(`/invite/set-password?token=${encodeURIComponent(token)}`);
          return;
        }

        // CASE 2: Existing account.
        // Check whether the recipient is already signed in.
        const {
          data: { session },
          error: sessionError,
        } = await supabase.auth.getSession();

        if (!active) return;

        if (sessionError) {
          if (isAuthSessionMissing(sessionError)) {
            router.replace(`/login?next=${encodeURIComponent(invitationPath)}`);
            return;
          }

          throw sessionError;
        }

        if (!session?.user) {
          router.replace(`/login?next=${encodeURIComponent(invitationPath)}`);
          return;
        }

        // Verify the authenticated user with Supabase.
        const {
          data: { user },
          error: userError,
        } = await supabase.auth.getUser();

        if (!active) return;

        if (userError) {
          if (isAuthSessionMissing(userError)) {
            router.replace(`/login?next=${encodeURIComponent(invitationPath)}`);
            return;
          }

          throw userError;
        }

        if (!user) {
          router.replace(`/login?next=${encodeURIComponent(invitationPath)}`);
          return;
        }

        // The signed-in email must match the invited email.
        const authenticatedEmail = user.email?.trim().toLowerCase();

        const invitedEmail = invitation.email.trim().toLowerCase();

        if (!authenticatedEmail || authenticatedEmail !== invitedEmail) {
          const { error: signOutError } = await supabase.auth.signOut();

          if (!active) return;

          if (signOutError) throw signOutError;

          router.replace(`/login?next=${encodeURIComponent(invitationPath)}`);
          return;
        }

        // CASE 3: Correct existing account.
        setMessage("Invitation verified. Adding you to the organization...");

        // Hash the invitation token before calling the database RPC.
        const tokenHashBuffer = await crypto.subtle.digest(
          "SHA-256",
          new TextEncoder().encode(token),
        );

        const tokenHash = Array.from(new Uint8Array(tokenHashBuffer))
          .map((byte) => byte.toString(16).padStart(2, "0"))
          .join("");

        const { data, error } = await supabase.rpc("accept_org_invitation", {
          _token_hash: tokenHash,
        });

        if (error) throw error;

        const accepted = data as {
          organization_id?: string;
        } | null;

        if (!accepted || typeof accepted.organization_id !== "string") {
          throw new Error("The invitation acceptance response was invalid.");
        }

        if (!active) return;

        window.dispatchEvent(new Event("tenantguard:organizations-changed"));

        setMessage("Invitation accepted. Opening your workspace...");

        setIsLoading(false);

        router.replace("/");
      } catch (error) {
        if (!active) return;

        const errorMessage =
          error instanceof Error
            ? error.message
            : "Unable to verify this invitation. Please try again.";

        setMessage(errorMessage);
        setIsLoading(false);
      }
    }

    void validateInvitation();

    return () => {
      active = false;
    };
  }, [router]);

  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-5">
      <div className="w-full max-w-md rounded-xl border bg-card p-8 text-center shadow-sm">
        <div className="mx-auto mb-5 flex size-12 items-center justify-center rounded-xl bg-primary/10 text-primary">
          <ShieldCheck className="size-6" />
        </div>

        <h1 className="text-xl font-semibold">Invitation</h1>

        <p className="mt-3 text-sm text-muted-foreground" role={isLoading ? "status" : "alert"}>
          {message}
        </p>

        {isLoading ? (
          <Loader2 className="mx-auto mt-6 size-5 animate-spin text-primary" />
        ) : (
          <button
            type="button"
            className="mt-6 text-sm font-medium text-primary underline"
            onClick={() => router.replace("/login")}
          >
            Go to sign in
          </button>
        )}
      </div>
    </main>
  );
}
