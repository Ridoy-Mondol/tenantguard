import { createFileRoute } from "@tanstack/react-router";
import { BillingPage } from "@/features/tenantguard/billing";
import { pageHead } from "@/features/tenantguard/shared";
export const Route = createFileRoute("/billing")({
  head: () =>
    pageHead(
      "Billing & subscription",
      "Compare TenantGuard Free and Pro plans and browse illustrative billing history.",
    ),
  component: BillingPage,
});
