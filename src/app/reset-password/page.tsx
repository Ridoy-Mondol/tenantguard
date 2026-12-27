import { AuthPage } from "@/features/tenantguard/auth";
import { pageMetadata } from "../metadata";

export const metadata = pageMetadata(
  "Reset password",
  "Create a new password for your TenantGuard account.",
);

export default function ResetPasswordRoute() {
  return <AuthPage mode="reset" />;
}
