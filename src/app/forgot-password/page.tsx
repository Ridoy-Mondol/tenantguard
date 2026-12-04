import { AuthPage } from "@/features/tenantguard/auth";
import { pageMetadata } from "../metadata";

export const metadata = pageMetadata(
  "Forgot password",
  "Request password recovery for TenantGuard. Email recovery integration is not yet connected.",
);

export default function ForgotPasswordRoute() {
  return <AuthPage mode="forgot" />;
}
