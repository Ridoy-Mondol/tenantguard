import { createFileRoute } from "@tanstack/react-router";
import { LeadFormPage } from "@/features/tenantguard/leads";
import { pageHead } from "@/features/tenantguard/shared";
export const Route = createFileRoute("/leads/new")({
  head: () => pageHead("Add lead", "Create a lead in your TenantGuard sample workspace."),
  component: LeadFormPage,
});
