import { NextResponse } from "next/server";
import { createHash } from "node:crypto";

import { supabaseAdmin } from "@/lib/supabase/admin";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const body = await request.json();

    const token = String(body.token ?? "");
    const password = String(body.password ?? "");

    if (!/^[a-f0-9]{64}$/i.test(token)) {
      return NextResponse.json({ error: "Invalid invitation link." }, { status: 400 });
    }

    if (password.length < 8) {
      return NextResponse.json(
        { error: "Password must contain at least 8 characters." },
        { status: 400 },
      );
    }

    const tokenHash = createHash("sha256").update(token).digest("hex");

    const { data: invitation, error: invitationError } = await supabaseAdmin.rpc(
      "get_invitation_details",
      {
        _token_hash: tokenHash,
      },
    );

    if (invitationError || !invitation) {
      return NextResponse.json(
        {
          error: invitationError?.message ?? "Invitation is invalid or expired.",
        },
        { status: 400 },
      );
    }

    if (invitation.account_exists) {
      return NextResponse.json(
        {
          error: "An account already exists for this email. Please sign in instead.",
        },
        { status: 409 },
      );
    }

    const { data, error } = await supabaseAdmin.auth.admin.createUser({
      email: invitation.email,
      password,
      email_confirm: true,
    });

    if (error || !data.user) {
      return NextResponse.json(
        {
          error: error?.message ?? "Could not create your account.",
        },
        { status: 400 },
      );
    }

    return NextResponse.json({
      success: true,
      email: invitation.email,
    });
  } catch (error) {
    return NextResponse.json({ error: "Could not create your account." }, { status: 500 });
  }
}
