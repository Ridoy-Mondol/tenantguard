import { AuthPage } from "@/features/tenantguard/auth";
import { pageMetadata } from "../metadata";

export const metadata = pageMetadata(
  "Reset password",
  "Set a new TenantGuard password using a recovery link once authentication is connected.",
);

export default function ResetPasswordRoute() {
  return <AuthPage mode="reset" />;
}
