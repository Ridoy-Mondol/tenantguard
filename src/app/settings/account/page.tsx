import { AccountSettings } from "@/features/tenantguard/settings";
import { pageMetadata } from "../../metadata";

export const metadata = pageMetadata(
  "Account & security",
  "TenantGuard password, connected-account, session, and account settings.",
);

export default function AccountSettingsRoute() {
  return <AccountSettings />;
}
