import { NextResponse } from "next/server";
import { createHash } from "node:crypto";

import { supabaseAdmin } from "@/lib/supabase/admin";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const token = String(body.token ?? "");

    if (!/^[a-f0-9]{64}$/i.test(token)) {
      return NextResponse.json({ error: "Invalid invitation link." }, { status: 400 });
    }

    const tokenHash = createHash("sha256").update(token).digest("hex");

    const { data, error } = await supabaseAdmin.rpc("get_invitation_details", {
      _token_hash: tokenHash,
    });

    if (error || !data) {
      return NextResponse.json(
        { error: error?.message ?? "Invitation not found." },
        { status: 400 },
      );
    }

    return NextResponse.json({
      invitation: data,
    });
  } catch (error) {
    return NextResponse.json({ error: "Could not validate invitation." }, { status: 500 });
  }
}
