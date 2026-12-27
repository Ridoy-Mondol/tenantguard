import { AuthPage } from "@/features/tenantguard/auth";
import { pageMetadata } from "../../metadata";

export const metadata = pageMetadata(
  "Set your password",
  "Create a password to activate your TenantGuard account and accept your organization invitation.",
);

export default function InviteSetPasswordRoute() {
  return <AuthPage mode="invite-password" />;
}
