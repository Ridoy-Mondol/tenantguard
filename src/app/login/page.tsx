import { AuthPage } from "@/features/tenantguard/auth";
import { pageMetadata } from "../metadata";

export const metadata = pageMetadata(
  "Sign in",
  "Sign in to your TenantGuard account to access your organization workspace.",
);

export default function LoginRoute() {
  return <AuthPage mode="login" />;
}
