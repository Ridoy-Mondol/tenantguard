import { createFileRoute } from "@tanstack/react-router";
import { OrganizationSettings } from "@/features/tenantguard/settings";
import { pageHead } from "@/features/tenantguard/shared";
export const Route = createFileRoute("/settings/organization")({
  head: () =>
    pageHead(
      "Organization settings",
      "Edit your TenantGuard organization identity and workspace details.",
    ),
  component: OrganizationSettings,
});
