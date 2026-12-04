import { createFileRoute } from "@tanstack/react-router";
import { LeadsPage } from "@/features/tenantguard/leads";
import { pageHead } from "@/features/tenantguard/shared";
export const Route = createFileRoute("/leads/")({
  head: () => pageHead("Leads", "Search, filter, and manage your TenantGuard lead pipeline."),
  component: LeadsPage,
});
