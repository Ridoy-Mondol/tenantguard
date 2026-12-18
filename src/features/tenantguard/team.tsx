"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { UserPlus, Users, ShieldCheck, MoreHorizontal, Trash2, Mail } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from "@/components/ui/dropdown-menu";
import {
  PageHeading,
  Panel,
  Metric,
  Avatar,
  Status,
  Choice,
  Field,
  SearchInput,
  ConfirmDialog,
  EmptyState,
  LoadingButton,
  formatDate,
} from "./shared";
import { createClient } from "@/lib/supabase/client";
import { useOrganization } from "./organization-store";

type Role = "Admin" | "Member";
type InvitationRole = "admin" | "member";

interface TeamMember {
  id: string;
  organization_id: string;
  profile_id: string;
  name: string;
  email: string;
  role: Role;
  status: "Active";
  joined_at: string;
}

interface TeamInvitation {
  id: string;
  email: string;
  role: InvitationRole;
  status: string;
  expires_at: string;
  created_at: string;
}

export function TeamPage() {
  const [supabase] = useState(() => createClient());

  const {
    currentOrganization,
    currentOrganizationId,
    currentRole,
    loading: organizationLoading,
  } = useOrganization();

  const [query, setQuery] = useState("");
  const [tab, setTab] = useState("Members");

  const [members, setMembers] = useState<TeamMember[]>([]);
  const [invitations, setInvitations] = useState<TeamInvitation[]>([]);

  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [currentUserEmail, setCurrentUserEmail] = useState("");

  const [loading, setLoading] = useState(true);
  const [invitationsLoading, setInvitationsLoading] = useState(false);

  const [invite, setInvite] = useState(false);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<Role>("Member");
  const [saving, setSaving] = useState(false);

  const [error, setError] = useState("");
  const [remove, setRemove] = useState<TeamMember | null>(null);
  const [removing, setRemoving] = useState(false);

  const [savingMemberId, setSavingMemberId] = useState<string | null>(null);
  const [revokingInvitationId, setRevokingInvitationId] = useState<string | null>(null);

  const [refreshKey, setRefreshKey] = useState(0);

  const admin = currentRole === "Admin";

  const organizationName = currentOrganization?.name ?? "your organization";

  const fetchInvitations = useCallback(async () => {
    if (!currentOrganizationId || !admin) {
      setInvitations([]);
      return;
    }

    setInvitationsLoading(true);

    const { data, error: invitationsError } = await supabase.rpc("list_org_invitations", {
      _organization_id: currentOrganizationId,
    });

    if (invitationsError) {
      setError(invitationsError.message || "Unable to load team invitations.");
      setInvitations([]);
      setInvitationsLoading(false);
      return;
    }

    setInvitations((data ?? []) as TeamInvitation[]);
    setInvitationsLoading(false);
  }, [admin, currentOrganizationId, supabase]);

  // Load organization members.
  useEffect(() => {
    let active = true;

    async function fetchMembers() {
      if (!currentOrganizationId) {
        if (active) {
          setMembers([]);
          setLoading(false);
        }
        return;
      }

      setLoading(true);
      setError("");

      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (!active) return;

      if (authError || !user) {
        setError("Unable to identify your authenticated account.");
        setMembers([]);
        setCurrentUserId(null);
        setCurrentUserEmail("");
        setLoading(false);
        return;
      }

      setCurrentUserId(user.id);
      setCurrentUserEmail(user.email ?? "");

      const { data: memberships, error: membersError } = await supabase
        .from("organization_members")
        .select("id, organization_id, user_id, role, joined_at")
        .eq("organization_id", currentOrganizationId)
        .order("joined_at", { ascending: true });

      if (!active) return;

      if (membersError) {
        setError("Unable to load team members. Please try again.");
        setMembers([]);
        setLoading(false);
        return;
      }

      const userIds = [...new Set((memberships ?? []).map((item) => item.user_id))];

      let profiles: {
        id: string;
        email: string | null;
        full_name: string | null;
        avatar_url: string | null;
      }[] = [];

      if (userIds.length > 0) {
        const { data: profileData, error: profilesError } = await supabase
          .from("profiles")
          .select("id, email, full_name, avatar_url")
          .in("id", userIds);

        if (!active) return;

        if (profilesError) {
          setError("Unable to load team member profiles. Please try again.");
          setMembers([]);
          setLoading(false);
          return;
        }

        profiles = profileData ?? [];
      }

      if (!active) return;

      const profileMap = new Map(profiles.map((profile) => [profile.id, profile]));

      const formattedMembers: TeamMember[] = (memberships ?? []).map((membership) => {
        const profile = profileMap.get(membership.user_id);

        return {
          id: membership.id,
          organization_id: membership.organization_id,
          profile_id: membership.user_id,
          name: profile?.full_name || profile?.email || "Team member",
          email: profile?.email || "No email available",
          role: membership.role === "admin" ? "Admin" : "Member",
          status: "Active",
          joined_at: membership.joined_at,
        };
      });

      setMembers(formattedMembers);
      setLoading(false);
    }

    if (!organizationLoading) {
      void fetchMembers();
    }

    return () => {
      active = false;
    };
  }, [currentOrganizationId, organizationLoading, refreshKey, supabase]);

  // Load invitations for administrators.
  useEffect(() => {
    if (!organizationLoading && currentOrganizationId && admin) {
      void fetchInvitations();
    } else if (!admin) {
      setInvitations([]);
    }
  }, [admin, currentOrganizationId, organizationLoading, refreshKey, fetchInvitations]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    if (!currentOrganizationId || !admin || saving) return;

    const normalizedEmail = email.trim().toLowerCase();

    if (!normalizedEmail) {
      setError("Please enter an email address.");
      return;
    }

    if (normalizedEmail === currentUserEmail.trim().toLowerCase()) {
      setError("You cannot invite your own account.");
      return;
    }

    if (
      members.some((member) => member.email.toLowerCase() === normalizedEmail) ||
      invitations.some(
        (item) => item.email.toLowerCase() === normalizedEmail && item.status === "pending",
      )
    ) {
      setError("This email is already a member or has a pending invitation.");
      return;
    }

    setSaving(true);

    try {
      const invitationRole: InvitationRole = role === "Admin" ? "admin" : "member";

      const response = await fetch("/api/invitations/send", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          organizationId: currentOrganizationId,
          email: normalizedEmail,
          role: invitationRole,
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Unable to send the invitation. Please try again.");
      }

      setEmail("");
      setRole("Member");
      setInvite(false);
      setTab("Invitations");
      setQuery("");
      setRefreshKey((value) => value + 1);
    } catch (inviteError) {
      setError(
        inviteError instanceof Error
          ? inviteError.message
          : "Unable to send the invitation. Please try again.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function cancelInvitation(invitation: TeamInvitation) {
    if (!admin || revokingInvitationId) return;

    setError("");
    setRevokingInvitationId(invitation.id);

    const { error: revokeError } = await supabase.rpc("revoke_org_invitation", {
      _invitation_id: invitation.id,
    });

    if (revokeError) {
      setError(revokeError.message || "Unable to cancel this invitation.");
      setRevokingInvitationId(null);
      return;
    }

    setRevokingInvitationId(null);
    setRefreshKey((value) => value + 1);
  }

  async function changeMemberRole(member: TeamMember) {
    if (!currentOrganizationId || !admin || member.profile_id === currentUserId) {
      return;
    }

    setError("");
    setSavingMemberId(member.id);

    const newRole = member.role === "Admin" ? "member" : "admin";

    const { error: roleError } = await supabase.rpc("change_org_member_role", {
      _organization_id: currentOrganizationId,
      _user_id: member.profile_id,
      _new_role: newRole,
    });

    if (roleError) {
      setError(roleError.message || "Unable to change this member's role.");
      setSavingMemberId(null);
      return;
    }

    setSavingMemberId(null);
    setRefreshKey((value) => value + 1);
  }

  async function removeMember() {
    if (!remove || !currentOrganizationId || !admin) {
      return;
    }

    setRemoving(true);
    setError("");

    const { data, error: removeError } = await supabase
      .from("organization_members")
      .delete()
      .eq("id", remove.id)
      .eq("organization_id", currentOrganizationId)
      .eq("role", "member")
      .select("id")
      .maybeSingle();

    if (removeError || !data) {
      setError(
        removeError?.message ||
          "Unable to remove this member. Only members can be removed using this action.",
      );

      setRemoving(false);
      setRemove(null);
      return;
    }

    setRemoving(false);
    setRemove(null);
    setRefreshKey((value) => value + 1);
  }

  const filtered = members.filter((member) =>
    `${member.name} ${member.email}`.toLowerCase().includes(query.toLowerCase()),
  );

  const filteredInvitations = invitations.filter((item) =>
    item.email.toLowerCase().includes(query.toLowerCase()),
  );

  const pendingInvitationCount = invitations.filter((item) => item.status === "pending").length;

  return (
    <>
      <PageHeading
        title="Team members"
        description={`Good things happen together. Manage your ${organizationName} team.`}
      >
        {admin && (
          <Button
            onClick={() => {
              setError("");
              setInvite(true);
            }}
          >
            <UserPlus />
            Invite member
          </Button>
        )}
      </PageHeading>

      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <Metric
          label="Total members"
          value={members.length}
          icon={<Users />}
          detail="Active in this organization"
        />
        <Metric
          label="Administrators"
          value={members.filter((member) => member.role === "Admin").length}
          icon={<ShieldCheck />}
          detail="Manage members and invitations"
        />
        <Metric
          label="Pending invitations"
          value={pendingInvitationCount}
          icon={<Mail />}
          detail="Awaiting acceptance"
        />
      </div>

      {error && (
        <p role="alert" className="form-error mb-5">
          {error}
        </p>
      )}

      <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex gap-1 rounded-md border bg-card p-1">
          {["Members", "Invitations"].map((value) => (
            <Button
              key={value}
              variant={tab === value ? "secondary" : "ghost"}
              size="sm"
              onClick={() => {
                setTab(value);
                setQuery("");
              }}
            >
              {value}
              <span className="text-[10px] text-muted-foreground">
                {value === "Members" ? members.length : invitations.length}
              </span>
            </Button>
          ))}
        </div>

        <SearchInput
          value={query}
          onChange={setQuery}
          placeholder={tab === "Members" ? "Search team members..." : "Search invitations..."}
        />
      </div>

      <Panel>
        {tab === "Members" ? (
          loading || organizationLoading ? (
            <div className="py-12 text-center text-sm text-muted-foreground">
              Loading team members...
            </div>
          ) : filtered.length ? (
            <div className="data-table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Team member</th>
                    <th>Role</th>
                    <th>Status</th>
                    <th>Joined</th>
                    <th>
                      <span className="sr-only">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((member, i) => (
                    <tr key={member.id}>
                      <td>
                        <div className="table-person">
                          <Avatar name={member.name} tone={i} />
                          <span>
                            {member.name}
                            {member.profile_id === currentUserId && (
                              <span className="ml-2 text-[10px] font-normal text-muted-foreground">
                                You
                              </span>
                            )}
                            <small>{member.email}</small>
                          </span>
                        </div>
                      </td>
                      <td>
                        <Status value={member.role} />
                      </td>
                      <td>
                        <Status value={member.status} />
                      </td>
                      <td className="text-muted-foreground">{formatDate(member.joined_at)}</td>
                      <td>
                        {admin && member.profile_id !== currentUserId && (
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button
                                variant="ghost"
                                size="icon"
                                aria-label={`Actions for ${member.name}`}
                                disabled={!admin || savingMemberId === member.id}
                              >
                                <MoreHorizontal />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuItem
                                disabled={!admin || savingMemberId === member.id}
                                onClick={() => void changeMemberRole(member)}
                              >
                                <ShieldCheck />
                                Make {member.role === "Admin" ? "Member" : "Admin"}
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                className="text-destructive"
                                disabled={!admin}
                                onClick={() => setRemove(member)}
                              >
                                <Trash2 />
                                Remove member
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyState
              title={query ? "No matching members" : "Just you, for now"}
              description={
                query
                  ? "Try a different name or email."
                  : "Invite a teammate to start working together."
              }
            >
              {admin && (
                <Button onClick={() => setInvite(true)}>
                  <UserPlus />
                  Invite member
                </Button>
              )}
            </EmptyState>
          )
        ) : invitationsLoading ? (
          <div className="py-12 text-center text-sm text-muted-foreground">
            Loading invitations...
          </div>
        ) : filteredInvitations.length ? (
          <div className="data-table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Email address</th>
                  <th>Role</th>
                  <th>Status</th>
                  <th>
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {filteredInvitations.map((item) => (
                  <tr key={item.id}>
                    <td>{item.email}</td>
                    <td>
                      <Status value={item.role === "admin" ? "Admin" : "Member"} />
                    </td>
                    <td>
                      <Status value={item.status.charAt(0).toUpperCase() + item.status.slice(1)} />
                    </td>
                    <td>
                      {admin && item.status === "pending" && (
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-destructive"
                          disabled={!admin || revokingInvitationId === item.id}
                          onClick={() => void cancelInvitation(item)}
                        >
                          {revokingInvitationId === item.id ? "Cancelling..." : "Cancel invitation"}
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState
            icon={<Mail />}
            title={query ? "No matching invitations" : "No pending invitations"}
            description={
              query ? "Try a different email address." : "Your invitation list is all caught up."
            }
          >
            {admin && (
              <Button variant="outline" onClick={() => setInvite(true)}>
                <UserPlus />
                Invite a teammate
              </Button>
            )}
          </EmptyState>
        )}

        <div className="table-footer">
          <span>
            {tab === "Members" ? members.length : invitations.length} {tab.toLowerCase()} in{" "}
            {organizationName}
          </span>
          <span className="flex items-center gap-1.5">
            <ShieldCheck className="size-3" />
            Organization workspace
          </span>
        </div>
      </Panel>

      {/* Original invitation dialog UI */}
      <Dialog open={invite} onOpenChange={setInvite}>
        <DialogContent className="w-[calc(100%-32px)] rounded-lg">
          <DialogTitle>Invite a team member</DialogTitle>
          <DialogDescription>
            Bring someone into your {organizationName} workspace.
          </DialogDescription>

          <form onSubmit={submit} className="space-y-5">
            <Field label="Email address" htmlFor="invite-email">
              <Input
                id="invite-email"
                type="email"
                required
                placeholder="colleague@company.com"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                disabled={saving}
              />
            </Field>

            <Field label="Organization role" htmlFor="invite-role">
              <Choice
                label="Invitation role"
                value={role}
                onChange={(value) => setRole(value as Role)}
                options={["Member", "Admin"]}
              />
            </Field>

            <div className="rounded-md bg-muted p-4 text-xs leading-relaxed text-muted-foreground">
              {role === "Admin"
                ? "Admins can manage organization settings, teammates, and invitations."
                : "Members can work with organization leads and private notes. They cannot manage the team."}
            </div>

            {error && (
              <p role="alert" className="form-error">
                {error}
              </p>
            )}

            <DialogFooter>
              <Button
                variant="outline"
                type="button"
                disabled={saving}
                onClick={() => setInvite(false)}
              >
                Cancel
              </Button>
              <LoadingButton loading={saving} disabled={!admin}>
                Send invitation
              </LoadingButton>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!remove}
        onOpenChange={(open) => {
          if (!open && !removing) setRemove(null);
        }}
        title="Remove team member?"
        description={`Remove ${
          remove?.name ?? "this teammate"
        } from the organization? They will immediately lose access to this organization's data.`}
        action={removing ? "Removing..." : "Remove member"}
        onConfirm={() => {
          void removeMember();
        }}
      />
    </>
  );
}
