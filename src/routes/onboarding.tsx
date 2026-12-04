import { createFileRoute } from "@tanstack/react-router";
import { OnboardingPage } from "@/features/tenantguard/auth";
import { pageHead } from "@/features/tenantguard/shared";
export const Route = createFileRoute("/onboarding")({
  head: () =>
    pageHead(
      "Create organization",
      "Create a sample TenantGuard organization and preview its administrator onboarding.",
    ),
  component: OnboardingPage,
});
