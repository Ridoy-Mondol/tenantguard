import { createFileRoute } from "@tanstack/react-router";
import { ProfileSettings } from "@/features/tenantguard/settings";
import { pageHead } from "@/features/tenantguard/shared";
export const Route = createFileRoute("/settings/profile")({
  head: () =>
    pageHead(
      "My profile",
      "Personal information and notification preferences for your TenantGuard sample profile.",
    ),
  component: ProfileSettings,
});
