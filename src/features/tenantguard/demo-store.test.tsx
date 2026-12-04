import { act, renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { DemoProvider, useDemo } from "./demo-store";
describe("Sample organization creation", () => {
  it("creates an Admin membership for the organization creator", () => {
    const { result } = renderHook(() => useDemo(), { wrapper: DemoProvider });
    act(() => {
      result.current.createOrganization({
        name: "Test organization",
        slug: "test-org",
        description: "",
      });
    });
    const membership = result.current.members.find(
      (member) =>
        member.organization_id === result.current.organizationId &&
        member.profile_id === result.current.profile.id,
    );
    expect(membership?.role).toBe("Admin");
    expect(result.current.organization.name).toBe("Test organization");
  });
});
