import type {
  Lead,
  LeadNote,
  Organization,
  OrganizationMember,
  Profile,
  Role,
  Subscription,
} from "@/features/tenantguard/types";
/** Integration contract only. Implement with a generated browser client and real RLS later. */
export interface TenantGuardDataAccess {
  getProfile(): Promise<Profile>;
  listOrganizations(): Promise<Organization[]>;
  createOrganization(
    input: Omit<Organization, "id">,
  ): Promise<{ organization: Organization; membership: OrganizationMember }>;
  updateOrganization(input: Organization): Promise<Organization>;
  listLeads(organizationId: string): Promise<Lead[]>;
  saveLead(input: Lead): Promise<Lead>;
  deleteLead(organizationId: string, leadId: string): Promise<void>;
  listNotes(organizationId: string, leadId: string): Promise<LeadNote[]>;
  saveNote(input: LeadNote): Promise<LeadNote>;
  deleteNote(organizationId: string, noteId: string): Promise<void>;
  listMembers(organizationId: string): Promise<OrganizationMember[]>;
  inviteMember(organizationId: string, email: string, role: Role): Promise<void>;
  removeMember(organizationId: string, memberId: string): Promise<void>;
  getSubscription(organizationId: string): Promise<Subscription>;
}
export class IntegrationNotConnectedError extends Error {
  constructor(service: string) {
    super(`${service} is not connected yet. No request was sent.`);
    this.name = "IntegrationNotConnectedError";
  }
}
export const pendingIntegrations = {
  async signIn(_email: string, _password: string): Promise<never> {
    throw new IntegrationNotConnectedError("Email sign-in");
  },
  async signUp(_email: string, _password: string): Promise<never> {
    throw new IntegrationNotConnectedError("Account creation");
  },
  async googleSignIn(): Promise<never> {
    throw new IntegrationNotConnectedError("Google sign-in");
  },
  async resetPassword(_email: string): Promise<never> {
    throw new IntegrationNotConnectedError("Password recovery");
  },
  async updatePassword(_password: string, _currentPassword?: string): Promise<never> {
    throw new IntegrationNotConnectedError("Password updates");
  },
  async checkout(): Promise<never> {
    throw new IntegrationNotConnectedError("Stripe Checkout");
  },
  async customerPortal(): Promise<never> {
    throw new IntegrationNotConnectedError("Stripe Customer Portal");
  },
};
