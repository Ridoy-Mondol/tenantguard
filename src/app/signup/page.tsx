import { AuthPage } from "@/features/tenantguard/auth";
import { pageMetadata } from "../metadata";

export const metadata = pageMetadata(
  "Create account",
  "Create your TenantGuard account. This is a complete unconnected signup interface.",
);

export default function SignupRoute() {
  return <AuthPage mode="signup" />;
}
