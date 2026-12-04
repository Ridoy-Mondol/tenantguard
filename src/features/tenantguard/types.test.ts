import { describe, expect, it } from "vitest";
import {
  canManageMembers,
  selectOrganizationLeads,
  selectLeadNotes,
  type Lead,
  type LeadNote,
} from "./types";
const lead: Lead = {
  id: "lead-a",
  organization_id: "org-a",
  name: "Test lead",
  email: "lead@example.test",
  company: "Test",
  status: "New",
  created_at: "2026-12-03",
};
const note: LeadNote = {
  id: "note-a",
  organization_id: "org-a",
  lead_id: "lead-a",
  author_id: "profile-a",
  author_name: "Test",
  content: "Private",
  created_at: "2026-12-03",
};
describe("TenantGuard presentation rules", () => {
  it("only Admin can manage members and invitations", () => {
    expect(canManageMembers("Admin")).toBe(true);
    expect(canManageMembers("Member")).toBe(false);
  });
  it("only displays leads for the selected organization", () => {
    expect(
      selectOrganizationLeads(
        [lead, { ...lead, id: "lead-b", organization_id: "org-b" }],
        "org-a",
      ).map((item) => item.id),
    ).toEqual(["lead-a"]);
  });
  it("associates private notes with both their lead and organization", () => {
    expect(
      selectLeadNotes(
        [
          note,
          { ...note, id: "note-b", organization_id: "org-b" },
          { ...note, id: "note-c", lead_id: "lead-c" },
        ],
        "org-a",
        "lead-a",
      ).map((item) => item.id),
    ).toEqual(["note-a"]);
  });
});
