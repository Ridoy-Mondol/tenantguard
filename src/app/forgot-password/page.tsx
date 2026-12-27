import { AuthPage } from "@/features/tenantguard/auth";
import { pageMetadata } from "../metadata";

export const metadata = pageMetadata(
  "Forgot password",
  "Request a password reset link to regain access to your TenantGuard account.",
);

export default function ForgotPasswordRoute() {
  return <AuthPage mode="forgot" />;
}
