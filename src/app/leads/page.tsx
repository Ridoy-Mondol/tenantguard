import { LeadsPage } from "@/features/tenantguard/leads";
import { pageMetadata } from "../metadata";

export const metadata = pageMetadata(
  "Leads",
  "Search, filter, and manage your TenantGuard lead pipeline.",
);

export default function LeadsRoute() {
  return <LeadsPage />;
}
