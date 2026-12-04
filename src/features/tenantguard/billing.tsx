"use client";

import { useState } from "react";
import { Check, X, ArrowUpRight, CreditCard, Sparkles, Download, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHeading, Panel, Status, SampleNotice, NotConnectedDialog, formatDate } from "./shared";
import { useDemo } from "./demo-store";
export function BillingPage() {
  const demo = useDemo();
  const [dialog, setDialog] = useState("");
  const leads = demo.leads.filter((item) => item.organization_id === demo.organizationId).length;
  const members = demo.members.filter(
    (item) => item.organization_id === demo.organizationId,
  ).length;
  function downloadInvoice(id: string, date: string) {
    const text = `TENANTGUARD — SAMPLE INVOICE\nInvoice: ${id}\nDate: ${date}\nOrganization: ${demo.organization.name}\nIllustrative Pro plan: $29.00 USD\n\nDEMO DOCUMENT ONLY. No actual payment has been made.\n`;
    const url = URL.createObjectURL(new Blob([text], { type: "text/plain" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `${id}-sample.txt`;
    a.click();
    URL.revokeObjectURL(url);
  }
  return (
    <>
      <PageHeading
        title="Billing & subscription"
        description="A plan that grows with your relationships."
      >
        <Button variant="outline" onClick={() => setDialog("Stripe Customer Portal")}>
          <CreditCard />
          Manage subscription
        </Button>
      </PageHeading>
      <div className="mb-6">
        <SampleNotice>
          All plans, prices, subscription statuses, and invoices are illustrative. Stripe is not
          connected.
        </SampleNotice>
      </div>
      <Panel
        title="Current subscription"
        description={demo.organization.name}
        action={<Status value="Active" />}
      >
        <div className="flex flex-wrap items-center gap-6 p-6">
          <div className="flex size-14 items-center justify-center rounded-lg bg-info-soft text-primary">
            <CreditCard className="size-6" />
          </div>
          <div className="flex-1">
            <div className="flex items-center gap-3">
              <h2 className="text-lg font-semibold">Free plan</h2>
              <span className="status status-lost">Current plan · sample</span>
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              The essentials for your first great connections.
            </p>
          </div>
          <div>
            <span className="text-3xl font-semibold">$0</span>
            <span className="text-xs text-muted-foreground"> / month</span>
          </div>
        </div>
        <div className="grid gap-6 border-t p-6 sm:grid-cols-2">
          <Usage label="Leads" used={leads} limit={100} />
          <Usage label="Team members" used={members} limit={10} />
        </div>
      </Panel>
      <h2 className="mb-1 mt-8 text-lg font-semibold">Simple plans. Room to grow.</h2>
      <p className="mb-5 text-xs text-muted-foreground">
        Illustrative monthly pricing in USD. No payment information required in this preview.
      </p>
      <div className="grid gap-5 md:grid-cols-2">
        <Plan
          name="Free"
          price="0"
          description="A solid foundation for your organization."
          features={[
            "100 leads",
            "10 team members",
            "Organization-private notes",
            "Core CRM dashboard",
            "Sample security report",
          ]}
          current
          onChoose={() => {}}
        />
        <Plan
          name="Pro"
          price="29"
          description="More opportunity, without the limits."
          features={[
            "Unlimited leads",
            "Unlimited team members",
            "Organization-private notes",
            "Advanced reporting",
            "Priority support",
          ]}
          onChoose={() => setDialog("Stripe Checkout")}
        />
      </div>
      <div className="mt-7">
        <Panel title="Compare plans">
          <div className="data-table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>What's included</th>
                  <th>Free</th>
                  <th>Pro</th>
                </tr>
              </thead>
              <tbody>
                {[
                  ["Leads", "100", "Unlimited"],
                  ["Team members", "10", "Unlimited"],
                  ["Private notes", "Included", "Included"],
                  ["Organization isolation", "Included", "Included"],
                  ["Advanced reporting", "—", "Included"],
                  ["Support", "Community", "Priority"],
                ].map((row) => (
                  <tr key={row[0]}>
                    {row.map((cell, i) => (
                      <td key={i} className={i === 2 ? "font-medium text-primary" : ""}>
                        {cell}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      </div>
      <div className="mt-7">
        <Panel
          title="Billing history"
          description="Sample historical invoices. No real transactions."
          action={<span className="status status-lost">Demo invoices</span>}
        >
          <div className="data-table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Invoice</th>
                  <th>Date</th>
                  <th>Amount</th>
                  <th>Status</th>
                  <th>
                    <span className="sr-only">Download</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {["2026-11-01", "2026-10-01", "2026-09-01"].map((date, i) => (
                  <tr key={date}>
                    <td className="font-medium">
                      TG-2026-{String(11 - i).padStart(3, "0")}{" "}
                      <span className="text-[10px] text-muted-foreground">· Sample</span>
                    </td>
                    <td className="text-muted-foreground">{formatDate(date)}</td>
                    <td>$29.00</td>
                    <td>
                      <Status value="Paid (sample)" dot={false} />
                    </td>
                    <td>
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={`Download sample invoice ${date}`}
                        onClick={() => downloadInvoice(`TG-2026-${11 - i}`, date)}
                      >
                        <Download />
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      </div>
      <NotConnectedDialog
        open={!!dialog}
        onOpenChange={(open) => {
          if (!open) setDialog("");
        }}
        service={dialog}
      />
    </>
  );
}
function Usage({ label, used, limit }: { label: string; used: number; limit: number }) {
  return (
    <div>
      <div className="flex items-center justify-between text-xs">
        <span className="font-medium">{label}</span>
        <span className="text-muted-foreground">
          {used} of {limit} used
        </span>
      </div>
      <div className="pipeline-track mt-3">
        <div
          className="pipeline-bar bg-primary"
          style={{ width: `${Math.min(100, (used / limit) * 100)}%` }}
        />
      </div>
    </div>
  );
}
function Plan({
  name,
  price,
  description,
  features,
  current = false,
  onChoose,
}: {
  name: string;
  price: string;
  description: string;
  features: string[];
  current?: boolean;
  onChoose: () => void;
}) {
  return (
    <section className={`panel p-6 ${!current ? "border-primary" : ""}`}>
      <div className="flex items-center justify-between">
        <span
          className={`flex size-10 items-center justify-center rounded-lg ${current ? "bg-muted text-muted-foreground" : "bg-info-soft text-primary"}`}
        >
          {current ? <CreditCard className="size-5" /> : <Sparkles className="size-5" />}
        </span>
        <span className={`status ${current ? "status-lost" : "status-new"}`}>
          {current ? "Current plan" : "For growing teams"}
        </span>
      </div>
      <h3 className="mt-5 text-lg font-semibold">{name}</h3>
      <p className="mt-2 text-xs text-muted-foreground">{description}</p>
      <div className="my-6">
        <span className="text-4xl font-semibold">${price}</span>
        <span className="text-xs text-muted-foreground"> / month</span>
      </div>
      <ul className="mb-7 space-y-3">
        {features.map((feature) => (
          <li key={feature} className="flex items-center gap-3 text-xs">
            <Check className="size-4 text-success" />
            {feature}
          </li>
        ))}
      </ul>
      <Button
        variant={current ? "outline" : "default"}
        className="w-full"
        disabled={current}
        onClick={onChoose}
      >
        {current ? "Your current plan" : "Upgrade to Pro"}
        {!current && <ArrowUpRight />}
      </Button>
    </section>
  );
}
