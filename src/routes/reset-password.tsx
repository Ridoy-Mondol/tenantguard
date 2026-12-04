import { createFileRoute } from "@tanstack/react-router";
import { AuthPage } from "@/features/tenantguard/auth";
import { pageHead } from "@/features/tenantguard/shared";
export const Route = createFileRoute("/reset-password")({
  head: () =>
    pageHead(
      "Reset password",
      "Set a new TenantGuard password using a recovery link once authentication is connected.",
    ),
  component: AuthRoute,
});
function AuthRoute() {
  return <AuthPage mode="reset" />;
}
