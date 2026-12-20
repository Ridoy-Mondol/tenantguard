"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { useOrganization } from "./organization-store";
import {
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
  Avatar,
  SampleNotice,
  ConfirmDialog,
  LoadingButton,
  usePendingAction,
  NotConnectedDialog,
} from "./shared";
import { PasswordInput } from "./auth";
import { pendingIntegrations } from "@/services/tenantguard";
export function SettingsTabs() {
  const path = usePathname();
  return (
    <nav className="settings-tabs" aria-label="Settings sections">
      {(
        [
          { to: "/settings/profile", label: "My profile" },
          { to: "/settings/organization", label: "Organization" },
          { to: "/settings/account", label: "Account & security" },
        ] as const
      ).map((item) => (
        <Link key={item.to} href={item.to} className={path === item.to ? "active" : ""}>
          {item.label}
        </Link>
      ))}
    </nav>
  );
}

export function ProfileSettings() {
  const supabase = createClient();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [userId, setUserId] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [originalEmail, setOriginalEmail] = useState("");
  const [photo, setPhoto] = useState<string | null>(null);
  const [originalPhoto, setOriginalPhoto] = useState<string | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [photoError, setPhotoError] = useState("");

  useEffect(() => {
    let active = true;

    async function loadProfile() {
      setLoading(true);
      setError("");

      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (!active) return;

      if (authError || !user) {
        setError("Unable to load your account. Please sign in again.");
        setLoading(false);
        return;
      }

      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("full_name, avatar_url")
        .eq("id", user.id)
        .maybeSingle();

      if (!active) return;

      if (profileError) {
        setError("Unable to load your profile. Please try again.");
        setLoading(false);
        return;
      }

      const metadataName = user.user_metadata["full_name"] ?? user.user_metadata["name"];

      const initialName =
        profile?.full_name ?? (typeof metadataName === "string" ? metadataName : "");

      const initialPhoto = profile?.avatar_url ?? null;
      const initialEmail = user.email ?? "";

      setUserId(user.id);
      setName(initialName);
      setEmail(initialEmail);
      setOriginalEmail(initialEmail);
      setPhoto(initialPhoto);
      setOriginalPhoto(initialPhoto);
      setLoading(false);
    }

    void loadProfile();

    return () => {
      active = false;
    };
  }, [supabase]);

  function getAvatarStoragePath(url: string | null) {
    if (!url) return null;

    const marker = "/storage/v1/object/public/avatars/";
    const markerIndex = url.indexOf(marker);

    if (markerIndex === -1) return null;

    return decodeURIComponent(url.slice(markerIndex + marker.length));
  }

  function handlePhotoChange(file: File | undefined) {
    if (!file) return;

    const allowedTypes = ["image/png", "image/jpeg", "image/webp"];

    if (!allowedTypes.includes(file.type) || file.size > 5 * 1024 * 1024) {
      setPhotoError("Choose a PNG, JPEG, or WebP image under 5 MB.");
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
      return;
    }

    setPhotoError("");
    setSelectedFile(file);

    setPhoto((currentPhoto) => {
      if (currentPhoto?.startsWith("blob:")) {
        URL.revokeObjectURL(currentPhoto);
      }

      return URL.createObjectURL(file);
    });
  }

  function resetForm() {
    if (photo?.startsWith("blob:")) {
      URL.revokeObjectURL(photo);
    }

    setName((current) => current);
    setEmail(originalEmail);
    setPhoto(originalPhoto);
    setSelectedFile(null);
    setPhotoError("");
    setError("");

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();

    if (!userId) {
      setError("Your account could not be identified. Please sign in again.");
      return;
    }

    const trimmedName = name.trim();
    const nextEmail = email.trim();

    if (!trimmedName || !nextEmail) {
      setError("Display name and email address are required.");
      return;
    }

    setSaving(true);
    setError("");
    setPhotoError("");

    let uploadedPath: string | null = null;
    let nextPhoto = photo;

    try {
      if (selectedFile) {
        const extension =
          selectedFile.type === "image/jpeg"
            ? "jpg"
            : selectedFile.type === "image/png"
              ? "png"
              : "webp";

        uploadedPath = `${userId}/${crypto.randomUUID()}.${extension}`;

        const { error: uploadError } = await supabase.storage
          .from("avatars")
          .upload(uploadedPath, selectedFile, {
            contentType: selectedFile.type,
            upsert: false,
          });

        if (uploadError) {
          throw new Error(uploadError.message);
        }

        const { data: publicUrlData } = supabase.storage.from("avatars").getPublicUrl(uploadedPath);

        nextPhoto = publicUrlData.publicUrl;
      } else if (photo === null) {
        nextPhoto = null;
      }

      const { error: updateError } = await supabase
        .from("profiles")
        .update({
          full_name: trimmedName,
          avatar_url: nextPhoto,
        })
        .eq("id", userId);

      if (updateError) {
        throw new Error(updateError.message);
      }

      const emailChanged = nextEmail.toLowerCase() !== originalEmail.toLowerCase();

      if (emailChanged) {
        const { error: emailError } = await supabase.auth.updateUser({
          email: nextEmail,
        });

        if (emailError) {
          toast.error("Profile saved, but email update failed", {
            description: emailError.message,
          });
        } else {
          setOriginalEmail(nextEmail);

          toast.success("Profile updated", {
            description:
              "Your profile has been saved. Check your email to confirm your new email address.",
          });
        }
      } else {
        toast.success("Profile updated", {
          description: "Your profile information has been saved successfully.",
        });
      }

      const previousPath = getAvatarStoragePath(originalPhoto);
      const newPath = getAvatarStoragePath(nextPhoto);

      if (previousPath && previousPath !== newPath) {
        const { error: removeError } = await supabase.storage
          .from("avatars")
          .remove([previousPath]);

        if (removeError) {
          console.error("Unable to remove previous profile photo:", removeError);
        }
      }

      setName(trimmedName);
      setPhoto(nextPhoto);
      setOriginalPhoto(nextPhoto);
      setSelectedFile(null);

      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    } catch (err) {
      if (uploadedPath) {
        await supabase.storage.from("avatars").remove([uploadedPath]);
      }

      console.error("Failed to update profile:", err);

      setError(
        err instanceof Error ? err.message : "Unable to save your profile. Please try again.",
      );
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <>
        <PageHeading
          title="Settings"
          description="Manage your personal profile and account information."
        />
        <SettingsTabs />
        <div className="max-w-3xl">
          <Panel title="Personal information">
            <div className="p-6 text-sm text-muted-foreground">Loading your profile...</div>
          </Panel>
        </div>
      </>
    );
  }

  return (
    <>
      <PageHeading
        title="Settings"
        description="Manage your personal profile and account information."
      />

      <SettingsTabs />

      <div className="max-w-3xl">
        <Panel
          title="Personal information"
          description="Update your profile details and profile photo."
        >
          <form onSubmit={submit} className="p-6">
            <div className="mb-7 flex flex-wrap items-center gap-5">
              {photo ? (
                <img
                  src={photo}
                  alt="Profile photo"
                  className="size-16 rounded-full object-cover"
                />
              ) : (
                <Avatar name={name || email || "User"} large tone={2} />
              )}

              <div className="space-y-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  aria-label="Upload profile photo"
                  onChange={(e) => handlePhotoChange(e.target.files?.[0])}
                />

                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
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
                      onClick={() => {
                        if (photo.startsWith("blob:")) {
                          URL.revokeObjectURL(photo);
                        }

                        setPhoto(null);
                        setSelectedFile(null);
                        setPhotoError("");

                        if (fileInputRef.current) {
                          fileInputRef.current.value = "";
                        }
                      }}
                    >
                      <Trash2 />
                    </Button>
                  )}
                </div>

                <p className="text-[10px] text-muted-foreground">PNG, JPEG, or WebP · Up to 5 MB</p>
              </div>
            </div>

            {photoError && <p className="form-error mb-5">{photoError}</p>}

            {error && <p className="form-error mb-5">{error}</p>}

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
            </div>

            <div className="form-actions">
              <Button type="button" variant="outline" onClick={resetForm} disabled={saving}>
                Cancel
              </Button>

              <LoadingButton loading={saving}>Save changes</LoadingButton>
            </div>
          </form>
        </Panel>
      </div>
    </>
  );
}

