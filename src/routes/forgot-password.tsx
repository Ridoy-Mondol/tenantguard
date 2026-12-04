import { createFileRoute } from "@tanstack/react-router";
import { AuthPage } from "@/features/tenantguard/auth";
import { pageHead } from "@/features/tenantguard/shared";
export const Route = createFileRoute("/forgot-password")({
  head: () =>
    pageHead(
      "Forgot password",
      "Request password recovery for TenantGuard. Email recovery integration is not yet connected.",
    ),
  component: AuthRoute,
});
function AuthRoute() {
  return <AuthPage mode="forgot" />;
}
