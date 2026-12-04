"use client";

import { useState, type FormEvent } from "react";
import {
  UserPlus,
  Users,
  ShieldCheck,
  MoreHorizontal,
  Trash2,
  Mail,
  Clock,
  Check,
  Crown,
} from "lucide-react";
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
  SampleNotice,
  LoadingButton,
  formatDate,
} from "./shared";
import { useDemo } from "./demo-store";
import { canManageMembers, type Role, type OrganizationMember } from "./types";
export function TeamPage() {
  const demo = useDemo();
  const [query, setQuery] = useState("");
  const [invite, setInvite] = useState(false);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<Role>("Member");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [remove, setRemove] = useState<OrganizationMember | null>(null);
  const [tab, setTab] = useState("Members");
  const admin = canManageMembers(demo.role);
  const members = demo.members.filter((member) => member.organization_id === demo.organizationId);
  const invites = demo.invitations.filter((item) => item.organization_id === demo.organizationId);
  const filtered = members.filter((member) =>
    `${member.name} ${member.email}`.toLowerCase().includes(query.toLowerCase()),
  );
  async function submit(e: FormEvent) {
    e.preventDefault();
    setError("");
    if (
      members.some((member) => member.email.toLowerCase() === email.toLowerCase()) ||
      invites.some((item) => item.email.toLowerCase() === email.toLowerCase())
    ) {
      setError("This email is already a member or has a pending invitation.");
      return;
    }
    setSaving(true);
    await new Promise((resolve) => setTimeout(resolve, 350));
    demo.inviteMember(email.trim(), role);
    setSaving(false);
    setInvite(false);
    setEmail("");
    setTab("Invitations");
  }
  return (
    <>
      <PageHeading
        title="Team members"
        description={`Good things happen together. Manage your ${demo.organization.name} team.`}
      >
        {admin && (
          <Button onClick={() => setInvite(true)}>
            <UserPlus />
            Invite member
          </Button>
        )}
      </PageHeading>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <SampleNotice />
        <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
          <span>Preview role</span>
          <Choice
            value={demo.role}
            label="Preview role"
            onChange={(value) => demo.setRole(value as Role)}
            options={["Admin", "Member"]}
            className="w-28 bg-card"
          />
        </div>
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
          value={members.filter((m) => m.role === "Admin").length}
          icon={<ShieldCheck />}
          detail="Manage members and invitations"
        />
        <Metric
          label="Pending invitations"
          value={invites.length}
          icon={<Mail />}
          detail="Sample only · no emails sent"
        />
      </div>
      {!admin && (
        <div className="mb-5 sample-notice">
          <ShieldCheck className="size-4" />
          Member view · Only organization admins can invite, remove, or change roles.
        </div>
      )}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex gap-1 rounded-md border bg-card p-1">
          {["Members", "Invitations"].map((value) => (
            <Button
              key={value}
              variant={tab === value ? "secondary" : "ghost"}
              size="sm"
              onClick={() => setTab(value)}
            >
              {value}
              <span className="text-[10px] text-muted-foreground">
                {value === "Members" ? members.length : invites.length}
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
          filtered.length ? (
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
                            {member.profile_id === demo.profile.id && (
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
                        {admin && member.profile_id !== demo.profile.id && (
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button
                                variant="ghost"
                                size="icon"
                                aria-label={`Actions for ${member.name}`}
                              >
                                <MoreHorizontal />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuItem
                                onClick={() =>
                                  demo.changeRole(
                                    member.id,
                                    member.role === "Admin" ? "Member" : "Admin",
                                  )
                                }
                              >
                                <ShieldCheck />
                                Make {member.role === "Admin" ? "Member" : "Admin"}
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                className="text-destructive"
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
        ) : invites.filter((item) => item.email.toLowerCase().includes(query.toLowerCase()))
            .length ? (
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
                {invites
                  .filter((item) => item.email.toLowerCase().includes(query.toLowerCase()))
                  .map((item) => (
                    <tr key={item.id}>
                      <td>{item.email}</td>
                      <td>
                        <Status value={item.role} />
                      </td>
                      <td>
                        <Status value={item.status} />
                      </td>
                      <td>
                        {admin && (
                          <Button
                            variant="ghost"
                            size="sm"
                            className="text-destructive"
                            onClick={() => demo.cancelInvitation(item.id)}
                          >
                            Cancel invitation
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
            title="No pending invitations"
            description="Your invitation list is all caught up."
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
            {tab === "Members" ? members.length : invites.length} {tab.toLowerCase()} in{" "}
            {demo.organization.name}
          </span>
          <span className="flex items-center gap-1.5">
            <ShieldCheck className="size-3" />
            Organization-scoped sample data
          </span>
        </div>
      </Panel>
      <Dialog open={invite} onOpenChange={setInvite}>
        <DialogContent className="w-[calc(100%-32px)] rounded-lg">
          <DialogTitle>Invite a team member</DialogTitle>
          <DialogDescription>
            Bring someone into your {demo.organization.name} workspace.
          </DialogDescription>
          <form onSubmit={submit} className="space-y-5">
            <Field label="Email address" htmlFor="invite-email">
              <Input
                id="invite-email"
                type="email"
                required
                placeholder="colleague@company.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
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
            <SampleNotice>
              No invitation email will be sent. This only creates a sample invitation.
            </SampleNotice>
            <DialogFooter>
              <Button variant="outline" type="button" onClick={() => setInvite(false)}>
                Cancel
              </Button>
              <LoadingButton loading={saving}>Add sample invitation</LoadingButton>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
      <ConfirmDialog
        open={!!remove}
        onOpenChange={(open) => {
          if (!open) setRemove(null);
        }}
        title="Remove team member?"
        description={`Remove ${remove?.name ?? "this teammate"} from the sample organization? In the connected application, removed members should immediately lose organization access.`}
        action="Remove member"
        onConfirm={() => {
          if (remove) demo.removeMember(remove.id);
        }}
      />
    </>
  );
}
