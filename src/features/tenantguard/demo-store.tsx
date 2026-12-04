import { createContext, useContext, useState, type ReactNode } from "react";
import { toast } from "sonner";
import {
  sampleLeads,
  sampleMembers,
  sampleNotes,
  sampleOrganizations,
  sampleProfile,
} from "./sample-data";
import type {
  Invitation,
  Lead,
  LeadNote,
  Organization,
  OrganizationMember,
  Profile,
  Role,
} from "./types";
function useDemoState() {
  const [organizations, setOrganizations] = useState(sampleOrganizations);
  const [organizationId, setOrganizationId] = useState("org-acme");
  const [leads, setLeads] = useState<Lead[]>(sampleLeads);
  const [members, setMembers] = useState<OrganizationMember[]>(sampleMembers);
  const [notes, setNotes] = useState<LeadNote[]>(sampleNotes);
  const [invitations, setInvitations] = useState<Invitation[]>([]);
  const [profile, setProfile] = useState<Profile>(sampleProfile);
  const [role, setRole] = useState<Role>("Admin");
  const organization =
    organizations.find((org) => org.id === organizationId) ?? sampleOrganizations[0];
  if (!organization) throw new Error("Sample workspace unavailable");
  const notify = (action: string) =>
    toast.success(action, {
      description: "Sample workspace only. Changes are not saved to a database.",
    });
  function saveLead(lead: Lead) {
    setLeads((all) =>
      all.some((item) => item.id === lead.id)
        ? all.map((item) => (item.id === lead.id ? lead : item))
        : [lead, ...all],
    );
    notify("Sample lead updated");
  }
  function deleteLead(id: string) {
    setLeads((all) => all.filter((item) => item.id !== id));
    setNotes((all) => all.filter((item) => item.lead_id !== id));
    notify("Sample lead deleted");
  }
  function saveNote(note: LeadNote) {
    setNotes((all) =>
      all.some((item) => item.id === note.id)
        ? all.map((item) => (item.id === note.id ? note : item))
        : [note, ...all],
    );
    notify("Sample note updated");
  }
  function deleteNote(id: string) {
    setNotes((all) => all.filter((item) => item.id !== id));
    notify("Sample note deleted");
  }
  function createOrganization(input: Omit<Organization, "id">) {
    const org = { ...input, id: `org-${crypto.randomUUID()}` };
    setOrganizations((all) => [...all, org]);
    setOrganizationId(org.id);
    setRole("Admin");
    setMembers((all) => [
      ...all,
      {
        id: crypto.randomUUID(),
        organization_id: org.id,
        profile_id: profile.id,
        name: profile.display_name,
        email: profile.email,
        role: "Admin",
        status: "Active",
        joined_at: new Date().toISOString(),
      },
    ]);
    notify("Sample organization created");
    return org;
  }
  function inviteMember(email: string, invitedRole: Role) {
    if (role !== "Admin") return;
    setInvitations((all) => [
      ...all,
      {
        id: crypto.randomUUID(),
        organization_id: organizationId,
        email,
        role: invitedRole,
        status: "Pending",
      },
    ]);
    notify("Sample invitation added — no email sent");
  }
  return {
    organizations,
    organization,
    organizationId,
    setOrganizationId,
    leads,
    members,
    notes,
    invitations,
    profile,
    setProfile,
    role,
    setRole,
    saveLead,
    deleteLead,
    saveNote,
    deleteNote,
    createOrganization,
    inviteMember,
    updateOrganization(org: Organization) {
      setOrganizations((all) => all.map((item) => (item.id === org.id ? org : item)));
      notify("Sample organization updated");
    },
    removeMember(id: string) {
      if (role !== "Admin") return;
      setMembers((all) => all.filter((item) => item.id !== id));
      notify("Sample member removed");
    },
    changeRole(id: string, value: Role) {
      if (role !== "Admin") return;
      setMembers((all) => all.map((item) => (item.id === id ? { ...item, role: value } : item)));
      notify("Sample role updated");
    },
    cancelInvitation(id: string) {
      if (role !== "Admin") return;
      setInvitations((all) => all.filter((item) => item.id !== id));
      notify("Sample invitation canceled");
    },
    notify,
  };
}
const DemoContext = createContext<ReturnType<typeof useDemoState> | null>(null);
export function DemoProvider({ children }: { children: ReactNode }) {
  const state = useDemoState();
  return <DemoContext.Provider value={state}>{children}</DemoContext.Provider>;
}
export function useDemo() {
  const context = useContext(DemoContext);
  if (!context) throw new Error("DemoProvider is required");
  return context;
}
