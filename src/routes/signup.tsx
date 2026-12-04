import { createFileRoute } from "@tanstack/react-router";
import { AuthPage } from "@/features/tenantguard/auth";
import { pageHead } from "@/features/tenantguard/shared";
export const Route = createFileRoute("/signup")({
  head: () =>
    pageHead(
      "Create account",
      "Create your TenantGuard account. This is a complete unconnected signup interface.",
    ),
  component: AuthRoute,
});
function AuthRoute() {
  return <AuthPage mode="signup" />;
}
