import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  const requestUrl = new URL(request.url);

  const code = requestUrl.searchParams.get("code");
  const requestedNext = requestUrl.searchParams.get("next");

  // Allow only the intended internal destinations.
  let next = "/onboarding";

  if (requestedNext === "/onboarding") {
    next = "/onboarding";
  } else if (requestedNext && requestedNext.startsWith("/invite/accept?token=")) {
    const invitationUrl = new URL(requestedNext, requestUrl.origin);
    const token = invitationUrl.searchParams.get("token");

    if (token && /^[a-f0-9]{64}$/i.test(token)) {
      next = `/invite/accept?token=${encodeURIComponent(token)}`;
    }
  }

  if (!code) {
    return NextResponse.redirect(new URL("/login?error=missing_code", requestUrl.origin));
  }

  const supabase = await createClient();

  const { error } = await supabase.auth.exchangeCodeForSession(code);

  if (error) {
    return NextResponse.redirect(new URL("/login?error=authentication_failed", requestUrl.origin));
  }

  return NextResponse.redirect(new URL(next, requestUrl.origin));
}
