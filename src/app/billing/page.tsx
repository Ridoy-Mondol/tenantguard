import { BillingPage } from "@/features/tenantguard/billing";
import { pageMetadata } from "../metadata";

export const metadata = pageMetadata(
  "Billing & subscription",
  "Compare TenantGuard Free and Pro plans and browse illustrative billing history.",
);

export default function BillingRoute() {
  return <BillingPage />;
}
