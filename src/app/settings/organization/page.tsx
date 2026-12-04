import { OrganizationSettings } from "@/features/tenantguard/settings";
import { pageMetadata } from "../../metadata";

export const metadata = pageMetadata(
  "Organization settings",
  "Edit your TenantGuard organization identity and workspace details.",
);

export default function OrganizationSettingsRoute() {
  return <OrganizationSettings />;
}
