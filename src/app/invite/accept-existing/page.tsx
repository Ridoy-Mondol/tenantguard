import AcceptExistingInvitationPage from "@/features/tenantguard/accept-existing-invitation";
import { pageMetadata } from "../../metadata";

export const metadata = pageMetadata(
  "Accept invitation",
  "Sign in to your existing TenantGuard account to accept your organization invitation.",
);

export default function AcceptExistingInvitationRoute() {
  return <AcceptExistingInvitationPage />;
}
