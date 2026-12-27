import { ProfileSettings } from "@/features/tenantguard/settings";
import { pageMetadata } from "../../metadata";

export const metadata = pageMetadata(
  "My profile",
  "View and update your personal information in TenantGuard.",
);

export default function ProfileSettingsRoute() {
  return <ProfileSettings />;
}
