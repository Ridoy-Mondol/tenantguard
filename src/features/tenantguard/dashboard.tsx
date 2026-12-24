"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Plus,
  Users,
  ContactRound,
  TrendingUp,
  Target,
  ArrowRight,
  ArrowUpRight,
  ShieldCheck,
  CalendarDays,
  UserPlus,
  Check,
  Clock,
  RefreshCw,
  CreditCard,
} from "lucide-react";

import { createClient } from "@/lib/supabase/client";
import { useOrganization } from "./organization-store";
import type { Lead, LeadStatus } from "./types";
import { leadStatuses } from "./types";
import { Button } from "@/components/ui/button";
import { PageHeading, Metric, Panel, Choice, EmptyState } from "./shared";
import { LeadsTable } from "./leads";

type DatabaseLeadStatus = "new" | "contacted" | "qualified" | "converted" | "lost";

interface DashboardLeadRow {
  id: string;
  organization_id: string;
  name: string;
  email: string | null;
  company: string | null;
  status: DatabaseLeadStatus;
  created_at: string;
}

interface MemberRow {
  user_id: string;
  role: string;
}

interface ActivityRow {
  id: string;
  actor_id: string | null;
  action: string;
  entity_type: string;
  entity_id: string | null;
  metadata: Record<string, unknown> | null;
  created_at: string;
}

interface ActivityItem extends ActivityRow {
  actor_name: string;
}

interface SubscriptionRow {
  plan: string;
  status: string;
}

interface ChartLeadRow {
  id: string;
  created_at: string;
}

interface CustomDateRange {
  start: string;
  end: string;
}

interface DashboardData {
  profileName: string;
  leads: Lead[];
  totalLeads: number;
  newLeads: number;
  contactedLeads: number;
  qualifiedLeads: number;
  convertedLeads: number;
  lostLeads: number;
  members: MemberRow[];
  chartLeads: ChartLeadRow[];
  activities: ActivityItem[];
  subscription: SubscriptionRow | null;
}

const statusLabels: Record<DatabaseLeadStatus, LeadStatus> = {
  new: "New",
  contacted: "Contacted",
  qualified: "Qualified",
  converted: "Converted",
  lost: "Lost",
};

const DAY_IN_MS = 86_400_000;

function formatTitle(value: string) {
  return value
    .replaceAll("_", " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/\b\w/g, (character) => character.toUpperCase());
}

function formatRelativeTime(value: string) {
  const timestamp = new Date(value).getTime();

  if (!Number.isFinite(timestamp)) return "";

  const difference = Math.max(0, Date.now() - timestamp);
  const minutes = Math.floor(difference / 60_000);

  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes}m ago`;

  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;

  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ago`;

  return new Date(value).toLocaleDateString();
}

function getActivityDescription(activity: ActivityItem) {
  const descriptions: Record<string, string> = {
    lead_created: "created a lead",
    lead_status_changed: "changed a lead's status",
    lead_updated: "updated a lead",
    lead_deleted: "deleted a lead",

    member_joined: "joined the organization",
    member_role_changed: "changed a team member's role",
    member_removed: "removed a team member",

    invitation_created: "created an invitation",
    invitation_accepted: "accepted an invitation",
    invitation_revoked: "revoked an invitation",
    invitation_expired: "An invitation expired",

    subscription_activated: "activated the Pro subscription",
    subscription_downgrade_scheduled: "scheduled a plan downgrade",
    subscription_cancellation_scheduled: "scheduled subscription cancellation",
    subscription_cancellation_reversed: "reversed scheduled subscription cancellation",
    subscription_canceled: "canceled the subscription",
    subscription_renewed: "renewed the Pro subscription",
    subscription_payment_failed: "recorded a failed subscription payment",
    subscription_payment_recovered: "recorded successful subscription payment recovery",
  };

  return (
    descriptions[activity.action.toLowerCase()] ??
    `${formatTitle(activity.action)} · ${formatTitle(activity.entity_type)}`
  );
}

