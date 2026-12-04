import { SecurityPage } from "@/features/tenantguard/security";
import { pageMetadata } from "../metadata";

export const metadata = pageMetadata(
  "Security report",
  "Explore clearly labeled example vulnerabilities, remediations, and before-and-after security findings.",
);

export default function SecurityRoute() {
  return <SecurityPage />;
}
