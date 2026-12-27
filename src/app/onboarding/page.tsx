import { OnboardingPage } from "@/features/tenantguard/auth";
import { pageMetadata } from "../metadata";

export const metadata = pageMetadata(
  "Create organization",
  "Create a TenantGuard organization and preview its administrator onboarding.",
);

export default function OnboardingRoute() {
  return <OnboardingPage />;
}
