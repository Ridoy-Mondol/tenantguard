import { TeamPage } from "@/features/tenantguard/team";
import { pageMetadata } from "../metadata";

export const metadata = pageMetadata(
  "Team members",
  "Manage organization teammates, administrator roles, and invitations.",
);

export default function TeamRoute() {
  return <TeamPage />;
}
