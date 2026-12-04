import { LeadFormPage } from "@/features/tenantguard/leads";
import { pageMetadata } from "../../metadata";

export const metadata = pageMetadata(
  "Add lead",
  "Create a lead in your TenantGuard sample workspace.",
);

export default function NewLeadRoute() {
  return <LeadFormPage />;
}
