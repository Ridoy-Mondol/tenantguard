import { AuthPage } from "@/features/tenantguard/auth";
import { pageMetadata } from "../../metadata";

export const metadata = pageMetadata(
  "Set password",
  "Create a password to access your TenantGuard workspace.",
);

export default function InviteSetPasswordRoute() {
  return <AuthPage mode="invite-password" />;
}
