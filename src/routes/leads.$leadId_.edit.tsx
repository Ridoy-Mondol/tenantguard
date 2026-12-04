import { createFileRoute } from "@tanstack/react-router";
import { LeadFormPage } from "@/features/tenantguard/leads";
import { pageHead } from "@/features/tenantguard/shared";
export const Route = createFileRoute("/leads/$leadId_/edit")({
  head: () =>
    pageHead("Edit lead", "Update lead information and status in your TenantGuard organization."),
  component: EditLeadRoute,
});
function EditLeadRoute() {
  const { leadId } = Route.useParams();
  return <LeadFormPage key={leadId} leadId={leadId} />;
}
