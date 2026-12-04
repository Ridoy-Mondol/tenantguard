import { Link, useRouterState } from "@tanstack/react-router";
import { useRef, useState, type FormEvent } from "react";
import {
  Camera,
  Upload,
  Trash2,
  ShieldCheck,
  Mail,
  Bell,
  LockKeyhole,
  AlertTriangle,
  Monitor,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import {
  PageHeading,
  Panel,
  Field,
  Choice,
  Avatar,
  SampleNotice,
  ConfirmDialog,
  LoadingButton,
  usePendingAction,
  NotConnectedDialog,
} from "./shared";
import { PasswordInput } from "./auth";
import { useDemo } from "./demo-store";
import { pendingIntegrations } from "@/services/tenantguard";
export function SettingsTabs() {
  const path = useRouterState({ select: (s) => s.location.pathname });
  return (
    <nav className="settings-tabs" aria-label="Settings sections">
      {(
        [
          { to: "/settings/profile", label: "My profile" },
          { to: "/settings/organization", label: "Organization" },
          { to: "/settings/account", label: "Account & security" },
        ] as const
      ).map((item) => (
        <Link key={item.to} to={item.to} className={path === item.to ? "active" : ""}>
          {item.label}
        </Link>
      ))}
    </nav>
  );
}
export function ProfileSettings() {
  const demo = useDemo();
  const [name, setName] = useState(demo.profile.display_name);
  const [email, setEmail] = useState(demo.profile.email);
  const [photo, setPhoto] = useState(demo.profile.avatar_url);
  const [timezone, setTimezone] = useState("UTC (Coordinated Universal Time)");
  const [saving, setSaving] = useState(false);
  const [photoError, setPhotoError] = useState("");
  const file = useRef<HTMLInputElement>(null);
  const [updates, setUpdates] = useState(true);
  const [activity, setActivity] = useState(true);
  async function submit(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    await new Promise((resolve) => setTimeout(resolve, 350));
    demo.setProfile({
      ...demo.profile,
      display_name: name.trim(),
      email: email.trim(),
      avatar_url: photo,
    });
    demo.notify("Sample profile updated");
    setSaving(false);
  }
  return (
    <>
      <PageHeading
        title="Settings"
        description="Make this workspace feel a little more like you."
      />
      <SettingsTabs />
      <div className="max-w-3xl">
        <Panel title="Personal information" description="Your profile in this sample workspace.">
          <form onSubmit={submit} className="p-6">
            <div className="mb-7 flex flex-wrap items-center gap-5">
              {photo ? (
                <img
                  src={photo}
                  alt="Profile preview"
                  className="size-16 rounded-full object-cover"
                />
              ) : (
                <Avatar name={name || "Alex Morgan"} large tone={2} />
              )}
              <div className="space-y-2">
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  ref={file}
                  className="hidden"
                  aria-label="Upload profile photo"
                  onChange={(e) => {
                    const selected = e.target.files?.[0];
                    if (!selected) return;
                    if (
                      !["image/png", "image/jpeg", "image/webp"].includes(selected.type) ||
                      selected.size > 5 * 1024 * 1024
                    ) {
                      setPhotoError("Choose a PNG, JPEG, or WebP image under 5 MB.");
                      return;
                    }
                    setPhotoError("");
                    if (photo?.startsWith("blob:")) URL.revokeObjectURL(photo);
                    setPhoto(URL.createObjectURL(selected));
                  }}
                />
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    type="button"
                    onClick={() => file.current?.click()}
                  >
                    <Upload />
                    Change photo
                  </Button>
                  {photo && (
                    <Button
                      variant="ghost"
                      size="icon"
                      type="button"
                      aria-label="Remove profile photo"
                      onClick={() => setPhoto(null)}
                    >
                      <Trash2 />
                    </Button>
                  )}
                </div>
                <p className="text-[10px] text-muted-foreground">
                  PNG, JPEG, or WebP · Up to 5 MB · Preview only
                </p>
              </div>
            </div>
            {photoError && <p className="form-error mb-5">{photoError}</p>}
            <div className="form-grid">
              <Field label="Display name" htmlFor="profile-name">
                <Input
                  id="profile-name"
                  required
                  maxLength={100}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </Field>
              <Field label="Email address" htmlFor="profile-email">
                <Input
                  id="profile-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </Field>
              <div className="sm:col-span-2">
                <Field label="Time zone" htmlFor="timezone">
                  <Choice
                    value={timezone}
                    onChange={setTimezone}
                    label="Time zone"
                    options={[
                      "UTC (Coordinated Universal Time)",
                      "America/New_York",
                      "Europe/London",
                      "Asia/Dhaka",
                      "Asia/Singapore",
                    ]}
                  />
                </Field>
              </div>
            </div>
            <div className="mt-6">
              <SampleNotice />
            </div>
            <div className="form-actions">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setName(demo.profile.display_name);
                  setEmail(demo.profile.email);
                  setPhoto(demo.profile.avatar_url);
                }}
              >
                Cancel
              </Button>
              <LoadingButton loading={saving}>Save sample profile</LoadingButton>
            </div>
          </form>
        </Panel>
        <div className="mt-6">
          <Panel
            title="Notification preferences"
            description="Sample preferences for this session."
          >
            <div className="divide-y px-6">
              <Preference
                title="Team activity"
                description="Invitations and updates from your organization."
                checked={activity}
                onChange={setActivity}
              />
              <Preference
                title="Product updates"
                description="Occasional news about TenantGuard."
                checked={updates}
                onChange={setUpdates}
              />
            </div>
          </Panel>
        </div>
      </div>
    </>
  );
}
export function OrganizationSettings() {
  const demo = useDemo();
  const [name, setName] = useState(demo.organization.name);
  const [slug, setSlug] = useState(demo.organization.slug);
  const [description, setDescription] = useState(demo.organization.description);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const admin = demo.role === "Admin";
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!admin) return;
    setError("");
    if (demo.organizations.some((org) => org.id !== demo.organizationId && org.slug === slug)) {
      setError("This identifier is already used by another sample organization.");
      return;
    }
    setSaving(true);
    await new Promise((resolve) => setTimeout(resolve, 350));
    demo.updateOrganization({
      ...demo.organization,
      name: name.trim(),
      slug,
      description: description.trim(),
    });
    setSaving(false);
  }
  return (
    <>
      <PageHeading title="Settings" description="Your organization, all in one place." />
      <SettingsTabs />
      <div className="max-w-3xl">
        {!admin && (
          <div className="mb-5">
            <SampleNotice>
              Only organization admins can update these settings. You’re viewing this as a sample
              Member.
            </SampleNotice>
          </div>
        )}
        <Panel title="Organization details" description="The shared identity of your workspace.">
          <form onSubmit={submit} className="space-y-5 p-6">
            <div className="flex items-center gap-4">
              <span className="org-monogram !size-14 !bg-info-soft !text-xl !text-primary">
                {demo.organization.name[0]}
              </span>
              <div>
                <h3 className="text-sm font-semibold">{demo.organization.name}</h3>
                <p className="mt-1 text-xs text-muted-foreground">Organization workspace</p>
              </div>
            </div>
            <Field label="Organization name" htmlFor="settings-org-name">
              <Input
                id="settings-org-name"
                required
                maxLength={100}
                disabled={!admin}
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </Field>
            <Field
              label="Organization URL identifier"
              htmlFor="settings-org-slug"
              hint="Lowercase letters, numbers, and hyphens only."
            >
              <Input
                id="settings-org-slug"
                required
                pattern="[a-z0-9]+(-[a-z0-9]+)*"
                maxLength={50}
                disabled={!admin}
                value={slug}
                onChange={(e) => setSlug(e.target.value)}
              />
            </Field>
            <Field label="Organization description" htmlFor="settings-org-description">
              <Textarea
                id="settings-org-description"
                rows={4}
                maxLength={500}
                disabled={!admin}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </Field>
            {error && (
              <p className="form-error" role="alert">
                {error}
              </p>
            )}
            <SampleNotice />
            <div className="form-actions">
              <Button
                variant="outline"
                type="button"
                disabled={!admin}
                onClick={() => {
                  setName(demo.organization.name);
                  setSlug(demo.organization.slug);
                  setDescription(demo.organization.description);
                }}
              >
                Cancel
              </Button>
              <LoadingButton loading={saving || !admin}>Save sample organization</LoadingButton>
            </div>
          </form>
        </Panel>
        <div className="mt-6 border-t pt-5">
          <div className="flex items-center gap-2 text-xs font-medium">
            <ShieldCheck className="size-4 text-success" />
            Organization membership
          </div>
          <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
            Your sample role is {demo.role}. Leads, private notes, and teammates are associated with
            this organization.
          </p>
        </div>
      </div>
    </>
  );
}
export function AccountSettings() {
  const [current, setCurrent] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [validation, setValidation] = useState("");
  const pending = usePendingAction();
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [unconnected, setUnconnected] = useState("");
  function submit(e: FormEvent) {
    e.preventDefault();
    setValidation("");
    if (password !== confirm) {
      setValidation("Your new passwords do not match.");
      return;
    }
    void pending.run(() => pendingIntegrations.updatePassword(password, current));
  }
  return (
    <>
      <PageHeading title="Settings" description="Keep your account and security in good shape." />
      <SettingsTabs />
      <div className="max-w-3xl">
        <Panel
          title="Change password"
          description="Choose a strong password you haven’t used elsewhere."
        >
          <form onSubmit={submit} className="space-y-5 p-6">
            <Field label="Current password" htmlFor="current-password">
              <PasswordInput id="current-password" value={current} onChange={setCurrent} />
            </Field>
            <div className="form-grid">
              <Field label="New password" htmlFor="new-password">
                <PasswordInput
                  id="new-password"
                  value={password}
                  onChange={setPassword}
                  autoComplete="new-password"
                />
              </Field>
              <Field label="Confirm new password" htmlFor="confirm-password">
                <PasswordInput
                  id="confirm-password"
                  value={confirm}
                  onChange={setConfirm}
                  autoComplete="new-password"
                />
              </Field>
            </div>
            {(validation || pending.error) && (
              <p role="alert" className="form-error">
                {validation || pending.error}
              </p>
            )}
            <SampleNotice>
              Password changes are not connected. No credentials will be updated.
            </SampleNotice>
            <div className="form-actions">
              <LoadingButton loading={pending.loading}>Update password</LoadingButton>
            </div>
          </form>
        </Panel>
        <div className="mt-6">
          <Panel title="Connected accounts" description="Sign-in providers for your account.">
            <div className="flex flex-wrap items-center gap-4 p-6">
              <span className="flex size-10 items-center justify-center rounded-lg border text-lg font-bold text-primary">
                G
              </span>
              <div className="flex-1">
                <h3 className="text-xs font-semibold">Google</h3>
                <p className="mt-1 text-xs text-muted-foreground">Not connected</p>
              </div>
              <Button variant="outline" onClick={() => setUnconnected("Google sign-in")}>
                Connect Google
              </Button>
            </div>
          </Panel>
        </div>
        <div className="mt-6">
          <Panel title="Active sessions">
            <div className="flex items-center gap-3 p-6">
              <Monitor className="size-5 text-muted-foreground" />
              <div>
                <h3 className="text-xs font-semibold">No authenticated session</h3>
                <p className="mt-1 text-xs text-muted-foreground">
                  You’re browsing a sample workspace, not a signed-in account.
                </p>
              </div>
            </div>
          </Panel>
        </div>
        <div className="mt-7 rounded-lg border border-destructive/20 p-6">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-destructive">
            <AlertTriangle className="size-4" />
            Delete account
          </h2>
          <p className="mb-4 mt-2 text-xs leading-relaxed text-muted-foreground">
            In the connected application, account deletion is permanent. No real account can be
            deleted from this preview.
          </p>
          <Button variant="destructive" onClick={() => setDeleteOpen(true)}>
            <Trash2 />
            Delete account
          </Button>
        </div>
      </div>
      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title="Delete your account?"
        description="Account deletion is not connected. Continuing will not delete any real account, organization, or data."
        action="Continue"
        onConfirm={() => setUnconnected("Account deletion")}
      />
      <NotConnectedDialog
        open={!!unconnected}
        onOpenChange={(open) => {
          if (!open) setUnconnected("");
        }}
        service={unconnected}
      />
    </>
  );
}
function Preference({
  title,
  description,
  checked,
  onChange,
}: {
  title: string;
  description: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-5 py-5">
      <div>
        <h3 className="text-xs font-medium">{title}</h3>
        <p className="mt-1 text-[11px] text-muted-foreground">{description}</p>
      </div>
      <Switch aria-label={title} checked={checked} onCheckedChange={onChange} />
    </div>
  );
}
