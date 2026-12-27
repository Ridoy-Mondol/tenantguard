import { AuthPage } from "@/features/tenantguard/auth";
import { pageMetadata } from "../metadata";

export const metadata = pageMetadata(
  "Create account",
  "Create your TenantGuard account to get started with your organization workspace.",
);

export default function SignupRoute() {
  return <AuthPage mode="signup" />;
}
