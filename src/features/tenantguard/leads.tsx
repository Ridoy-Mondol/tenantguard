"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import {
  Plus,
  Download,
  MoreHorizontal,
  Pencil,
  Trash2,
  ArrowLeft,
  Mail,
  Building2,
  CalendarDays,
  LockKeyhole,
  MessageSquare,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Loader2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Avatar,
  Status,
  PageHeading,
  Panel,
  SearchInput,
  Choice,
  EmptyState,
  ConfirmDialog,
  Field,
  formatDate,
  LoadingButton,
} from "./shared";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { useOrganization } from "./organization-store";
import { useDemo } from "./demo-store";
import {
  leadStatuses,
  selectOrganizationLeads,
  selectLeadNotes,
  type Lead,
  type LeadStatus,
  LeadNoteRecord,
  type LeadNote,
} from "./types";

export function LeadsTable({
  leads,
  compact = false,
  onLeadDeleted,
}: {
  leads: Lead[];
  compact?: boolean;
  onLeadDeleted?: (leadId: string) => void;
}) {
  const router = useRouter();
  const { currentOrganizationId } = useOrganization();

  const [supabase] = useState(() => createClient());
  const [leadToDelete, setLeadToDelete] = useState<Lead | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  async function handleDeleteLead() {
    if (!leadToDelete || !currentOrganizationId) {
      toast.error("Unable to delete this lead.");
      return;
    }

    setDeletingId(leadToDelete.id);

    const { data, error } = await supabase
      .from("leads")
      .delete()
      .eq("id", leadToDelete.id)
      .eq("organization_id", currentOrganizationId)
      .select("id")
      .maybeSingle();

    if (error) {
      toast.error(error.message || "Failed to delete lead.");
      setDeletingId(null);
      return;
    }

    if (!data) {
      toast.error("Lead could not be deleted. You may not have permission.");
      setDeletingId(null);
      return;
    }

    onLeadDeleted?.(leadToDelete.id);

    toast.success("Lead deleted successfully.");
    setLeadToDelete(null);
    setDeletingId(null);

    if (!onLeadDeleted) {
      router.refresh();
    }
  }

  return (
    <>
      <div className="data-table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th>Name</th>
              {!compact && <th>Email address</th>}
              <th>Company</th>
              <th>Status</th>
              <th>Created</th>
              <th>
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>

          <tbody>
            {leads.map((lead, index) => (
              <tr key={lead.id}>
                <td>
                  <Link href={`/leads/${lead.id}`} className="table-person">
                    <Avatar name={lead.name} tone={index} />
                    <span>
                      {lead.name}
                      {compact && <small>{lead.email}</small>}
                    </span>
                  </Link>
                </td>

                {!compact && <td className="text-muted-foreground">{lead.email}</td>}

                <td className="text-muted-foreground">{lead.company}</td>

                <td>
                  <Status value={lead.status} />
                </td>

                <td className="text-muted-foreground">
                  {formatDate(lead.created_at).replace(", 2026", "")}
                </td>

                <td>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="size-7"
                        aria-label={`Actions for ${lead.name}`}
                      >
                        <MoreHorizontal />
                      </Button>
                    </DropdownMenuTrigger>

                    <DropdownMenuContent align="end">
                      <DropdownMenuItem asChild>
                        <Link href={`/leads/${lead.id}`}>
                          <ArrowUpRight />
                          View lead
                        </Link>
                      </DropdownMenuItem>

                      <DropdownMenuItem asChild>
                        <Link href={`/leads/${lead.id}/edit`}>
                          <Pencil />
                          Edit lead
                        </Link>
                      </DropdownMenuItem>

                      <DropdownMenuItem
                        onSelect={() => setLeadToDelete(lead)}
                        className="text-destructive focus:text-destructive"
                      >
                        <Trash2 />
                        Delete lead
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Dialog
        open={Boolean(leadToDelete)}
        onOpenChange={(open) => {
          if (!open && !deletingId) {
            setLeadToDelete(null);
          }
        }}
      >
        <DialogContent>
          <DialogTitle>Delete lead?</DialogTitle>

          <DialogDescription>
            Are you sure you want to delete <strong>{leadToDelete?.name}</strong> and its associated
            notes?
          </DialogDescription>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setLeadToDelete(null)}
              disabled={Boolean(deletingId)}
            >
              Cancel
            </Button>

            <Button variant="destructive" onClick={handleDeleteLead} disabled={Boolean(deletingId)}>
              {deletingId ? (
                <>
                  <Loader2 className="animate-spin" />
                  Deleting...
                </>
              ) : (
                <>
                  <Trash2 />
                  Delete lead
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

export function exportLeads(leads: Lead[], organizationName: string) {
  const quote = (value: string) => `"${value.replaceAll('"', '""')}"`;

  const csv = [
    "Name,Email,Company,Status,Created",
    ...leads.map((lead) =>
      [lead.name, lead.email, lead.company, lead.status, lead.created_at]
        .map((value) => quote(value ?? ""))
        .join(","),
    ),
  ].join("\n");

  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8;" }));

  const a = document.createElement("a");
  a.href = url;

  const safeOrganizationName = organizationName
    .trim()
    .replace(/[^a-z0-9]+/gi, "-")
    .replace(/^-|-$/g, "")
    .toLowerCase();

  a.download = `tenantguard-${safeOrganizationName}-leads.csv`;

  a.click();
  URL.revokeObjectURL(url);
}

export function LeadsPage() {
  const supabase = useMemo(() => createClient(), []);

  const {
    currentOrganizationId,
    currentOrganization,
    loading: organizationLoading,
  } = useOrganization();

  const [leads, setLeads] = useState<Lead[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("All statuses");
  const [page, setPage] = useState(1);
  const [count, setCount] = useState("10 per page");

  useEffect(() => {
    let active = true;

    async function fetchLeads() {
      if (organizationLoading) return;

      if (!currentOrganizationId) {
        setLeads([]);
        setLoading(false);
        return;
      }

      setLoading(true);
      setError("");

      const { data, error: fetchError } = await supabase
        .from("leads")
        .select("id, organization_id, name, email, company, status, created_at")
        .eq("organization_id", currentOrganizationId)
        .order("created_at", { ascending: false });

      if (!active) return;

      if (fetchError) {
        console.error("Failed to fetch leads:", fetchError);
        setError("Unable to load leads. Please try again.");
        setLeads([]);
        setLoading(false);
        return;
      }

      const formattedLeads: Lead[] = (data ?? []).map((lead) => ({
        id: lead.id,
        organization_id: lead.organization_id,
        name: lead.name,
        email: lead.email ?? "",
        company: lead.company ?? "",
        status: (lead.status.charAt(0).toUpperCase() + lead.status.slice(1)) as LeadStatus,
        created_at: lead.created_at,
      }));

      setLeads(formattedLeads);
      setLoading(false);
    }

    void fetchLeads();

    return () => {
      active = false;
    };
  }, [supabase, currentOrganizationId, organizationLoading]);

  const filtered = leads.filter(
    (lead) =>
      `${lead.name} ${lead.email} ${lead.company}`.toLowerCase().includes(query.toLowerCase()) &&
      (status === "All statuses" || lead.status === status),
  );

  const perPage = parseInt(count);
  const pageCount = Math.max(1, Math.ceil(filtered.length / perPage));
  const safePage = Math.min(page, pageCount);

  if (organizationLoading || loading) {
    return (
      <>
        <PageHeading title="Leads" description="Every relationship starts with a conversation." />
        <Panel>
          <p className="p-6 text-sm text-muted-foreground">Loading leads...</p>
        </Panel>
      </>
    );
  }

  if (!currentOrganizationId) {
    return (
      <>
        <PageHeading title="Leads" description="Every relationship starts with a conversation." />
        <Panel>
          <EmptyState
            title="No organization selected"
            description="Select an organization to view its leads."
          />
        </Panel>
      </>
    );
  }

  return (
    <>
      <PageHeading title="Leads" description="Every relationship starts with a conversation.">
        <Button
          variant="outline"
          onClick={() => exportLeads(filtered, currentOrganization?.name ?? "organization")}
          disabled={!filtered.length}
        >
          <Download />
          Export
        </Button>

        <Button asChild>
          <Link href="/leads/new">
            <Plus />
            Add lead
          </Link>
        </Button>
      </PageHeading>

      {error && (
        <div
          role="alert"
          className="mb-5 rounded-md border border-destructive/30 p-4 text-sm text-destructive"
        >
          {error}
        </div>
      )}

      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <SearchInput
          value={query}
          onChange={(value) => {
            setQuery(value);
            setPage(1);
          }}
        />

        <div className="flex items-center gap-3">
          <Choice
            label="Filter lead status"
            value={status}
            onChange={(value) => {
              setStatus(value);
              setPage(1);
            }}
            options={["All statuses", ...leadStatuses]}
            className="h-10 w-40 bg-card"
          />

          <span className="text-xs text-muted-foreground">{filtered.length} leads</span>
        </div>
      </div>

      <Panel>
        {filtered.length ? (
          <LeadsTable
            leads={filtered.slice((safePage - 1) * perPage, safePage * perPage)}
            onLeadDeleted={(leadId) => {
              setLeads((current) => current.filter((lead) => lead.id !== leadId));
            }}
          />
        ) : (
          <EmptyState
            title={
              error
                ? "Unable to display leads"
                : leads.length
                  ? "No matching leads"
                  : "Your next relationship starts here"
            }
            description={
              error
                ? "Please try again later."
                : leads.length
                  ? "Try a different name, company, or status."
                  : "There are no leads in this organization yet."
            }
          >
            {!error && (
              <Button asChild>
                <Link href="/leads/new">
                  <Plus />
                  Add lead
                </Link>
              </Button>
            )}
          </EmptyState>
        )}

        <div className="table-footer">
          <span>
            {filtered.length
              ? `${(safePage - 1) * perPage + 1}–${Math.min(
                  safePage * perPage,
                  filtered.length,
                )} of ${filtered.length}`
              : "0"}{" "}
            leads
          </span>

          <div className="flex items-center gap-2">
            <Choice
              label="Rows per page"
              value={count}
              onChange={(value) => {
                setCount(value);
                setPage(1);
              }}
              options={["5 per page", "10 per page"]}
              className="hidden w-32 sm:flex"
            />

            <Button
              variant="outline"
              size="icon"
              aria-label="Previous page"
              disabled={safePage <= 1}
              onClick={() => setPage(safePage - 1)}
            >
              <ChevronLeft />
            </Button>

            <span>
              {safePage} / {pageCount}
            </span>

            <Button
              variant="outline"
              size="icon"
              aria-label="Next page"
              disabled={safePage >= pageCount}
              onClick={() => setPage(safePage + 1)}
            >
              <ChevronRight />
            </Button>
          </div>
        </div>
      </Panel>
    </>
  );
}

export function LeadFormPage({ leadId }: { leadId?: string }) {
  const router = useRouter();

  const {
    currentOrganization,
    currentOrganizationId,
    currentRole,
    loading: organizationLoading,
  } = useOrganization();

  const [supabase] = useState(() => createClient());

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [company, setCompany] = useState("");
  const [status, setStatus] = useState<LeadStatus>("New");

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [loadingLead, setLoadingLead] = useState(Boolean(leadId));
  const [leadNotFound, setLeadNotFound] = useState(false);

  // Load the existing lead when editing.
  useEffect(() => {
    let active = true;

    async function fetchLead() {
      if (organizationLoading) return;

      if (!leadId) {
        setLoadingLead(false);
        return;
      }

      if (!currentOrganizationId) {
        setLoadingLead(false);
        setLeadNotFound(true);
        return;
      }

      setLoadingLead(true);
      setError("");

      const { data, error: fetchError } = await supabase
        .from("leads")
        .select("id, name, email, company, status")
        .eq("id", leadId)
        .eq("organization_id", currentOrganizationId)
        .maybeSingle();

      if (!active) return;

      if (fetchError) {
        console.error("Failed to fetch lead:", fetchError);
        setError("Unable to load this lead. Please try again.");
        setLoadingLead(false);
        return;
      }

      if (!data) {
        setLeadNotFound(true);
        setLoadingLead(false);
        return;
      }

      setName(data.name);
      setEmail(data.email ?? "");
      setCompany(data.company ?? "");
      setStatus((data.status.charAt(0).toUpperCase() + data.status.slice(1)) as LeadStatus);

      setLoadingLead(false);
    }

    void fetchLead();

    return () => {
      active = false;
    };
  }, [leadId, currentOrganizationId, organizationLoading, supabase]);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");

    if (!currentOrganizationId || !currentOrganization) {
      setError("Please select an organization before saving a lead.");
      return;
    }

    if (currentRole !== "Admin" && currentRole !== "Member") {
      setError("You don't have permission to manage leads in this organization.");
      return;
    }

    const normalizedEmail = email.trim().toLowerCase();

    setSaving(true);

    try {
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError || !user) {
        router.replace("/login");
        return;
      }

      // Check for duplicate email addresses in this organization.
      let duplicateQuery = supabase
        .from("leads")
        .select("id")
        .eq("organization_id", currentOrganizationId)
        .ilike("email", normalizedEmail);

      // When editing, exclude the current lead from the duplicate check.
      if (leadId) {
        duplicateQuery = duplicateQuery.neq("id", leadId);
      }

      const { data: existingLead, error: duplicateCheckError } = await duplicateQuery
        .limit(1)
        .maybeSingle();

      if (duplicateCheckError) {
        throw new Error("Unable to validate the lead email. Please try again.");
      }

      if (existingLead) {
        setError("A lead with this email address already exists in this organization.");
        return;
      }

      const leadData = {
        name: name.trim(),
        email: normalizedEmail,
        company: company.trim(),
        status: status.toLowerCase() as "new" | "contacted" | "qualified" | "converted" | "lost",
        updated_by: user.id,
      };

      if (leadId) {
        // Update the existing lead.
        const { data, error: updateError } = await supabase
          .from("leads")
          .update(leadData)
          .eq("id", leadId)
          .eq("organization_id", currentOrganizationId)
          .select("id")
          .maybeSingle();

        if (updateError) {
          console.error("Lead update failed:", updateError);

          if (updateError.code === "42501") {
            throw new Error("You don't have permission to update this lead.");
          }

          throw new Error("Unable to update the lead. Please try again.");
        }

        if (!data) {
          throw new Error(
            "Lead could not be updated. It may have been deleted or you may not have permission.",
          );
        }

        toast.success("Lead updated successfully.");

        router.push(`/leads/${leadId}`);
        router.refresh();
      } else {
        // Create a new lead.
        const { error: insertError } = await supabase.from("leads").insert({
          organization_id: currentOrganizationId,
          ...leadData,
          created_by: user.id,
        });

        if (insertError) {
          console.error("Lead creation failed:", insertError);

          if (insertError.code === "23505") {
            throw new Error("A lead with this email address already exists in this organization.");
          }

          if (insertError.code === "42501") {
            throw new Error("You don't have permission to add a lead to this organization.");
          }

          throw new Error("Unable to create the lead. Please try again.");
        }

        toast.success("Lead created successfully.");

        router.push("/leads");
        router.refresh();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  if (organizationLoading || loadingLead) {
    return (
      <Panel>
        <p className="p-6 text-sm text-muted-foreground">
          {organizationLoading ? "Loading organization..." : "Loading lead..."}
        </p>
      </Panel>
    );
  }

  if (!currentOrganizationId || !currentOrganization) {
    return (
      <Panel>
        <EmptyState
          title="No organization selected"
          description="Select an organization before managing leads."
        />
      </Panel>
    );
  }

  if (leadNotFound) {
    return (
      <Panel>
        <EmptyState
          title="Lead not found"
          description="This lead may have been deleted or you may not have access to it."
        >
          <Button variant="outline" asChild>
            <Link href="/leads">
              <ArrowLeft />
              Back to leads
            </Link>
          </Button>
        </EmptyState>
      </Panel>
    );
  }

  const isEditing = Boolean(leadId);

  return (
    <>
      <Link href="/leads" className="mb-5 flex items-center gap-2 text-xs text-muted-foreground">
        <ArrowLeft className="size-3.5" />
        Back to leads
      </Link>

      <PageHeading
        title={isEditing ? "Edit lead" : "Add a new lead"}
        description={
          isEditing
            ? `Update lead information in ${currentOrganization.name}.`
            : `Build your pipeline in ${currentOrganization.name}.`
        }
      />

      <div className="max-w-3xl">
        <Panel
          title="Lead information"
          description="A few details to start a meaningful relationship."
        >
          <form onSubmit={submit} className="p-6">
            <div className="form-grid">
              <Field label="Full name" htmlFor="lead-name">
                <Input
                  id="lead-name"
                  required
                  maxLength={100}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Jamie Parker"
                />
              </Field>

              <Field label="Email address" htmlFor="lead-email">
                <Input
                  id="lead-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="jamie@company.com"
                />
              </Field>

              <Field label="Company" htmlFor="lead-company">
                <Input
                  id="lead-company"
                  required
                  maxLength={100}
                  value={company}
                  onChange={(e) => setCompany(e.target.value)}
                  placeholder="Company name"
                />
              </Field>

              <Field label="Status" htmlFor="lead-status">
                <Choice
                  label="Lead status"
                  value={status}
                  onChange={(value) => {
                    if (leadStatuses.includes(value as LeadStatus)) {
                      setStatus(value as LeadStatus);
                    }
                  }}
                  options={leadStatuses}
                />
              </Field>
            </div>

            {error && (
              <p role="alert" className="mt-4 text-sm text-destructive">
                {error}
              </p>
            )}

            <div className="form-actions">
              <Button variant="outline" asChild>
                <Link href="/leads">Cancel</Link>
              </Button>

              <LoadingButton loading={saving}>
                {isEditing ? "Save changes" : "Add lead"}
              </LoadingButton>
            </div>
          </form>
        </Panel>
      </div>
    </>
  );
}

function MissingLead() {
  return (
    <Panel>
      <EmptyState
        title="Lead not found"
        description="This lead is unavailable in the selected  organization."
      >
        <Button asChild variant="outline">
          <Link href="/leads">
            <ArrowLeft />
            Back to leads
          </Link>
        </Button>
      </EmptyState>
    </Panel>
  );
}

export function LeadDetailPage({ leadId }: { leadId: string }) {
  const router = useRouter();
  const {
    currentOrganization,
    currentOrganizationId,
    currentRole,
    loading: organizationLoading,
  } = useOrganization();

  const [supabase] = useState(() => createClient());

  const [lead, setLead] = useState<Lead | null>(null);
  const [notes, setNotes] = useState<LeadNoteRecord[]>([]);
  const [userId, setUserId] = useState<string | null>(null);

  const [pageLoading, setPageLoading] = useState(true);
  const [pageError, setPageError] = useState("");

  const [draft, setDraft] = useState("");
  const [editing, setEditing] = useState<LeadNoteRecord | null>(null);
  const [editText, setEditText] = useState("");
  const [deleteNote, setDeleteNote] = useState<LeadNoteRecord | null>(null);
  const [remove, setRemove] = useState(false);

  const [savingNote, setSavingNote] = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);
  const [deletingNote, setDeletingNote] = useState(false);
  const [deletingLead, setDeletingLead] = useState(false);

  async function fetchNotes(organizationId: string) {
    const { data, error } = await supabase
      .from("lead_notes")
      .select(
        "id, organization_id, lead_id, content, visibility, created_by, updated_at, created_at",
      )
      .eq("organization_id", organizationId)
      .eq("lead_id", leadId)
      .order("created_at", { ascending: false });

    if (error) throw error;

    const noteRows = data ?? [];
    const authorIds = [
      ...new Set(noteRows.map((note) => note.created_by).filter((id): id is string => Boolean(id))),
    ];

    let profileMap = new Map<string, string>();

    if (authorIds.length > 0) {
      const { data: profiles, error: profileError } = await supabase
        .from("profiles")
        .select("id, full_name")
        .in("id", authorIds);

      if (profileError) throw profileError;

      profileMap = new Map(
        (profiles ?? []).map((profile) => [profile.id, profile.full_name || "Team member"]),
      );
    }

    setNotes(
      noteRows.map((note) => ({
        ...note,
        author_name: note.created_by
          ? (profileMap.get(note.created_by) ?? "Former member")
          : "Former member",
      })),
    );
  }

  useEffect(() => {
    if (organizationLoading) return;

    if (!currentOrganizationId) {
      setPageLoading(false);
      setLead(null);
      setNotes([]);
      return;
    }

    let cancelled = false;

    async function loadData() {
      setPageLoading(true);
      setPageError("");

      try {
        const {
          data: { user },
          error: authError,
        } = await supabase.auth.getUser();

        if (authError) throw authError;

        if (!user) {
          throw new Error("Your session has expired. Please sign in again.");
        }

        const { data: leadData, error: leadError } = await supabase
          .from("leads")
          .select("id, organization_id, name, email, company, status, created_at")
          .eq("id", leadId)
          .eq("organization_id", currentOrganizationId)
          .maybeSingle();

        if (leadError) throw leadError;

        if (cancelled) return;

        if (!leadData) {
          setLead(null);
          setNotes([]);
          setUserId(user.id);
          return;
        }

        const formattedStatus = leadData.status.charAt(0).toUpperCase() + leadData.status.slice(1);

        setLead({
          id: leadData.id,
          organization_id: leadData.organization_id,
          name: leadData.name,
          email: leadData.email ?? "",
          company: leadData.company ?? "",
          status: formattedStatus as LeadStatus,
          created_at: leadData.created_at,
        });

        setUserId(user.id);

        const { data: noteRows, error: notesError } = await supabase
          .from("lead_notes")
          .select(
            "id, organization_id, lead_id, content, visibility, created_by, updated_at, created_at",
          )
          .eq("organization_id", currentOrganizationId)
          .eq("lead_id", leadId)
          .order("created_at", { ascending: false });

        if (notesError) throw notesError;

        const authorIds = [
          ...new Set(
            (noteRows ?? [])
              .map((note) => note.created_by)
              .filter((id): id is string => Boolean(id)),
          ),
        ];

        let profileMap = new Map<string, string>();

        if (authorIds.length > 0) {
          const { data: profiles, error: profileError } = await supabase
            .from("profiles")
            .select("id, full_name")
            .in("id", authorIds);

          if (profileError) throw profileError;

          profileMap = new Map(
            (profiles ?? []).map((profile) => [profile.id, profile.full_name || "Team member"]),
          );
        }

        if (cancelled) return;

        setNotes(
          (noteRows ?? []).map((note) => ({
            ...note,
            author_name: note.created_by
              ? (profileMap.get(note.created_by) ?? "Former member")
              : "Former member",
          })),
        );
      } catch (error) {
        if (cancelled) return;

        setPageError(
          error instanceof Error ? error.message : "Unable to load this lead. Please try again.",
        );
      } finally {
        if (!cancelled) setPageLoading(false);
      }
    }

    loadData();

    return () => {
      cancelled = true;
    };
  }, [leadId, currentOrganizationId, organizationLoading, supabase]);

  async function addNote(e: FormEvent) {
    e.preventDefault();

    const content = draft.trim();

    if (!content || !currentOrganizationId || !userId) return;

    setSavingNote(true);

    try {
      const { error } = await supabase.from("lead_notes").insert({
        organization_id: currentOrganizationId,
        lead_id: leadId,
        content,
        visibility: "organization",
        created_by: userId,
      });

      if (error) throw error;

      await fetchNotes(currentOrganizationId);
      setDraft("");

      toast.success("Note added successfully.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to add note.");
    } finally {
      setSavingNote(false);
    }
  }

  async function updateNote(e: FormEvent) {
    e.preventDefault();

    if (!editing || !editText.trim() || !currentOrganizationId) return;

    setSavingEdit(true);

    try {
      const { error } = await supabase
        .from("lead_notes")
        .update({
          content: editText.trim(),
          updated_at: new Date().toISOString(),
        })
        .eq("id", editing.id)
        .eq("organization_id", currentOrganizationId)
        .eq("lead_id", leadId);

      if (error) throw error;

      await fetchNotes(currentOrganizationId);

      setEditing(null);
      setEditText("");

      toast.success("Note updated successfully.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to update note.");
    } finally {
      setSavingEdit(false);
    }
  }

  async function removeNote() {
    if (!deleteNote || !currentOrganizationId) return;

    setDeletingNote(true);

    try {
      const { error } = await supabase
        .from("lead_notes")
        .delete()
        .eq("id", deleteNote.id)
        .eq("organization_id", currentOrganizationId)
        .eq("lead_id", leadId);

      if (error) throw error;

      await fetchNotes(currentOrganizationId);

      setDeleteNote(null);

      toast.success("Note deleted successfully.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to delete note.");
    } finally {
      setDeletingNote(false);
    }
  }

  async function removeLead() {
    if (!lead || !currentOrganizationId) return;

    setDeletingLead(true);

    try {
      const { error } = await supabase
        .from("leads")
        .delete()
        .eq("id", lead.id)
        .eq("organization_id", currentOrganizationId);

      if (error) throw error;

      toast.success("Lead deleted successfully.");

      router.push("/leads");
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to delete lead.");
      setDeletingLead(false);
    }
  }

  if (organizationLoading || pageLoading) {
    return (
      <div className="flex min-h-64 items-center justify-center">
        <p className="text-sm text-muted-foreground">Loading lead...</p>
      </div>
    );
  }

  if (pageError) {
    return (
      <Panel>
        <EmptyState title="Unable to load lead" description={pageError}>
          <Button variant="outline" onClick={() => router.refresh()}>
            Try again
          </Button>
        </EmptyState>
      </Panel>
    );
  }

  if (!lead) return <MissingLead />;

  return (
    <>
      <Link href="/leads" className="mb-5 flex items-center gap-2 text-xs text-muted-foreground">
        <ArrowLeft className="size-3.5" />
        Back to leads
      </Link>

      <PageHeading
        title={lead.name}
        description={`${lead.company || "No company"} · ${currentOrganization?.name ?? "Organization"}`}
      >
        <Button variant="outline" asChild>
          <Link href={`/leads/${leadId}/edit`}>
            <Pencil />
            Edit lead
          </Link>
        </Button>

        <Button
          variant="outline"
          size="icon"
          title="Delete lead"
          aria-label="Delete lead"
          onClick={() => setRemove(true)}
        >
          <Trash2 className="text-destructive" />
        </Button>
      </PageHeading>

      <div className="grid gap-6 lg:grid-cols-[1fr_1.6fr]">
        <Panel title="Contact details">
          <div className="space-y-6 p-6">
            <div className="flex items-center gap-4">
              <Avatar name={lead.name} large />

              <div>
                <h2 className="text-base font-semibold">{lead.name}</h2>
                <p className="mt-1 text-xs text-muted-foreground">{lead.company || "No company"}</p>
              </div>
            </div>

            <dl className="space-y-5 text-xs">
              <div>
                <dt className="mb-2 text-muted-foreground">Email address</dt>
                <dd>
                  {lead.email ? (
                    <a
                      className="flex items-center gap-2 text-primary"
                      href={`mailto:${lead.email}`}
                    >
                      <Mail className="size-4" />
                      {lead.email}
                    </a>
                  ) : (
                    <span className="text-muted-foreground">Not provided</span>
                  )}
                </dd>
              </div>

              <div>
                <dt className="mb-2 text-muted-foreground">Company</dt>
                <dd className="flex items-center gap-2">
                  <Building2 className="size-4 text-muted-foreground" />
                  {lead.company || "Not provided"}
                </dd>
              </div>

              <div>
                <dt className="mb-2 text-muted-foreground">Status</dt>
                <dd>
                  <Status value={lead.status} />
                </dd>
              </div>

              <div>
                <dt className="mb-2 text-muted-foreground">Created date</dt>
                <dd className="flex items-center gap-2">
                  <CalendarDays className="size-4 text-muted-foreground" />
                  {formatDate(lead.created_at)}
                </dd>
              </div>
            </dl>
          </div>
        </Panel>

        <Panel
          title="Private notes"
          description={`Only for members of ${currentOrganization?.name ?? "this organization"}`}
          action={<LockKeyhole className="size-4 text-muted-foreground" />}
        >
          <div className="p-6">
            <form onSubmit={addNote}>
              <Field label="Add a note" htmlFor="note-content">
                <Textarea
                  id="note-content"
                  placeholder="Add context, a follow-up, or a conversation takeaway..."
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  rows={4}
                  required
                  maxLength={5000}
                />
              </Field>

              <div className="mt-3 flex justify-end">
                <Button type="submit" disabled={!draft.trim() || savingNote}>
                  {savingNote ? <Loader2 className="animate-spin" /> : <Plus />}
                  {savingNote ? "Adding..." : "Add note"}
                </Button>
              </div>
            </form>

            <div className="mt-6 border-t">
              {notes.length ? (
                notes.map((note) => {
                  const isAuthor = note.created_by === userId;
                  const canDelete = isAuthor || currentRole === "Admin";

                  return (
                    <article key={note.id} className="border-b py-5 last:border-0">
                      <div className="flex items-center gap-2">
                        <Avatar name={note.author_name} />

                        <div className="flex-1">
                          <h3 className="text-xs font-semibold">{note.author_name}</h3>

                          <time className="text-[10px] text-muted-foreground">
                            {formatDate(note.created_at)}
                          </time>
                        </div>

                        {isAuthor && (
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label="Edit note"
                            onClick={() => {
                              setEditing(note);
                              setEditText(note.content);
                            }}
                          >
                            <Pencil />
                          </Button>
                        )}

                        {canDelete && (
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label="Delete note"
                            onClick={() => setDeleteNote(note)}
                          >
                            <Trash2 />
                          </Button>
                        )}
                      </div>

                      <p className="mt-3 whitespace-pre-wrap break-words text-sm leading-relaxed">
                        {note.content}
                      </p>
                    </article>
                  );
                })
              ) : (
                <EmptyState
                  icon={<MessageSquare />}
                  title="No notes yet"
                  description="Keep the important details of this relationship in one place."
                />
              )}
            </div>
          </div>
        </Panel>
      </div>

      <ConfirmDialog
        open={remove}
        onOpenChange={setRemove}
        title="Delete this lead?"
        description={
          <>
            Are you sure you want to delete <strong>{lead.name}</strong> and its associated notes?
          </>
        }
        onConfirm={removeLead}
        action={deletingLead ? "Deleting..." : "Delete"}
      />

      <ConfirmDialog
        open={!!deleteNote}
        onOpenChange={(open) => {
          if (!open && !deletingNote) setDeleteNote(null);
        }}
        title="Delete this note?"
        description="This note will be permanently deleted."
        onConfirm={removeNote}
        action={deletingNote ? "Deleting..." : "Delete"}
      />

      <Dialog
        open={!!editing}
        onOpenChange={(open) => {
          if (!open && !savingEdit) setEditing(null);
        }}
      >
        <DialogContent className="w-[calc(100%-32px)] rounded-lg">
          <DialogTitle>Edit private note</DialogTitle>

          <DialogDescription>
            {lead.name} · {currentOrganization?.name}
          </DialogDescription>

          <form onSubmit={updateNote}>
            <Textarea
              aria-label="Note content"
              value={editText}
              onChange={(e) => setEditText(e.target.value)}
              rows={5}
              required
              maxLength={5000}
            />

            <DialogFooter className="mt-5">
              <Button
                variant="outline"
                type="button"
                disabled={savingEdit}
                onClick={() => setEditing(null)}
              >
                Cancel
              </Button>

              <Button type="submit" disabled={!editText.trim() || savingEdit}>
                {savingEdit ? <Loader2 className="animate-spin" /> : null}
                {savingEdit ? "Saving..." : "Save note"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
