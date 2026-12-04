import { Dashboard } from "@/features/tenantguard/dashboard";
import { pageMetadata } from "./metadata";

export const metadata = pageMetadata(
  "Overview",
  "Your TenantGuard organization    overview, lead pipeline, team, and sample security status.",
);

export default function HomePage() {
  return <Dashboard />;
}
