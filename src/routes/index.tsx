import { createFileRoute } from "@tanstack/react-router";
import { Dashboard } from "@/features/tenantguard/dashboard";
import { pageHead } from "@/features/tenantguard/shared";
export const Route = createFileRoute("/")({
  head: () =>
    pageHead(
      "Overview",
      "Your TenantGuard organization overview, lead pipeline, team, and sample security status.",
    ),
  component: Dashboard,
});
