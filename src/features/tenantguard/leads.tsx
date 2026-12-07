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
  SampleNotice,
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
  type LeadNote,
} from "./types";

export function LeadsTable({ leads, compact = false }: { leads: Lead[]; compact?: boolean }) {
  return (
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
                  </DropdownMenuContent>
                </DropdownMenu>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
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
          <LeadsTable leads={filtered.slice((safePage - 1) * perPage, safePage * perPage)} />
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

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [company, setCompany] = useState("");
  const [status, setStatus] = useState<LeadStatus>("New");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");

    if (!currentOrganizationId || !currentOrganization) {
      setError("Please select an organization before adding a lead.");
      return;
    }

    if (currentRole !== "Admin" && currentRole !== "Member") {
      setError("You don't have permission to add a lead to this organization.");
      return;
    }

    const normalizedEmail = email.trim().toLowerCase();

    setSaving(true);

    try {
      const supabase = createClient();

      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError || !user) {
        router.replace("/login");
        return;
      }

      // Check whether this email already exists in this organization.
      const { data: existingLead, error: duplicateCheckError } = await supabase
        .from("leads")
        .select("id")
        .eq("organization_id", currentOrganizationId)
        .ilike("email", normalizedEmail)
        .limit(1)
        .maybeSingle();

      if (duplicateCheckError) {
        throw new Error("Unable to validate the lead email. Please try again.");
      }

      if (existingLead) {
        setError("A lead with this email address already exists in this organization.");
        return;
      }

      // Insert the new lead.
      const { error: insertError } = await supabase.from("leads").insert({
        organization_id: currentOrganizationId,
        name: name.trim(),
        email: normalizedEmail,
        company: company.trim(),
        status: status.toLowerCase() as "new" | "contacted" | "qualified" | "converted" | "lost",
        created_by: user.id,
      });

      if (insertError) {
        console.error("Lead creation failed:", insertError);

        // Handles simultaneous submissions and database unique violations.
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
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  if (organizationLoading) {
    return (
      <Panel>
        <p className="p-6 text-sm text-muted-foreground">Loading organization...</p>
      </Panel>
    );
  }

  if (!currentOrganizationId || !currentOrganization) {
    return (
      <Panel>
        <EmptyState
          title="No organization selected"
          description="Select an organization before adding a lead."
        />
      </Panel>
    );
  }

  return (
    <>
      <Link href="/leads" className="mb-5 flex items-center gap-2 text-xs text-muted-foreground">
        <ArrowLeft className="size-3.5" />
        Back to leads
      </Link>

      <PageHeading
        title="Add a new lead"
        description={`Build your pipeline in ${currentOrganization.name}.`}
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

              <LoadingButton loading={saving}>Add lead</LoadingButton>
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
        description="This lead is unavailable in the selected sample organization."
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
  const demo = useDemo();
  const router = useRouter();
  const lead = selectOrganizationLeads(demo.leads, demo.organizationId).find(
    (item) => item.id === leadId,
  );
  const notes = selectLeadNotes(demo.notes, demo.organizationId, leadId);
  const [draft, setDraft] = useState("");
  const [editing, setEditing] = useState<LeadNote | null>(null);
  const [editText, setEditText] = useState("");
  const [deleteNote, setDeleteNote] = useState<LeadNote | null>(null);
  const [remove, setRemove] = useState(false);
  if (!lead) return <MissingLead />;
  function addNote(e: FormEvent) {
    e.preventDefault();
    if (!draft.trim()) return;
    demo.saveNote({
      id: crypto.randomUUID(),
      organization_id: demo.organizationId,
      lead_id: leadId,
      author_id: demo.profile.id,
      author_name: demo.profile.display_name,
      content: draft.trim(),
      created_at: new Date().toISOString(),
    });
    setDraft("");
  }
  return (
    <>
      <Link href="/leads" className="mb-5 flex items-center gap-2 text-xs text-muted-foreground">
        <ArrowLeft className="size-3.5" />
        Back to leads
      </Link>
      <PageHeading title={lead.name} description={`${lead.company} · ${demo.organization.name}`}>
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
                <p className="mt-1 text-xs text-muted-foreground">{lead.company}</p>
              </div>
            </div>
            <dl className="space-y-5 text-xs">
              <div>
                <dt className="mb-2 text-muted-foreground">Email address</dt>
                <dd>
                  <a className="flex items-center gap-2 text-primary" href={`mailto:${lead.email}`}>
                    <Mail className="size-4" />
                    {lead.email}
                  </a>
                </dd>
              </div>
              <div>
                <dt className="mb-2 text-muted-foreground">Company</dt>
                <dd className="flex items-center gap-2">
                  <Building2 className="size-4 text-muted-foreground" />
                  {lead.company}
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
          description={`Only for members of ${demo.organization.name}`}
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
                <Button type="submit" disabled={!draft.trim()}>
                  <Plus />
                  Add sample note
                </Button>
              </div>
            </form>
            <div className="mt-6 border-t">
              {notes.length ? (
                notes.map((note) => (
                  <article key={note.id} className="border-b py-5 last:border-0">
                    <div className="flex items-center gap-2">
                      <Avatar name={note.author_name} />
                      <div className="flex-1">
                        <h3 className="text-xs font-semibold">{note.author_name}</h3>
                        <time className="text-[10px] text-muted-foreground">
                          {formatDate(note.created_at)}
                        </time>
                      </div>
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
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label="Delete note"
                        onClick={() => setDeleteNote(note)}
                      >
                        <Trash2 />
                      </Button>
                    </div>
                    <p className="mt-3 whitespace-pre-wrap break-words text-sm leading-relaxed">
                      {note.content}
                    </p>
                  </article>
                ))
              ) : (
                <EmptyState
                  icon={<MessageSquare />}
                  title="No notes yet"
                  description="Keep the important details of this relationship in one place."
                />
              )}
            </div>
            <SampleNotice />
          </div>
        </Panel>
      </div>
      <ConfirmDialog
        open={remove}
        onOpenChange={setRemove}
        title="Delete this lead?"
        description={`Delete ${lead.name} and all associated sample notes?`}
        onConfirm={() => {
          demo.deleteLead(lead.id);
          router.push("/leads");
        }}
      />
      <ConfirmDialog
        open={!!deleteNote}
        onOpenChange={(open) => {
          if (!open) setDeleteNote(null);
        }}
        title="Delete this note?"
        description="This sample note will be removed for the current session."
        onConfirm={() => {
          if (deleteNote) demo.deleteNote(deleteNote.id);
        }}
      />
      <Dialog
        open={!!editing}
        onOpenChange={(open) => {
          if (!open) setEditing(null);
        }}
      >
        <DialogContent className="w-[calc(100%-32px)] rounded-lg">
          <DialogTitle>Edit private note</DialogTitle>
          <DialogDescription>
            {lead.name} · {demo.organization.name}
          </DialogDescription>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (editing && editText.trim()) {
                demo.saveNote({ ...editing, content: editText.trim() });
                setEditing(null);
              }
            }}
          >
            <Textarea
              aria-label="Note content"
              value={editText}
              onChange={(e) => setEditText(e.target.value)}
              rows={5}
              required
              maxLength={5000}
            />
            <DialogFooter className="mt-5">
              <Button variant="outline" type="button" onClick={() => setEditing(null)}>
                Cancel
              </Button>
              <Button type="submit">Save sample note</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
