import { LeadDetailPage } from "@/features/tenantguard/leads";
import { pageMetadata } from "../../metadata";

export const metadata = pageMetadata(
  "Lead details",
  "Contact information and organization-private notes for a TenantGuard lead.",
);

export default async function LeadDetailRoute({ params }: { params: Promise<{ leadId: string }> }) {
  const { leadId } = await params;
  return <LeadDetailPage key={leadId} leadId={leadId} />;
}