export function OrganizationSettings() {
  const supabase = useMemo(() => createClient(), []);

  const { currentOrganization, currentRole, refreshOrganizations } = useOrganization();

  const fileInput = useRef<HTMLInputElement>(null);

  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [description, setDescription] = useState("");
  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [removeLogo, setRemoveLogo] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const admin = currentRole === "Admin";

  useEffect(() => {
    if (!currentOrganization) return;

    setName(currentOrganization.name);
    setSlug(currentOrganization.slug);
    setDescription(currentOrganization.description ?? "");
    setLogoUrl(currentOrganization.logo_url);
    setSelectedFile(null);
    setRemoveLogo(false);
    setError("");
  }, [currentOrganization]);

  function handleLogoChange(file: File | undefined) {
    if (!file) return;

    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
      setError("Choose a PNG, JPEG, or WebP image.");
      return;
    }

    if (file.size > 2 * 1024 * 1024) {
      setError("The organization logo must be 2 MB or smaller.");
      return;
    }

    setError("");
    setSelectedFile(file);
    setRemoveLogo(false);
  }

  function getStoragePath(url: string | null) {
    if (!url) return null;

    const marker = "/storage/v1/object/public/organization-logos/";
    const index = url.indexOf(marker);

    if (index === -1) return null;

    return decodeURIComponent(url.slice(index + marker.length));
  }

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();

    if (!currentOrganization || !admin) return;

    setError("");

    const trimmedName = name.trim();
    const trimmedSlug = slug.trim().toLowerCase();
    const trimmedDescription = description.trim();

    if (!trimmedName) {
      setError("Organization name is required.");
      return;
    }

    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(trimmedSlug)) {
      setError("Use lowercase letters, numbers, and single hyphens for the organization URL.");
      return;
    }

    setSaving(true);

    let uploadedPath: string | null = null;

    const previousLogoUrl = currentOrganization.logo_url;
    const previousLogoPath = getStoragePath(previousLogoUrl);

    try {
      let nextLogoUrl = removeLogo ? null : previousLogoUrl;

      if (selectedFile) {
        const extension =
          selectedFile.type === "image/png"
            ? "png"
            : selectedFile.type === "image/webp"
              ? "webp"
              : "jpg";

        uploadedPath = `${currentOrganization.id}/${crypto.randomUUID()}.${extension}`;

        const { error: uploadError } = await supabase.storage
          .from("organization-logos")
          .upload(uploadedPath, selectedFile, {
            contentType: selectedFile.type,
            upsert: false,
          });

        if (uploadError) throw uploadError;

        const { data } = supabase.storage.from("organization-logos").getPublicUrl(uploadedPath);

        nextLogoUrl = data.publicUrl;
      }

      const { error: updateError } = await supabase
        .from("organizations")
        .update({
          name: trimmedName,
          slug: trimmedSlug,
          description: trimmedDescription || null,
          logo_url: nextLogoUrl,
        })
        .eq("id", currentOrganization.id);

      if (updateError) throw updateError;

      // Remove the old logo only after the database update succeeds.
      if (previousLogoPath && (selectedFile || removeLogo)) {
        const { error: deleteError } = await supabase.storage
          .from("organization-logos")
          .remove([previousLogoPath]);

        if (deleteError) {
          console.error("Could not remove previous organization logo:", deleteError);
        }
      }

      await refreshOrganizations();

      setName(trimmedName);
      setSlug(trimmedSlug);
      setDescription(trimmedDescription);
      setSelectedFile(null);
      setRemoveLogo(false);
      setLogoUrl(nextLogoUrl);

      toast.success("Organization settings updated", {
        description: "Your organization information has been saved successfully.",
      });
    } catch (err) {
      console.error("Failed to update organization:", err);

      // Clean up a newly uploaded logo if the database update failed.
      if (uploadedPath) {
        await supabase.storage.from("organization-logos").remove([uploadedPath]);
      }

      setError(err instanceof Error ? err.message : "Unable to update organization settings.");
    } finally {
      setSaving(false);
    }
  }

  if (!currentOrganization) {
    return (
      <>
        <PageHeading title="Settings" description="Your organization, all in one place." />

        <SettingsTabs />

        <Panel title="Organization details">
          <p className="p-6 text-sm text-muted-foreground">
            No organization is currently selected.
          </p>
        </Panel>
      </>
    );
  }

  const previewUrl = selectedFile ? URL.createObjectURL(selectedFile) : removeLogo ? null : logoUrl;

  return (
    <>
      <PageHeading title="Settings" description="Your organization, all in one place." />

      <SettingsTabs />

      <div className="max-w-3xl">
        {!admin && (
          <div className="mb-5">
            <SampleNotice>
              Only organization admins can update these settings. You can view your organization's
              details as a member.
            </SampleNotice>
          </div>
        )}

        <Panel
          title="Organization details"
          description="Manage your organization's identity and workspace information."
        >
          <form onSubmit={submit} className="space-y-5 p-6">
            <div className="flex flex-wrap items-center gap-4">
              {previewUrl ? (
                <img
                  src={previewUrl}
                  alt={`${currentOrganization.name} logo`}
                  className="size-16 rounded-xl border object-cover"
                />
              ) : (
                <span className="org-monogram !size-16 !bg-info-soft !text-2xl !text-primary">
                  {name.trim().charAt(0).toUpperCase() || "?"}
                </span>
              )}

              <div className="space-y-2">
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={!admin || saving}
                    onClick={() => fileInput.current?.click()}
                  >
                    <Upload />
                    Upload logo
                  </Button>

                  {(previewUrl || logoUrl) && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      disabled={!admin || saving}
                      onClick={() => {
                        setSelectedFile(null);
                        setRemoveLogo(true);
                        setLogoUrl(null);
                        setError("");
                      }}
                    >
                      <Trash2 />
                      Remove
                    </Button>
                  )}
                </div>

                <p className="text-[10px] text-muted-foreground">
                  PNG, JPEG, or WebP · Maximum 2 MB
                </p>

                <input
                  ref={fileInput}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  disabled={!admin || saving}
                  onChange={(event) => {
                    handleLogoChange(event.target.files?.[0]);
                    event.target.value = "";
                  }}
                />
              </div>
            </div>

            <Field label="Organization name" htmlFor="settings-org-name">
              <Input
                id="settings-org-name"
                required
                maxLength={100}
                disabled={!admin || saving}
                value={name}
                onChange={(event) => setName(event.target.value)}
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
                disabled={!admin || saving}
                value={slug}
                onChange={(event) => setSlug(event.target.value)}
              />
            </Field>

            <Field label="Organization description" htmlFor="settings-org-description">
              <Textarea
                id="settings-org-description"
                rows={4}
                maxLength={500}
                disabled={!admin || saving}
                value={description}
                onChange={(event) => setDescription(event.target.value)}
              />
            </Field>

            {error && (
              <p className="form-error" role="alert">
                {error}
              </p>
            )}

            <div className="form-actions">
              <Button
                type="button"
                variant="outline"
                disabled={!admin || saving}
                onClick={() => {
                  setName(currentOrganization.name);
                  setSlug(currentOrganization.slug);
                  setDescription(currentOrganization.description ?? "");
                  setLogoUrl(currentOrganization.logo_url);
                  setSelectedFile(null);
                  setRemoveLogo(false);
                  setError("");
                }}
              >
                Cancel
              </Button>

              <LoadingButton loading={saving || !admin}>Save organization</LoadingButton>
            </div>
          </form>
        </Panel>

        <div className="mt-6 border-t pt-5">
          <div className="flex items-center gap-2 text-xs font-medium">
            <ShieldCheck className="size-4 text-success" />
            Organization membership
          </div>

          <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
            Your role is {currentRole}. Leads, private notes, and teammates are associated with this
            organization.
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
