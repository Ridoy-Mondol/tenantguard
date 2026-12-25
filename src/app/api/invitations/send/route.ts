import { NextResponse } from "next/server";
import { randomBytes, createHash } from "node:crypto";
import nodemailer from "nodemailer";

import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

type InvitationRole = "admin" | "member";

export async function POST(request: Request) {
  try {
    const supabase = await createClient();

    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError || !user) {
      return NextResponse.json({ error: "You must be signed in." }, { status: 401 });
    }

    const body = await request.json();

    const organizationId = String(body.organizationId ?? "");
    const email = String(body.email ?? "")
      .trim()
      .toLowerCase();
    const role = body.role as InvitationRole;

    if (!organizationId || !email) {
      return NextResponse.json({ error: "Organization and email are required." }, { status: 400 });
    }

    if (!["admin", "member"].includes(role)) {
      return NextResponse.json({ error: "Invalid invitation role." }, { status: 400 });
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json({ error: "Please enter a valid email address." }, { status: 400 });
    }

    // Generate the raw token on the server.
    const token = randomBytes(32).toString("hex");

    // Only the SHA-256 hash is stored in the database.
    const tokenHash = createHash("sha256").update(token).digest("hex");

    const { data: invitationId, error: invitationError } = await supabase.rpc(
      "create_org_invitation",
      {
        _organization_id: organizationId,
        _email: email,
        _role: role,
        _token_hash: tokenHash,
      },
    );

    if (invitationError || !invitationId) {
      return NextResponse.json(
        {
          error: invitationError?.message ?? "Could not create the invitation.",
        },
        { status: 400 },
      );
    }

    const appUrl = process.env["NEXT_PUBLIC_APP_URL"];

    if (!appUrl) {
      await supabase.rpc("revoke_org_invitation", {
        _invitation_id: invitationId,
      });

      throw new Error("Missing NEXT_PUBLIC_APP_URL");
    }

    const invitationUrl = new URL(
      `/invite/accept?token=${encodeURIComponent(token)}`,
      appUrl,
    ).toString();

    const smtpHost = process.env["SMTP_HOST"];
    const smtpPort = Number(process.env["SMTP_PORT"] ?? 54325);
    const fromEmail = process.env["SMTP_FROM_EMAIL"];
    const fromName = process.env["SMTP_FROM_NAME"] ?? "TenantGuard";

    if (!smtpHost || !fromEmail) {
      await supabase.rpc("revoke_org_invitation", {
        _invitation_id: invitationId,
      });

      throw new Error("SMTP configuration is incomplete.");
    }

    const transporter = nodemailer.createTransport({
      host: smtpHost,
      port: smtpPort,
      secure: smtpPort === 465,
      ...(process.env["SMTP_USER"]
        ? {
            auth: {
              user: process.env["SMTP_USER"],
              pass: process.env["SMTP_PASSWORD"] ?? "",
            },
          }
        : {}),
    });

    try {
      await transporter.sendMail({
        from: {
          name: fromName,
          address: fromEmail,
        },
        to: email,
        subject: "You're invited to join TenantGuard",
        text: [
          "You've been invited to join a TenantGuard organization.",
          "",
          "Accept your invitation using this link:",
          invitationUrl,
          "",
          "This invitation expires in 7 days.",
          "If you weren't expecting this invitation, you can ignore this email.",
        ].join("\n"),
        html: `
          <div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;color:#171717">
            <h2>You're invited to TenantGuard</h2>
            <p>You've been invited to join an organization on TenantGuard.</p>
            <p>
              <a href="${invitationUrl}"
                 style="display:inline-block;padding:12px 20px;background:#171717;color:#fff;text-decoration:none;border-radius:8px">
                Accept invitation
              </a>
            </p>
            <p>This invitation expires in 7 days.</p>
            <p style="color:#737373;font-size:13px">
              If you weren't expecting this invitation, you can ignore this email.
            </p>
          </div>
        `,
      });

      const { error: notificationError } = await supabase.rpc("record_invitation_email_sent", {
        _invitation_id: invitationId,
      });

      if (notificationError) {
        // The email has already been sent. Do not report the whole
        // invitation operation as failed or ask the admin to resend it.
        console.error(
          "Invitation email sent, but in-app notification creation failed:",
          notificationError,
        );
      }
    } catch (emailError) {
      await supabase.rpc("revoke_org_invitation", {
        _invitation_id: invitationId,
      });

      throw emailError;
    }

    return NextResponse.json({
      success: true,
      message: "Invitation email sent.",
    });
  } catch (error) {
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Could not send invitation.",
      },
      { status: 500 },
    );
  }
}
