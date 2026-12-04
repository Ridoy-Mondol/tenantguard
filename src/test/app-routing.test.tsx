import { existsSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const appDirectory = path.join(process.cwd(), "src", "app");
const routeFiles = [
  "page.tsx",
  "billing/page.tsx",
  "forgot-password/page.tsx",
  "leads/page.tsx",
  "leads/new/page.tsx",
  "leads/[leadId]/page.tsx",
  "leads/[leadId]/edit/page.tsx",
  "login/page.tsx",
  "onboarding/page.tsx",
  "reset-password/page.tsx",
  "security/page.tsx",
  "settings/account/page.tsx",
  "settings/organization/page.tsx",
  "settings/profile/page.tsx",
  "signup/page.tsx",
  "team/page.tsx",
];

describe("App Router route files", () => {
  it.each(routeFiles)("defines the %s route", (routeFile) => {
    expect(existsSync(path.join(appDirectory, routeFile))).toBe(true);
  });
});
