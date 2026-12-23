import "server-only";

import { createClient } from "@/lib/supabase/server";
import type { User } from "@supabase/supabase-js";

type AuthorizationFailure = {
  ok: false;
  error: string;
  status: 400 | 401 | 403 | 404 | 500;
};

type OrganizationAuthorizationSuccess = {
  ok: true;
  supabase: Awaited<ReturnType<typeof createClient>>;
  user: User;
  organization: {
    id: string;
    name: string;
  };
  role: "admin" | "member";
};

export type OrganizationMemberResult = AuthorizationFailure | OrganizationAuthorizationSuccess;

export type OrganizationAdminResult = AuthorizationFailure | OrganizationAuthorizationSuccess;

export async function requireOrganizationMember(
  organizationId: string,
): Promise<OrganizationMemberResult> {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(organizationId)) {
    return {
      ok: false,
      error: "A valid organization ID is required.",
      status: 400,
    };
  }

  const supabase = await createClient();

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    return {
      ok: false,
      error: "You must be signed in.",
      status: 401,
    };
  }

  const { data: membership, error: membershipError } = await supabase
    .from("organization_members")
    .select("role")
    .eq("organization_id", organizationId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (membershipError) {
    console.error("Organization membership lookup failed:", membershipError);

    return {
      ok: false,
      error: "Unable to verify organization permissions.",
      status: 500,
    };
  }

  if (!membership || (membership.role !== "admin" && membership.role !== "member")) {
    return {
      ok: false,
      error: "You are not a member of this organization.",
      status: 403,
    };
  }

  const { data: organization, error: organizationError } = await supabase
    .from("organizations")
    .select("id, name")
    .eq("id", organizationId)
    .single();

  if (organizationError || !organization) {
    return {
      ok: false,
      error: "Organization not found.",
      status: 404,
    };
  }

  return {
    ok: true,
    supabase,
    user,
    organization,
    role: membership.role,
  };
}

export async function requireOrganizationAdmin(
  organizationId: string,
): Promise<OrganizationAdminResult> {
  const auth = await requireOrganizationMember(organizationId);

  if (!auth.ok) {
    return auth;
  }

  if (auth.role !== "admin") {
    return {
      ok: false,
      error: "Only organization admins can manage billing.",
      status: 403,
    };
  }

  return auth;
}
