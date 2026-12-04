import { AuthPage } from "@/features/tenantguard/auth";
import { pageMetadata } from "../metadata";

export const metadata = pageMetadata(
  "Sign in",
  "Sign in to your TenantGuard organization. Authentication integration is not yet connected.",
);

export default function LoginRoute() {
  return <AuthPage mode="login" />;
}
