import { createFileRoute } from "@tanstack/react-router";
import { AuthPage } from "@/features/tenantguard/auth";
import { pageHead } from "@/features/tenantguard/shared";
export const Route = createFileRoute("/login")({
  head: () =>
    pageHead(
      "Sign in",
      "Sign in to your TenantGuard organization. Authentication integration is not yet connected.",
    ),
  component: AuthRoute,
});
function AuthRoute() {
  return <AuthPage mode="login" />;
}
