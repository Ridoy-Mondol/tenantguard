"use client";

import { useCallback, useEffect, useState } from "react";
import { Users, ShieldCheck, MoreHorizontal, Trash2, Mail, UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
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
  SearchInput,
  ConfirmDialog,
  EmptyState,
  LoadingButton,
  formatDate,
  Choice,
} from "./shared";
import { createClient } from "@/lib/supabase/client";
import { useOrganization } from "./organization-store";

type TeamRole = "Admin" | "Member";

interface TeamMember {
  id: string;
  organization_id: string;
  profile_id: string;
  name: string;
  email: string;
  role: TeamRole;
  status: "Active";
  joined_at: string;
}

export function TeamPage() {
  const [supabase] = useState(() => createClient());

  const {
    currentOrganization,
    currentOrganizationId,
    currentRole,
    loading: organizationLoading,
  } = useOrganization();

  const [members, setMembers] = useState<TeamMember[]>([]);
  const [previewRole, setPreviewRole] = useState<TeamRole | null>(null);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [tab, setTab] = useState("Members");
  const [remove, setRemove] = useState<TeamMember | null>(null);
  const [savingMemberId, setSavingMemberId] = useState<string | null>(null);
  const [removing, setRemoving] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  const displayedRole = previewRole ?? currentRole;
  const admin = displayedRole === "Admin";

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
        setLoading(false);
        return;
      }

      setCurrentUserId(user.id);

      const { data: memberships, error: membersError } = await supabase
        .from("organization_members")
        .select("id, organization_id, user_id, role, joined_at")
        .eq("organization_id", currentOrganizationId)
        .order("joined_at", { ascending: true });

      if (!active) return;

      if (membersError) {
        console.error("Failed to fetch team members:", membersError);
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
          console.error("Failed to fetch team profiles:", profilesError);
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
      console.error("Failed to change member role:", roleError);
      setError(roleError.message || "Unable to change this member's role.");
      setSavingMemberId(null);
      return;
    }

    setSavingMemberId(null);
    setRefreshKey((value) => value + 1);
  }

  async function removeMember() {
    if (!remove || !currentOrganizationId || !admin) return;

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
      console.error("Failed to remove team member:", removeError);
      setError(
        removeError?.message ||
          "Unable to remove this member. Check your permissions and try again.",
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

  const adminCount = members.filter((member) => member.role === "Admin").length;

  return (
    <>
      <PageHeading
        title="Team members"
        description={`Good things happen together. Manage your ${
          currentOrganization?.name ?? "organization"
        } team.`}
      >
        {admin && (
          <Button
            onClick={() => {
              setError(
                "Team invitations are not available yet. The secure invitation flow is coming next.",
              );
            }}
          >
            <UserPlus />
            Invite member
          </Button>
        )}
      </PageHeading>

      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
          <span>Preview role</span>
          <Choice
            value={previewRole ?? currentRole ?? "Member"}
            label="Preview role"
            onChange={(value) => setPreviewRole(value as TeamRole)}
            options={["Admin", "Member"]}
            className="w-28 bg-card"
          />
        </div>

        {previewRole && (
          <Button variant="ghost" size="sm" onClick={() => setPreviewRole(null)}>
            Reset preview
          </Button>
        )}
      </div>

      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <Metric
          label="Total members"
          value={members.length}
          icon={<Users />}
          detail="Active in this organization"
        />
        <Metric
          label="Administrators"
          value={adminCount}
          icon={<ShieldCheck />}
          detail="Manage members and roles"
        />
        <Metric
          label="Pending invitations"
          value={0}
          icon={<Mail />}
          detail="Invitation flow not connected yet"
        />
      </div>

      {!admin && (
        <div className="mb-5 sample-notice">
          <ShieldCheck className="size-4" />
          Member view · Only organization admins can manage team roles and members.
        </div>
      )}

      {error && (
        <div role="alert" className="form-error mb-5">
          {error}
        </div>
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
                {value === "Members" ? members.length : 0}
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
                        {admin &&
                          member.profile_id !== currentUserId &&
                          (member.role === "Member" || member.role === "Admin") && (
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  aria-label={`Actions for ${member.name}`}
                                  disabled={savingMemberId === member.id}
                                >
                                  <MoreHorizontal />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end">
                                <DropdownMenuItem
                                  disabled={savingMemberId === member.id}
                                  onClick={() => void changeMemberRole(member)}
                                >
                                  <ShieldCheck />
                                  Make {member.role === "Admin" ? "Member" : "Admin"}
                                </DropdownMenuItem>

                                {member.role === "Member" && (
                                  <DropdownMenuItem
                                    className="text-destructive"
                                    onClick={() => setRemove(member)}
                                  >
                                    <Trash2 />
                                    Remove member
                                  </DropdownMenuItem>
                                )}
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
              title={query ? "No matching members" : "No team members found"}
              description={
                query
                  ? "Try a different name or email."
                  : "There are no members in this organization."
              }
            />
          )
        ) : (
          <EmptyState
            icon={<Mail />}
            title="Invitations are not connected yet"
            description="Team invitations will be available after the secure invitation flow is implemented."
          />
        )}

        <div className="table-footer">
          <span>
            {tab === "Members" ? members.length : 0} {tab.toLowerCase()} in{" "}
            {currentOrganization?.name ?? "this organization"}
          </span>
          <span className="flex items-center gap-1.5">
            <ShieldCheck className="size-3" />
            Live organization data
          </span>
        </div>
      </Panel>

      <ConfirmDialog
        open={!!remove}
        onOpenChange={(open) => {
          if (!open && !removing) setRemove(null);
        }}
        title="Remove team member?"
        description={`Remove ${
          remove?.name ?? "this teammate"
        } from this organization? They will immediately lose access to this organization's data.`}
        action={removing ? "Removing..." : "Remove member"}
        onConfirm={() => {
          void removeMember();
        }}
      />
    </>
  );
}
