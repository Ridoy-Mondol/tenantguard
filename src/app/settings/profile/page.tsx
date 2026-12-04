import { ProfileSettings } from "@/features/tenantguard/settings";
import { pageMetadata } from "../../metadata";

export const metadata = pageMetadata(
  "My profile",
  "Personal information and notification preferences for your TenantGuard sample profile.",
);

export default function ProfileSettingsRoute() {
  return <ProfileSettings />;
}
