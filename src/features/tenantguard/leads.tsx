import { Link, useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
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
  const demo = useDemo();
  const [remove, setRemove] = useState<Lead | null>(null);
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
                  <Link to="/leads/$leadId" params={{ leadId: lead.id }} className="table-person">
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
                        <Link to="/leads/$leadId" params={{ leadId: lead.id }}>
                          <ArrowUpRight />
                          View lead
                        </Link>
                      </DropdownMenuItem>
                      <DropdownMenuItem asChild>
                        <Link to="/leads/$leadId/edit" params={{ leadId: lead.id }}>
                          <Pencil />
                          Edit lead
                        </Link>
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        onClick={() => setRemove(lead)}
                        className="text-destructive"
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
      <ConfirmDialog
        open={!!remove}
        onOpenChange={(open) => {
          if (!open) setRemove(null);
        }}
        title="Delete this lead?"
        description={`Remove ${remove?.name ?? "this lead"} and its private notes from the sample workspace? This cannot be undone in this session.`}
        onConfirm={() => {
          if (remove) demo.deleteLead(remove.id);
        }}
      />
    </>
  );
}
export function exportSampleLeads(leads: Lead[]) {
  const quote = (value: string) => `"${value.replaceAll('"', '""')}"`;
  const csv = [
    "Name,Email,Company,Status,Created",
    ...leads.map((lead) =>
      [lead.name, lead.email, lead.company, lead.status, lead.created_at].map(quote).join(","),
    ),
  ].join("\n");
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8;" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = "tenantguard-sample-leads.csv";
  a.click();
  URL.revokeObjectURL(url);
}
export function LeadsPage() {
  const demo = useDemo();
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("All statuses");
  const [page, setPage] = useState(1);
  const [count, setCount] = useState("10 per page");
  const leads = selectOrganizationLeads(demo.leads, demo.organizationId);
  const filtered = leads.filter(
    (lead) =>
      `${lead.name} ${lead.email} ${lead.company}`.toLowerCase().includes(query.toLowerCase()) &&
      (status === "All statuses" || lead.status === status),
  );
  const perPage = parseInt(count);
  const pageCount = Math.max(1, Math.ceil(filtered.length / perPage));
  const safePage = Math.min(page, pageCount);
  return (
    <>
      <PageHeading title="Leads" description="Every relationship starts with a conversation.">
        <Button variant="outline" onClick={() => exportSampleLeads(filtered)}>
          <Download />
          Export
        </Button>
        <Button asChild>
          <Link to="/leads/new">
            <Plus />
            Add lead
          </Link>
        </Button>
      </PageHeading>
      <div className="mb-6">
        <SampleNotice />
      </div>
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
            title={leads.length ? "No matching leads" : "Your next relationship starts here"}
            description={
              leads.length
                ? "Try a different name, company, or status."
                : "There are no leads in this sample organization yet."
            }
          >
            <Button asChild>
              <Link to="/leads/new">
                <Plus />
                Add lead
              </Link>
            </Button>
          </EmptyState>
        )}
        <div className="table-footer">
          <span>
            {filtered.length
              ? `${(safePage - 1) * perPage + 1}–${Math.min(safePage * perPage, filtered.length)} of ${filtered.length}`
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
  const demo = useDemo();
  const navigate = useNavigate();
  const existing = leadId
    ? selectOrganizationLeads(demo.leads, demo.organizationId).find((lead) => lead.id === leadId)
    : undefined;
  const [name, setName] = useState(existing?.name ?? "");
  const [email, setEmail] = useState(existing?.email ?? "");
  const [company, setCompany] = useState(existing?.company ?? "");
  const [status, setStatus] = useState<LeadStatus>(existing?.status ?? "New");
  const [saving, setSaving] = useState(false);
  if (leadId && !existing) return <MissingLead />;
  async function submit(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    await new Promise((resolve) => setTimeout(resolve, 350));
    const lead: Lead = {
      id: existing?.id ?? crypto.randomUUID(),
      organization_id: demo.organizationId,
      name: name.trim(),
      email: email.trim(),
      company: company.trim(),
      status,
      created_at: existing?.created_at ?? new Date().toISOString(),
    };
    demo.saveLead(lead);
    setSaving(false);
    await navigate({ to: "/leads/$leadId", params: { leadId: lead.id } });
  }
  return (
    <>
      <Link to="/leads" className="mb-5 flex items-center gap-2 text-xs text-muted-foreground">
        <ArrowLeft className="size-3.5" />
        Back to leads
      </Link>
      <PageHeading
        title={existing ? "Edit lead" : "Add a new lead"}
        description={`Build your pipeline in ${demo.organization.name}.`}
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
                    if (leadStatuses.includes(value as LeadStatus)) setStatus(value as LeadStatus);
                  }}
                  options={leadStatuses}
                />
              </Field>
            </div>
            <div className="mt-6">
              <SampleNotice />
            </div>
            <div className="form-actions">
              <Button variant="outline" asChild>
                <Link to="/leads">Cancel</Link>
              </Button>
              <LoadingButton loading={saving}>
                {existing ? "Save changes" : "Add sample lead"}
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
        description="This lead is unavailable in the selected sample organization."
      >
        <Button asChild variant="outline">
          <Link to="/leads">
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
  const navigate = useNavigate();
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
      <Link to="/leads" className="mb-5 flex items-center gap-2 text-xs text-muted-foreground">
        <ArrowLeft className="size-3.5" />
        Back to leads
      </Link>
      <PageHeading title={lead.name} description={`${lead.company} · ${demo.organization.name}`}>
        <Button variant="outline" asChild>
          <Link to="/leads/$leadId/edit" params={{ leadId }}>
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
          void navigate({ to: "/leads" });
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
