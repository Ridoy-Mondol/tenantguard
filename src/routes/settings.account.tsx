import { createFileRoute } from "@tanstack/react-router";
import { AccountSettings } from "@/features/tenantguard/settings";
import { pageHead } from "@/features/tenantguard/shared";
export const Route = createFileRoute("/settings/account")({
  head: () =>
    pageHead(
      "Account & security",
      "TenantGuard password, connected-account, session, and account settings.",
    ),
  component: AccountSettings,
});
