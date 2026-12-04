import { LeadFormPage } from "@/features/tenantguard/leads";
import { pageMetadata } from "../../../metadata";

export const metadata = pageMetadata(
  "Edit lead",
  "Update lead information and status in your TenantGuard organization.",
);

export default async function EditLeadRoute({ params }: { params: Promise<{ leadId: string }> }) {
  const { leadId } = await params;
  return <LeadFormPage key={leadId} leadId={leadId} />;
}
