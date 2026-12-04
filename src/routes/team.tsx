import { createFileRoute } from "@tanstack/react-router";
import { TeamPage } from "@/features/tenantguard/team";
import { pageHead } from "@/features/tenantguard/shared";
export const Route = createFileRoute("/team")({
  head: () =>
    pageHead(
      "Team members",
      "Manage organization teammates, administrator roles, and sample invitations.",
    ),
  component: TeamPage,
});
