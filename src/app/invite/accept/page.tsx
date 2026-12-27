import { AcceptInvitationPage } from "@/features/tenantguard/accept-invitation";
import { pageMetadata } from "../../metadata";

export const metadata = pageMetadata(
  "Accept invitation",
  "Accept your invitation to join an organization on TenantGuard.",
);

export default function AcceptInvitationRoute() {
  return <AcceptInvitationPage />;
}
