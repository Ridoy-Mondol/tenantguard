export type Role = "Admin" | "Member";
export type LeadStatus = "New" | "Contacted" | "Qualified" | "Converted" | "Lost";

export interface Profile {
  id: string;
  email: string;
  display_name: string;
  avatar_url: string | null;
}

export interface Organization {
  id: string;
  name: string;
  slug: string;
  description: string;
}

export interface OrganizationMember {
  id: string;
  organization_id: string;
  profile_id: string;
  name: string;
  email: string;
  role: Role;
  status: "Active" | "Invited";
  joined_at: string;
}

export interface Lead {
  id: string;
  organization_id: string;
  name: string;
  email: string;
  company: string;
  status: LeadStatus;
  created_at: string;
}

export interface LeadNote {
  id: string;
  organization_id: string;
  lead_id: string;
  author_id: string;
  author_name: string;
  content: string;
  created_at: string;
}

export type NoteVisibility = "organization" | "private";

export interface LeadNoteRecord {
  id: string;
  organization_id: string;
  lead_id: string;
  content: string;
  visibility: NoteVisibility;
  created_by: string | null;
  updated_at: string;
  created_at: string;
  author_name: string;
}

export interface Invitation {
  id: string;
  organization_id: string;
  email: string;
  role: Role;
  status: "Pending" | "Accepted" | "Expired";
}

export interface Subscription {
  id: string;
  organization_id: string;
  plan: "Free" | "Pro";
  status: "Active" | "Canceled" | "Past due";
  stripe_customer_id: string | null;
}

export interface StripeWebhookEvent {
  id: string;
  type: string;
  processed_at: string | null;
}

export interface SecurityFinding {
  id: string;
  title: string;
  table: string;
  severity: "Critical" | "High" | "Medium";
  description: string;
  before: "Failed";
  after: "Passed" | "Failed";
  fix: string;
}

export const leadStatuses: LeadStatus[] = ["New", "Contacted", "Qualified", "Converted", "Lost"];

export function canManageMembers(role: Role) {
  return role === "Admin";
}

export function selectOrganizationLeads(leads: Lead[], organizationId: string) {
  return leads.filter((lead) => lead.organization_id === organizationId);
}

export function selectLeadNotes(notes: LeadNote[], organizationId: string, leadId: string) {
  return notes.filter((note) => note.organization_id === organizationId && note.lead_id === leadId);
}
