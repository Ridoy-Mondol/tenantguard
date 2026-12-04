import { createFileRoute } from "@tanstack/react-router";
import { LeadDetailPage } from "@/features/tenantguard/leads";
import { pageHead } from "@/features/tenantguard/shared";
export const Route = createFileRoute("/leads/$leadId")({
  head: () =>
    pageHead(
      "Lead details",
      "Contact information and organization-private notes for a TenantGuard lead.",
    ),
  component: LeadDetailRoute,
});
function LeadDetailRoute() {
  const { leadId } = Route.useParams();
  return <LeadDetailPage key={leadId} leadId={leadId} />;
}
