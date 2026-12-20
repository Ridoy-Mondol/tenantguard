import { type ReactNode, useState, useEffect } from "react";
import { ArrowUpRight, Loader2, Search, Inbox, Info } from "lucide-react";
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
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/select";

export function pageHead(title: string, description: string) {
  return {
    meta: [
      { title: `${title} · TenantGuard` },
      { name: "description", content: description },
      { property: "og:title", content: `${title} · TenantGuard` },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  };
}

export function PageHeading({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children?: ReactNode;
}) {
  return (
    <div className="page-heading">
      <div>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </div>
  );
}

export function Panel({
  title,
  description,
  action,
  children,
  className = "",
}: {
  title?: string;
  description?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`panel ${className}`}>
      {title && (
        <div className="panel-header">
          <div>
            <h2 className="panel-title">{title}</h2>
            {description && <p className="panel-subtitle">{description}</p>}
          </div>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

export function Avatar({
  name,
  tone = 0,
  large = false,
  src,
}: {
  name: string;
  tone?: number;
  large?: boolean;
  src?: string | null;
}) {
  const [imageFailed, setImageFailed] = useState(false);

  useEffect(() => {
    setImageFailed(false);
  }, [src]);

  const initials = name
    .trim()
    .split(/\s+/)
    .map((part) => part[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  return (
    <span
      className={`avatar relative overflow-hidden ${large ? "!h-16 !w-16 !text-xl" : ""}`}
      data-tone={tone % 4}
    >
      {src && !imageFailed ? (
        <img
          src={src}
          alt={`${name}'s profile`}
          className="absolute inset-0 size-full rounded-full object-cover"
          onError={() => setImageFailed(true)}
        />
      ) : (
        initials
      )}
    </span>
  );
}

export function Status({ value, dot = true }: { value: string; dot?: boolean }) {
  return (
    <span className={`status status-${value.toLowerCase().replaceAll(" ", "-")}`}>
      {dot && <span className="status-dot" />}
      {value}
    </span>
  );
}

export function Metric({
  label,
  value,
  icon,
  trend,
  detail,
}: {
  label: string;
  value: string | number;
  icon: ReactNode;
  trend?: string;
  detail: string;
}) {
  return (
    <section className="panel metric">
      <div className="flex items-center justify-between gap-2">
        <span className="metric-label">{label}</span>
        <span className="metric-icon">{icon}</span>
      </div>
      <p className="metric-value">{value}</p>
      <div className="metric-detail">
        {trend && (
          <span className="trend">
            <ArrowUpRight />
            {trend}
          </span>
        )}
        <span>{detail}</span>
      </div>
    </section>
  );
}

export function Field({
  label,
  children,
  hint,
  htmlFor,
}: {
  label: string;
  children: ReactNode;
  hint?: string;
  htmlFor: string;
}) {
  return (
    <div className="field">
      <label htmlFor={htmlFor}>{label}</label>
      {children}
      {hint && <small>{hint}</small>}
    </div>
  );
}

export function Choice({
  value,
  onChange,
  options,
  label,
  className = "",
}: {
  value: string;
  onChange: (value: string) => void;
  options: string[];
  label: string;
  className?: string;
}) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger aria-label={label} className={className}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {options.map((option) => (
          <SelectItem value={option} key={option}>
            {option}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

export function SearchInput({
  value,
  onChange,
  placeholder = "Search leads...",
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
}) {
  return (
    <div className="relative w-full max-w-sm">
      <Search className="absolute left-3 top-3 size-4 text-muted-foreground" />
      <Input
        className="h-10 bg-card pl-9"
        aria-label={placeholder}
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  );
}

export function EmptyState({
  title,
  description,
  children,
  icon,
}: {
  title: string;
  description: string;
  children?: ReactNode;
  icon?: ReactNode;
}) {
  return (
    <div className="empty-state">
      <span className="empty-icon">{icon ?? <Inbox />}</span>
      <h3>{title}</h3>
      <p>{description}</p>
      {children}
    </div>
  );
}

export function SampleNotice({ children }: { children?: ReactNode }) {
  return (
    <div className="sample-notice">
      <Info className="size-4 shrink-0" />
      <span>
        {children ?? "Sample data only. Changes in this preview are temporary and reset on reload."}
      </span>
    </div>
  );
}

export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  onConfirm,
  action = "Delete",
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: React.ReactNode;
  onConfirm: () => void;
  action?: string;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] w-[calc(100%-32px)] overflow-y-auto rounded-lg">
        <DialogTitle>{title}</DialogTitle>
        <DialogDescription>{description}</DialogDescription>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            variant="destructive"
            onClick={() => {
              onConfirm();
              onOpenChange(false);
            }}
          >
            {action}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function LoadingButton({
  loading,
  children,
  disabled = false,
}: {
  loading: boolean;
  children: ReactNode;
  disabled?: boolean;
}) {
  return (
    <Button type="submit" disabled={loading || disabled} className="h-10">
      {loading && <Loader2 className="animate-spin" />}
      {loading ? "Please wait..." : children}
    </Button>
  );
}

export function formatDate(date: string) {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(date));
}

export function NotConnectedDialog({
  open,
  onOpenChange,
  service,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  service: string;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[calc(100%-32px)] rounded-lg">
        <DialogTitle>{service} is not connected</DialogTitle>
        <DialogDescription>
          No request has been sent. This frontend is ready for the real integration; no account,
          payment, or subscription has been changed.
        </DialogDescription>
        <DialogFooter>
          <Button onClick={() => onOpenChange(false)}>Got it</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function usePendingAction() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  async function run(action: () => Promise<unknown>) {
    setLoading(true);
    setError("");
    try {
      await action();
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "Unable to complete this request. Please try again.",
      );
    } finally {
      setLoading(false);
    }
  }
  return { loading, error, run };
}
