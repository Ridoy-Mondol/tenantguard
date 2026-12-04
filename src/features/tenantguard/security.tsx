"use client";

import { useState } from "react";
import {
  ShieldCheck,
  ShieldAlert,
  CheckCircle2,
  XCircle,
  ChevronDown,
  ChevronUp,
  Download,
  FlaskConical,
  LockKeyhole,
  AlertTriangle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHeading, Panel, Metric, Status, Choice, SampleNotice, EmptyState } from "./shared";
import { sampleFindings } from "./sample-data";
export function SecurityPage() {
  const [expanded, setExpanded] = useState<string | null>(null);
  const [filter, setFilter] = useState("All findings");
  const [severity, setSeverity] = useState("All severities");
  const findings = sampleFindings.filter(
    (f) =>
      (filter === "All findings" ||
        (filter === "Resolved" ? f.after === "Passed" : f.after === "Failed")) &&
      (severity === "All severities" || f.severity === severity),
  );
  function download() {
    const text = [
      "TenantGuard — SAMPLE SECURITY REPORT",
      "No actual security tests were run. All results below are fictional presentation fixtures.",
      "",
      ...sampleFindings.map(
        (f) =>
          `${f.id}: ${f.title}\nTable: ${f.table}\nSeverity: ${f.severity}\nBefore (sample): ${f.before}\nAfter (sample): ${f.after}\n${f.fix}\n`,
      ),
    ].join("\n");
    const url = URL.createObjectURL(new Blob([text], { type: "text/plain" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "tenantguard-sample-security-report.txt";
    a.click();
    URL.revokeObjectURL(url);
  }
  return (
    <>
      <PageHeading
        title="Security report"
        description="Strong boundaries make better organizations."
      >
        <Button variant="outline" onClick={download}>
          <Download />
          Export sample report
        </Button>
      </PageHeading>
      <div className="mb-6">
        <SampleNotice>
          Demo security report. All findings, fixes, and test results are examples — no actual
          security tests have run.
        </SampleNotice>
      </div>
      <div className="mb-6 flex flex-wrap items-center gap-4 rounded-lg border border-warning/20 bg-warning-soft p-5">
        <ShieldAlert className="size-8 text-warning" />
        <div className="flex-1">
          <h2 className="text-sm font-semibold">One example finding needs attention</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Organization role escalation remains unresolved in this sample report.
          </p>
        </div>
        <span className="status status-contacted">Demo · Needs attention</span>
      </div>
      <div className="metric-grid">
        <Metric
          label="Total findings"
          value={6}
          icon={<ShieldAlert />}
          detail="Example vulnerabilities identified"
        />
        <Metric
          label="Fixed findings"
          value={5}
          icon={<CheckCircle2 />}
          detail="Illustrative remediations"
        />
        <Metric
          label="Failed tests"
          value={1}
          icon={<XCircle />}
          detail="Sample after-fix result"
        />
        <Metric
          label="Resolution rate"
          value="83%"
          icon={<ShieldCheck />}
          detail="Sample findings resolved"
        />
      </div>
      <div className="mt-7">
        <Panel
          title="Vulnerability findings"
          description="Before and after, with the context behind each example."
          action={<span className="status status-lost">6 demo findings</span>}
        >
          <div className="flex flex-wrap gap-3 border-b p-5">
            <Choice
              label="Finding status"
              value={filter}
              onChange={setFilter}
              options={["All findings", "Resolved", "Unresolved"]}
              className="w-40"
            />
            <Choice
              label="Finding severity"
              value={severity}
              onChange={setSeverity}
              options={["All severities", "Critical", "High", "Medium"]}
              className="w-40"
            />
          </div>
          <div className="data-table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Finding</th>
                  <th>Affected table</th>
                  <th>Severity</th>
                  <th>Before fix</th>
                  <th>After fix</th>
                  <th>
                    <span className="sr-only">Details</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {findings.map((f) => (
                  <FindingRows
                    key={f.id}
                    finding={f}
                    expanded={expanded === f.id}
                    onToggle={() => setExpanded(expanded === f.id ? null : f.id)}
                  />
                ))}
              </tbody>
            </table>
          </div>
          {!findings.length && (
            <EmptyState
              title="No matching findings"
              description="Choose another status or severity."
            />
          )}
          <div className="table-footer">
            <span>Showing {findings.length} example findings</span>
            <span className="flex items-center gap-1.5">
              <FlaskConical className="size-3" />
              Sample results only
            </span>
          </div>
        </Panel>
      </div>
      <div className="mt-7 grid gap-5 sm:grid-cols-3">
        {[
          {
            icon: LockKeyhole,
            title: "Tenant isolation",
            text: "Organization membership must scope every protected read and write.",
          },
          {
            icon: ShieldCheck,
            title: "Least privilege",
            text: "Role changes and member management belong to verified administrators.",
          },
          {
            icon: FlaskConical,
            title: "Continuous verification",
            text: "Real tests should validate both allowed operations and denied access.",
          },
        ].map((item) => (
          <div key={item.title} className="border-t pt-5">
            <item.icon className="mb-3 size-5 text-primary" />
            <h3 className="text-xs font-semibold">{item.title}</h3>
            <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{item.text}</p>
          </div>
        ))}
      </div>
    </>
  );
}
function FindingRows({
  finding: f,
  expanded,
  onToggle,
}: {
  finding: (typeof sampleFindings)[number];
  expanded: boolean;
  onToggle: () => void;
}) {
  return (
    <>
      <tr>
        <td>
          <Button
            variant="ghost"
            className="h-auto justify-start p-0 text-left"
            onClick={onToggle}
            aria-expanded={expanded}
          >
            <span>
              <span className="block text-[10px] font-normal text-muted-foreground">{f.id}</span>
              <span className="text-xs">{f.title}</span>
            </span>
          </Button>
        </td>
        <td>
          <code className="rounded bg-muted px-2 py-1 text-[10px]">{f.table}</code>
        </td>
        <td>
          <Status value={f.severity} />
        </td>
        <td>
          <Status value={f.before} />
        </td>
        <td>
          <Status value={f.after} />
        </td>
        <td>
          <Button
            variant="ghost"
            size="icon"
            onClick={onToggle}
            aria-label={`${expanded ? "Collapse" : "Expand"} ${f.title}`}
            aria-expanded={expanded}
          >
            {expanded ? <ChevronUp /> : <ChevronDown />}
          </Button>
        </td>
      </tr>
      {expanded && (
        <tr>
          <td colSpan={6} className="!whitespace-normal !bg-muted">
            <div className="grid max-w-4xl gap-6 py-3 sm:grid-cols-2">
              <div>
                <h3 className="mb-2 text-xs font-semibold">What happened</h3>
                <p className="text-xs leading-relaxed text-muted-foreground">{f.description}</p>
              </div>
              <div>
                <h3 className="mb-2 text-xs font-semibold">Fix summary</h3>
                <p className="text-xs leading-relaxed text-muted-foreground">{f.fix}</p>
              </div>
              <div className="flex items-center gap-2 text-[11px] text-warning sm:col-span-2">
                <AlertTriangle className="size-3.5" />
                Example only. This is not evidence of a live security test or deployed fix.
              </div>
            </div>
          </td>
        </tr>
      )}
    </>
  );
}
