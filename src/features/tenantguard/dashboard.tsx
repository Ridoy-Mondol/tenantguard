"use client";

import Link from "next/link";
import { useState } from "react";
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
  Sparkles,
  MoreHorizontal,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHeading, Metric, Panel, Choice, EmptyState } from "./shared";
import { LeadsTable } from "./leads";
import { useDemo } from "./demo-store";
import { leadStatuses, selectOrganizationLeads } from "./types";
export function Dashboard() {
  const demo = useDemo();
  const leads = selectOrganizationLeads(demo.leads, demo.organizationId);
  const members = demo.members.filter((member) => member.organization_id === demo.organizationId);
  const [period, setPeriod] = useState("Last 30 days");
  const converted = leads.filter((lead) => lead.status === "Converted").length;
  const qualified = leads.filter((lead) => lead.status === "Qualified").length;
  const values =
    period === "Last 7 days"
      ? [4, 8, 5, 10, 7, 11, 15]
      : period === "Last 90 days"
        ? [10, 14, 13, 20, 18, 24, 22, 30, 28, 33, 40, 42]
        : [8, 13, 10, 16, 13, 19, 16, 20, 19, 25, 22, 30];
  const points = values
    .map((value, i) => `${44 + i * (530 / (values.length - 1))},${190 - value * 3.4}`)
    .join(" ");
  return (
    <>
      <PageHeading
        title={`Welcome back, ${demo.profile.display_name.split(" ")[0]} 👋`}
        description="Here's what's happening with your organization today."
      >
        <Button
          variant="outline"
          onClick={() => setPeriod(period === "Last 30 days" ? "Last 7 days" : "Last 30 days")}
        >
          <CalendarDays />
          <span className="text-xs">
            {period === "Last 7 days" ? "Nov 27 – Dec 3, 2026" : "Nov 4 – Dec 3, 2026"}
          </span>
        </Button>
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
          value={leads.length}
          icon={<ContactRound />}
          {...(leads.length ? { trend: "12.8%" } : {})}
          detail="vs. previous month · sample"
        />
        <Metric
          label="Team members"
          value={members.length}
          icon={<Users />}
          detail={`${members.filter((m) => m.role === "Admin").length} admins · ${members.filter((m) => m.role === "Member").length} members`}
        />
        <Metric
          label="Qualified leads"
          value={qualified}
          icon={<Target />}
          {...(qualified ? { trend: "8.2%" } : {})}
          detail="vs. previous month · sample"
        />
        <Metric
          label="Conversion rate"
          value={`${leads.length ? Math.round((converted / leads.length) * 100) : 0}%`}
          icon={<TrendingUp />}
          {...(converted ? { trend: "4.6%" } : {})}
          detail="vs. previous month · sample"
        />
      </div>
      <div className="dashboard-chart-grid">
        <Panel
          title="Lead growth"
          description="A little progress, every day. Sample analytics."
          action={
            <Choice
              label="Analytics period"
              value={period}
              onChange={setPeriod}
              options={["Last 7 days", "Last 30 days", "Last 90 days"]}
              className="h-8 w-32 text-[11px]"
            />
          }
        >
          <div className="flex items-center gap-5 px-6 pt-4 text-[10px] text-muted-foreground">
            <span className="flex items-center gap-2">
              <span className="size-1.5 rounded-full bg-primary" />
              This period
            </span>
            <span className="flex items-center gap-2">
              <span className="size-1.5 rounded-full bg-border" />
              Previous period
            </span>
          </div>
          <div className="chart-area">
            <svg
              viewBox="0 0 600 225"
              className="h-full w-full"
              role="img"
              aria-label={`Sample lead growth chart for ${period}`}
              preserveAspectRatio="none"
            >
              {[0, 1, 2, 3, 4].map((i) => (
                <g key={i}>
                  <line x1="44" x2="582" y1={25 + i * 41} y2={25 + i * 41} className="chart-grid" />
                  <text x="26" y={29 + i * 41} textAnchor="end" className="chart-axis">
                    {50 - i * 10}
                  </text>
                </g>
              ))}
              <polyline
                className="chart-comparison"
                points="44,171 92,158 140,164 188,149 236,154 284,131 332,144 380,120 428,130 476,110 524,117 574,101"
              />
              <polygon className="chart-fill" points={`44,190 ${points} 574,190`} />
              <polyline className="chart-line" points={points} />
              {[0, 1, 2, 3, 4, 5, 6].map((i) => (
                <text
                  key={i}
                  x={44 + i * 88}
                  y="215"
                  textAnchor={i === 0 ? "start" : "middle"}
                  className="chart-axis"
                >
                  {period === "Last 7 days"
                    ? ["Fri", "Sat", "Sun", "Mon", "Tue", "Wed", "Thu"][i]
                    : period === "Last 90 days"
                      ? ["Sep 5", "Sep 20", "Oct 5", "Oct 20", "Nov 4", "Nov 19", "Dec 3"][i]
                      : ["Nov 4", "Nov 9", "Nov 14", "Nov 19", "Nov 24", "Nov 29", "Dec 3"][i]}
                </text>
              ))}
            </svg>
          </div>
        </Panel>
        <Panel
          title="Lead pipeline"
          description="The right next step for every lead."
          action={<Target className="size-4 text-muted-foreground" />}
        >
          <div className="px-6 pb-6">
            {leadStatuses
              .filter((status) => status !== "Lost")
              .map((status) => {
                const count = leads.filter((lead) => lead.status === status).length;
                return (
                  <div key={status}>
                    <div className="pipeline-row">
                      <span className={`status-${status.toLowerCase()} !bg-transparent`}>
                        <span className="status-dot" />
                      </span>
                      <span>{status}</span>
                      <span className="ml-auto font-semibold">{count}</span>
                      <span className="w-8 text-right text-[10px] text-muted-foreground">
                        {leads.length ? Math.round((count / leads.length) * 100) : 0}%
                      </span>
                    </div>
                    <div className="pipeline-track">
                      <div
                        className={`pipeline-bar ${status === "New" ? "bg-info" : status === "Contacted" ? "bg-warning" : status === "Qualified" ? "bg-violet" : "bg-success"}`}
                        style={{ width: `${leads.length ? (count / leads.length) * 100 : 0}%` }}
                      />
                    </div>
                  </div>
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
          description="Your latest connections, at a glance."
          action={
            <Button variant="ghost" asChild className="h-7 px-0 text-xs text-primary">
              <Link href="/leads">
                View all <ArrowUpRight className="!size-3.5" />
              </Link>
            </Button>
          }
        >
          {leads.length ? (
            <LeadsTable leads={leads.slice(0, 5)} compact />
          ) : (
            <EmptyState
              title="A fresh start"
              description="Add your first lead to this sample workspace."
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
              Showing {Math.min(5, leads.length)} of {leads.length} sample leads
            </span>
            <span className="flex items-center gap-1.5">
              <span className="size-1.5 rounded-full bg-success" />
              All changes are temporary
            </span>
          </div>
        </Panel>
        <Panel
          title="Recent activity"
          description="The latest from your workspace."
          action={<span className="status status-lost">Sample</span>}
        >
          <div className="px-6">
            {leads.length ? (
              <>
                <Activity
                  icon={<Plus />}
                  text={
                    <>
                      <strong>Alex Morgan</strong> added a new lead
                      <br />
                      <span className="text-primary">Phoenix Baker</span>
                    </>
                  }
                  time="10 minutes ago"
                />
                <Activity
                  icon={<Check />}
                  text={
                    <>
                      <strong>Olivia Rhye</strong> moved to
                      <br />
                      <span className="font-medium text-violet">Qualified</span>
                    </>
                  }
                  time="32 minutes ago"
                />
                <Activity
                  icon={<UserPlus />}
                  text={
                    <>
                      <strong>Sarah Johnson</strong> joined
                      <br />
                      your organization
                    </>
                  }
                  time="1 hour ago"
                />
                <Activity
                  icon={<ShieldCheck />}
                  text={
                    <>
                      Sample security report updated
                      <br />
                      <span className="text-muted-foreground">5 example findings resolved</span>
                    </>
                  }
                  time="2 hours ago"
                />
              </>
            ) : (
              <EmptyState
                title="Nothing here yet"
                description="Activity will appear as your workspace grows."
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
          <h2 className="text-xs font-semibold">Your workspace. Your boundaries.</h2>
          <p className="mt-1 text-[11px] text-muted-foreground">
            5 of 6 example vulnerabilities resolved. Demo report — no live security tests have run.
          </p>
        </div>
        <Button variant="ghost" asChild className="h-8 px-0 text-xs text-success">
          <Link href="/security">
            View security report <ArrowUpRight className="!size-3.5" />
          </Link>
        </Button>
      </div>
      <div className="mt-5 flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
        <Sparkles className="size-4" />
        <span>
          Current plan: <strong className="font-medium text-foreground">Free</strong>
        </span>
        <span className="hidden sm:inline">·</span>
        <span>Make room for more with Pro.</span>
        <Link href="/billing" className="ml-auto flex items-center gap-1 text-primary">
          Explore plans <ArrowRight className="size-3" />
        </Link>
      </div>
    </>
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