function getActivityIcon(action: string) {
  const normalizedAction = action.toLowerCase();

  if (normalizedAction.startsWith("subscription_")) {
    return <CreditCard />;
  }

  if (normalizedAction.includes("create") || normalizedAction.includes("insert")) {
    return <Plus />;
  }

  if (normalizedAction.includes("role") || normalizedAction.includes("member")) {
    return <UserPlus />;
  }

  if (
    normalizedAction.includes("convert") ||
    normalizedAction.includes("qualify") ||
    normalizedAction.includes("accept")
  ) {
    return <Check />;
  }

  return <Clock />;
}

function toDateInputValue(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function parseDateInput(value: string, endOfDay = false) {
  const [year, month, day] = value.split("-").map(Number);

  if (!year || !month || !day) {
    return new Date(NaN);
  }

  return endOfDay
    ? new Date(year, month - 1, day, 23, 59, 59, 999)
    : new Date(year, month - 1, day, 0, 0, 0, 0);
}

function getDateRange(period: string, customRange: CustomDateRange) {
  if (period === "Custom") {
    const start = parseDateInput(customRange.start);
    const end = parseDateInput(customRange.end, true);

    const days = Math.max(
      1,
      Math.floor((parseDateInput(customRange.end).getTime() - start.getTime()) / DAY_IN_MS) + 1,
    );

    return { start, end, days };
  }

  const end = new Date();
  const start = new Date(end);

  const days = period === "Last 7 days" ? 7 : period === "Last 90 days" ? 90 : 30;

  start.setDate(start.getDate() - days + 1);
  start.setHours(0, 0, 0, 0);

  return { start, end, days };
}

function buildChartData(rows: ChartLeadRow[], period: string, customRange: CustomDateRange) {
  const { start, days } = getDateRange(period, customRange);
  const bucketCount = 7;
  const bucketSize = days / bucketCount;

  const buckets = Array.from({ length: bucketCount }, (_, index) => {
    const bucketStart = new Date(start);

    bucketStart.setDate(bucketStart.getDate() + Math.floor(index * bucketSize));

    return {
      date: bucketStart,
      count: 0,
    };
  });

  for (const row of rows) {
    const date = new Date(row.created_at);
    const elapsedDays = (date.getTime() - start.getTime()) / DAY_IN_MS;

    if (elapsedDays < 0 || elapsedDays >= days) continue;

    const bucketIndex = Math.min(bucketCount - 1, Math.floor(elapsedDays / bucketSize));

    const bucket = buckets[bucketIndex];

    if (bucket) {
      bucket.count += 1;
    }
  }

  return buckets;
}

export function Dashboard() {
  const supabase = useMemo(() => createClient(), []);

  const {
    currentOrganization,
    currentOrganizationId,
    loading: organizationLoading,
    error: organizationError,
  } = useOrganization();

  const initialRange = useMemo(() => getDateRange("Last 30 days", { start: "", end: "" }), []);

  const [period, setPeriod] = useState("Last 30 days");

  const [customRange, setCustomRange] = useState<CustomDateRange>({
    start: toDateInputValue(initialRange.start),
    end: toDateInputValue(new Date()),
  });

  const [draftRange, setDraftRange] = useState<CustomDateRange>({
    start: toDateInputValue(initialRange.start),
    end: toDateInputValue(new Date()),
  });

  const [calendarOpen, setCalendarOpen] = useState(false);

  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [retryKey, setRetryKey] = useState(0);

  const requestIdRef = useRef(0);

  const loadDashboard = useCallback(
    async (requestId: number) => {
      const isCurrentRequest = () => requestIdRef.current === requestId;

      if (!currentOrganizationId) {
        if (isCurrentRequest()) {
          setData(null);
          setLoading(false);
        }
        return;
      }

      if (isCurrentRequest()) {
        setLoading(true);
        setError(null);
      }

      try {
        const {
          data: { user },
          error: userError,
        } = await supabase.auth.getUser();

        if (userError) throw userError;
        if (!user) {
          throw new Error("Your session has expired. Please sign in again.");
        }

        const { start, end } = getDateRange(period, customRange);

        if (!Number.isFinite(start.getTime()) || !Number.isFinite(end.getTime()) || start > end) {
          throw new Error("Please select a valid date range.");
        }

        const [
          profileResult,
          membersResult,
          totalLeadsResult,
          newResult,
          contactedResult,
          qualifiedResult,
          convertedResult,
          lostResult,
          recentLeadsResult,
          activityResult,
          subscriptionResult,
        ] = await Promise.all([
          supabase.from("profiles").select("full_name").eq("id", user.id).maybeSingle(),

          supabase
            .from("organization_members")
            .select("user_id, role")
            .eq("organization_id", currentOrganizationId),

          supabase
            .from("leads")
            .select("id", { count: "exact", head: true })
            .eq("organization_id", currentOrganizationId),

          supabase
            .from("leads")
            .select("id", { count: "exact", head: true })
            .eq("organization_id", currentOrganizationId)
            .eq("status", "new"),

          supabase
            .from("leads")
            .select("id", { count: "exact", head: true })
            .eq("organization_id", currentOrganizationId)
            .eq("status", "contacted"),

          supabase
            .from("leads")
            .select("id", { count: "exact", head: true })
            .eq("organization_id", currentOrganizationId)
            .eq("status", "qualified"),

          supabase
            .from("leads")
            .select("id", { count: "exact", head: true })
            .eq("organization_id", currentOrganizationId)
            .eq("status", "converted"),

          supabase
            .from("leads")
            .select("id", { count: "exact", head: true })
            .eq("organization_id", currentOrganizationId)
            .eq("status", "lost"),

          supabase
            .from("leads")
            .select("id, organization_id, name, email, company, status, created_at")
            .eq("organization_id", currentOrganizationId)
            .order("created_at", { ascending: false })
            .limit(5),

          supabase
            .from("activity_logs")
            .select("id, actor_id, action, entity_type, entity_id, metadata, created_at")
            .eq("organization_id", currentOrganizationId)
            .order("created_at", { ascending: false })
            .limit(6),

          supabase
            .from("subscriptions")
            .select("plan, status")
            .eq("organization_id", currentOrganizationId)
            .maybeSingle(),
        ]);

        const results = [
          profileResult,
          membersResult,
          totalLeadsResult,
          newResult,
          contactedResult,
          qualifiedResult,
          convertedResult,
          lostResult,
          recentLeadsResult,
          activityResult,
          subscriptionResult,
        ];

        const failedResult = results.find((result) => result.error);

        if (failedResult?.error) {
          throw failedResult.error;
        }

        const recentRows = (recentLeadsResult.data ?? []) as DashboardLeadRow[];

        const activityRows = (activityResult.data ?? []) as ActivityRow[];

        // Fetch every chart row in pages instead of silently stopping
        // at Supabase's default 1,000-row response limit.
        const chartRows: ChartLeadRow[] = [];
        const pageSize = 1000;
        let offset = 0;

        while (true) {
          const { data: page, error: chartError } = await supabase
            .from("leads")
            .select("id, created_at")
            .eq("organization_id", currentOrganizationId)
            .gte("created_at", start.toISOString())
            .lte("created_at", end.toISOString())
            .order("created_at", { ascending: true })
            .range(offset, offset + pageSize - 1);

          if (chartError) throw chartError;

          const rows = (page ?? []) as ChartLeadRow[];
          chartRows.push(...rows);

          if (rows.length < pageSize) break;

          offset += pageSize;
        }

        const actorIds = [
          ...new Set(
            activityRows
              .map((activity) => activity.actor_id)
              .filter((id): id is string => Boolean(id)),
          ),
        ];

        let actorNames = new Map<string, string>();

        if (actorIds.length > 0) {
          const { data: profiles, error: profilesError } = await supabase
            .from("profiles")
            .select("id, full_name, email")
            .in("id", actorIds);

          if (profilesError) throw profilesError;

          actorNames = new Map(
            (profiles ?? []).map((profile) => [
              profile.id,
              profile.full_name || profile.email || "Team member",
            ]),
          );
        }

        if (!isCurrentRequest()) return;

        const leads: Lead[] = recentRows.map((lead) => ({
          id: lead.id,
          organization_id: lead.organization_id,
          name: lead.name,
          email: lead.email ?? "",
          company: lead.company ?? "",
          status: statusLabels[lead.status],
          created_at: lead.created_at,
        }));

        const activities: ActivityItem[] = activityRows.map((activity) => ({
          ...activity,
          actor_name: activity.actor_id
            ? (actorNames.get(activity.actor_id) ?? "Former team member")
            : "System",
        }));

        setData({
          profileName: profileResult.data?.full_name || user.email || "there",
          leads,
          totalLeads: totalLeadsResult.count ?? 0,
          newLeads: newResult.count ?? 0,
          contactedLeads: contactedResult.count ?? 0,
          qualifiedLeads: qualifiedResult.count ?? 0,
          convertedLeads: convertedResult.count ?? 0,
          lostLeads: lostResult.count ?? 0,
          members: (membersResult.data ?? []) as MemberRow[],
          chartLeads: chartRows,
          activities,
          subscription: subscriptionResult.data as SubscriptionRow | null,
        });
      } catch (err) {
        if (!isCurrentRequest()) return;

        setError(
          err instanceof Error ? err.message : "Unable to load your organization dashboard.",
        );
        setData(null);
      } finally {
        if (isCurrentRequest()) {
          setLoading(false);
        }
      }
    },
    [currentOrganizationId, supabase, period, customRange],
  );

  useEffect(() => {
    const requestId = ++requestIdRef.current;

    void loadDashboard(requestId);

    return () => {
      if (requestIdRef.current === requestId) {
        requestIdRef.current += 1;
      }
    };
  }, [loadDashboard, retryKey]);

  // Immediately update dashboard state after a lead is deleted
  // from the recent leads table.
  const handleLeadDeleted = useCallback((leadId: string) => {
    setData((current) => {
      if (!current) return current;

      const deletedLead = current.leads.find((lead) => lead.id === leadId);

      if (!deletedLead) return current;

      const next = {
        ...current,
        leads: current.leads.filter((lead) => lead.id !== leadId),
        chartLeads: current.chartLeads.filter((lead) => lead.id !== leadId),
        totalLeads: Math.max(0, current.totalLeads - 1),
      };

      switch (deletedLead.status) {
        case "New":
          next.newLeads = Math.max(0, current.newLeads - 1);
          break;
        case "Contacted":
          next.contactedLeads = Math.max(0, current.contactedLeads - 1);
          break;
        case "Qualified":
          next.qualifiedLeads = Math.max(0, current.qualifiedLeads - 1);
          break;
        case "Converted":
          next.convertedLeads = Math.max(0, current.convertedLeads - 1);
          break;
        case "Lost":
          next.lostLeads = Math.max(0, current.lostLeads - 1);
          break;
      }

      return next;
    });
  }, []);

  const chartData = useMemo(
    () => buildChartData(data?.chartLeads ?? [], period, customRange),
    [data?.chartLeads, period, customRange],
  );

  const chartMaximum = Math.max(1, ...chartData.map((bucket) => bucket.count));

  const chartPoints = chartData
    .map((bucket, index) => {
      const x = 44 + index * (530 / 6);
      const y = 190 - (bucket.count / chartMaximum) * 145;

      return `${x},${y}`;
    })
    .join(" ");

  const memberAdmins = data?.members.filter((member) => member.role === "admin").length ?? 0;

  const memberCount = data?.members.length ?? 0;

  const conversionRate =
    data && data.totalLeads > 0 ? Math.round((data.convertedLeads / data.totalLeads) * 100) : 0;

  const subscriptionPlan = data?.subscription?.plan
    ? formatTitle(data.subscription.plan)
    : "Not configured";

  const subscriptionStatus = data?.subscription?.status
    ? formatTitle(data.subscription.status)
    : "No subscription record";

  const displayedRange = getDateRange(period, customRange);

  const invalidDraftRange =
    !draftRange.start || !draftRange.end || draftRange.start > draftRange.end;

  function openCalendar() {
    setDraftRange(customRange);
    setCalendarOpen((open) => !open);
  }

  function applyCustomRange() {
    if (invalidDraftRange) return;

    setCustomRange(draftRange);
    setPeriod("Custom");
    setCalendarOpen(false);
  }

  if (organizationLoading || loading) {
    return (
      <div className="space-y-5">
        <div className="h-16 animate-pulse rounded-lg bg-muted" />
        <div className="metric-grid">
          {[1, 2, 3, 4].map((item) => (
            <div key={item} className="h-28 animate-pulse rounded-lg bg-muted" />
          ))}
        </div>
        <div className="h-72 animate-pulse rounded-lg bg-muted" />
      </div>
    );
  }

  if (organizationError || error) {
    return (
      <div className="rounded-lg border p-6">
        <h2 className="font-semibold">Unable to load your dashboard</h2>
        <p className="mt-2 text-sm text-muted-foreground">{organizationError || error}</p>
        <Button className="mt-4" onClick={() => setRetryKey((value) => value + 1)}>
          <RefreshCw />
          Try again
        </Button>
      </div>
    );
  }

  if (!currentOrganizationId || !currentOrganization) {
    return (
      <EmptyState
        title="No organization selected"
        description="Create or join an organization to see your dashboard."
      >
        <Button asChild>
          <Link href="/onboarding">Set up organization</Link>
        </Button>
      </EmptyState>
    );
  }

  if (!data) return null;

  return (
    <>
      <PageHeading
        title={`Welcome back, ${data.profileName.split(" ")[0]} 👋`}
        description={`Here's what's happening with ${currentOrganization.name}.`}
      >
        <div className="relative">
          <Button variant="outline" onClick={openCalendar}>
            <CalendarDays />
            <span className="text-xs">
              {displayedRange.start.toLocaleDateString()} –{" "}
              {displayedRange.end.toLocaleDateString()}
            </span>
          </Button>

          {calendarOpen && (
            <div className="absolute right-0 top-full z-50 mt-2 w-72 rounded-lg border bg-background p-4 shadow-lg">
              <h3 className="mb-3 text-sm font-semibold">Select date range</h3>

              <div className="space-y-3">
                <label className="block space-y-1">
                  <span className="text-xs text-muted-foreground">Start date</span>
                  <input
                    type="date"
                    value={draftRange.start}
                    max={draftRange.end || undefined}
                    onChange={(event) =>
                      setDraftRange((current) => ({
                        ...current,
                        start: event.target.value,
                      }))
                    }
                    className="h-9 w-full rounded-md border bg-background px-3 text-sm"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-xs text-muted-foreground">End date</span>
                  <input
                    type="date"
                    value={draftRange.end}
                    min={draftRange.start || undefined}
                    max={toDateInputValue(new Date())}
                    onChange={(event) =>
                      setDraftRange((current) => ({
                        ...current,
                        end: event.target.value,
                      }))
                    }
                    className="h-9 w-full rounded-md border bg-background px-3 text-sm"
                  />
                </label>
              </div>

              {invalidDraftRange && (
                <p className="mt-2 text-xs text-destructive">Select a valid start and end date.</p>
              )}

              <div className="mt-4 flex justify-end gap-2">
                <Button variant="ghost" size="sm" onClick={() => setCalendarOpen(false)}>
                  Cancel
                </Button>
                <Button size="sm" disabled={invalidDraftRange} onClick={applyCustomRange}>
                  Apply
                </Button>
              </div>
            </div>
          )}
        </div>

        <Button asChild>
          <Link href="/leads/new">
            <Plus />
            Add lead
          </Link>
        </Button>
      </PageHeading>

      <div className="metric-grid">
        <Metric
          label="Total leads"
          value={data.totalLeads}
          icon={<ContactRound />}
          detail="All leads in this organization"
        />

        <Metric
          label="Team members"
          value={memberCount}
          icon={<Users />}
          detail={`${memberAdmins} admins · ${memberCount - memberAdmins} members`}
        />

        <Metric
          label="Qualified leads"
          value={data.qualifiedLeads}
          icon={<Target />}
          detail="Currently qualified"
        />

        <Metric
          label="Conversion rate"
          value={`${conversionRate}%`}
          icon={<TrendingUp />}
          detail={`${data.convertedLeads} converted leads`}
        />
      </div>

      <div className="dashboard-chart-grid">
        <Panel
          title="Lead growth"
          description="New leads created during the selected period."
          action={
            <Choice
              label="Analytics period"
              value={period}
              onChange={(value) => {
                if (value === "Custom") {
                  openCalendar();
                } else {
                  setPeriod(value);
                }
              }}
              options={["Last 7 days", "Last 30 days", "Last 90 days", "Custom"]}
              className="h-8 w-32 text-[11px]"
            />
          }
        >
          <div className="flex items-center gap-5 px-6 pt-4 text-[10px] text-muted-foreground">
            <span className="flex items-center gap-2">
              <span className="size-1.5 rounded-full bg-primary" />
              New leads
            </span>
          </div>

          <div className="chart-area">
            <svg
              viewBox="0 0 600 225"
              className="h-full w-full"
              role="img"
              aria-label={`Lead creation chart for ${period}`}
              preserveAspectRatio="none"
            >
              {[0, 1, 2, 3, 4].map((index) => (
                <g key={index}>
                  <line
                    x1="44"
                    x2="582"
                    y1={25 + index * 41}
                    y2={25 + index * 41}
                    className="chart-grid"
                  />
                  <text x="26" y={29 + index * 41} textAnchor="end" className="chart-axis">
                    {Math.ceil((chartMaximum * (4 - index)) / 4)}
                  </text>
                </g>
              ))}

              <polygon className="chart-fill" points={`44,190 ${chartPoints} 574,190`} />

              <polyline className="chart-line" points={chartPoints} />

              {chartData.map((bucket, index) => (
                <text
                  key={bucket.date.toISOString()}
                  x={44 + index * 88}
                  y="215"
                  textAnchor={index === 0 ? "start" : "middle"}
                  className="chart-axis"
                >
                  {bucket.date.toLocaleDateString(undefined, {
                    month: "short",
                    day: "numeric",
                  })}
                </text>
              ))}
            </svg>
          </div>
        </Panel>

        <Panel
          title="Lead pipeline"
          description="Current lead distribution by status."
          action={<Target className="size-4 text-muted-foreground" />}
        >
          <div className="px-6 pb-6">
            {leadStatuses.map((status) => {
              const counts: Record<LeadStatus, number> = {
                New: data.newLeads,
                Contacted: data.contactedLeads,
                Qualified: data.qualifiedLeads,
                Converted: data.convertedLeads,
                Lost: data.lostLeads,
              };

              return (
                <PipelineStatus
                  key={status}
                  status={status}
                  count={counts[status]}
                  total={data.totalLeads}
                />
              );
            })}

            <Link
              href="/leads"
              className="mt-6 flex items-center justify-between border-t pt-4 text-xs font-medium text-primary"
            >
              View all leads <ArrowRight className="size-3.5" />
            </Link>
          </div>
        </Panel>
      </div>

      <div className="dashboard-bottom-grid">
        <Panel
          title="Recent leads"
          description="The latest leads in your organization."
          action={
            <Button variant="ghost" asChild className="h-7 px-0 text-xs text-primary">
              <Link href="/leads">
                View all <ArrowUpRight className="!size-3.5" />
              </Link>
            </Button>
          }
        >
          {data.leads.length ? (
            <LeadsTable leads={data.leads} compact onLeadDeleted={handleLeadDeleted} />
          ) : (
            <EmptyState
              title="No leads yet"
              description="Add your first lead to start building your pipeline."
            >
              <Button asChild>
                <Link href="/leads/new">
                  <Plus />
                  Add lead
                </Link>
              </Button>
            </EmptyState>
          )}

          <div className="table-footer">
            <span>
              Showing {data.leads.length} of {data.totalLeads} leads
            </span>
            <span className="flex items-center gap-1.5">
              <span className="size-1.5 rounded-full bg-success" />
              Live organization data
            </span>
          </div>
        </Panel>

        <Panel title="Recent activity" description="Latest recorded organization events.">
          <div className="px-6">
            {data.activities.length ? (
              data.activities.map((activity) => (
                <Activity
                  key={activity.id}
                  icon={getActivityIcon(activity.action)}
                  text={
                    <>
                      <strong>{activity.actor_name}</strong> {getActivityDescription(activity)}
                    </>
                  }
                  time={formatRelativeTime(activity.created_at)}
                />
              ))
            ) : (
              <EmptyState
                title="No activity recorded"
                description="Organization events will appear here when they are recorded."
              />
            )}
          </div>

          <Link
            href="/team"
            className="flex items-center justify-center gap-2 border-t py-4 text-xs font-medium text-primary"
          >
            Meet your team <ArrowRight className="size-3.5" />
          </Link>
        </Panel>
      </div>

      <div className="security-strip">
        <ShieldCheck />
        <div className="flex-1">
          <h2 className="text-xs font-semibold">Organization security</h2>
          <p className="mt-1 text-[11px] text-muted-foreground">
            Organization data access is governed by database-level access policies. This dashboard
            does not represent a live security test.
          </p>
        </div>
        <Button variant="ghost" asChild className="h-8 px-0 text-xs text-success">
          <Link href="/security">
            View security report <ArrowUpRight className="!size-3.5" />
          </Link>
        </Button>
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
        <span>
          Current plan: <strong className="font-medium text-foreground">{subscriptionPlan}</strong>
        </span>
        <span className="hidden sm:inline">·</span>
        <span>Subscription status: {subscriptionStatus}</span>
        <Link href="/billing" className="ml-auto flex items-center gap-1 text-primary">
          Manage billing <ArrowRight className="size-3" />
        </Link>
      </div>
    </>
  );
}

function PipelineStatus({
  status,
  count,
  total,
}: {
  status: LeadStatus;
  count: number;
  total: number;
}) {
  const percentage = total > 0 ? Math.round((count / total) * 100) : 0;

  return (
    <div>
      <div className="pipeline-row">
        <span className={`status-${status.toLowerCase()} !bg-transparent`}>
          <span className="status-dot" />
        </span>
        <span>{status}</span>
        <span className="ml-auto font-semibold">{count}</span>
        <span className="w-8 text-right text-[10px] text-muted-foreground">{percentage}%</span>
      </div>

      <div className="pipeline-track">
        <div
          className={`pipeline-bar ${
            status === "New"
              ? "bg-info"
              : status === "Contacted"
                ? "bg-warning"
                : status === "Qualified"
                  ? "bg-violet"
                  : status === "Converted"
                    ? "bg-success"
                    : "bg-muted-foreground"
          }`}
          style={{ width: `${percentage}%` }}
        />
      </div>
    </div>
  );
}

function Activity({
  icon,
  text,
  time,
}: {
  icon: React.ReactNode;
  text: React.ReactNode;
  time: string;
}) {
  return (
    <div className="activity-item">
      <span className="activity-icon">{icon}</span>
      <div className="activity-copy">
        {text}
        <time>{time}</time>
      </div>
    </div>
  );
}
