import { createFileRoute, Outlet } from "@tanstack/react-router";
import { pageHead } from "@/features/tenantguard/shared";
export const Route = createFileRoute("/leads")({
  head: () =>
    pageHead(
      "Leads workspace",
      "Manage organization leads and private relationship notes in TenantGuard.",
    ),
  component: Outlet,
});
