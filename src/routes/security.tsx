import { createFileRoute } from "@tanstack/react-router";
import { SecurityPage } from "@/features/tenantguard/security";
import { pageHead } from "@/features/tenantguard/shared";
export const Route = createFileRoute("/security")({
  head: () =>
    pageHead(
      "Security report",
      "Explore clearly labeled example vulnerabilities, remediations, and before-and-after security findings.",
    ),
  component: SecurityPage,
});
