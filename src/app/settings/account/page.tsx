import { AccountSettings } from "@/features/tenantguard/settings";
import { pageMetadata } from "../../metadata";

export const metadata = pageMetadata(
  "Account & security",
  "Manage your TenantGuard account password and sign out of your account.",
);

export default function AccountSettingsRoute() {
  return <AccountSettings />;
}
