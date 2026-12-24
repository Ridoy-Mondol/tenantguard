"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import {
  LayoutDashboard,
  Users,
  ContactRound,
  CreditCard,
  ShieldCheck,
  Settings,
  ChevronsUpDown,
  Plus,
  ChevronRight,
  PanelLeftClose,
  PanelLeftOpen,
  Menu,
  X,
  Bell,
  Search,
  ArrowUpRight,
  Check,
  LogIn,
  CircleHelp,
  Building2,
  Sparkles,
  Mail,
  LockKeyhole,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";

import { createClient } from "@/lib/supabase/client";
import { Avatar, SearchInput, Status, EmptyState } from "./shared";
import { useDemo } from "./demo-store";
import { OrganizationProvider, useOrganization } from "./organization-store";

const navigation = [
  { title: "Overview", to: "/", icon: LayoutDashboard },
  { title: "Leads", to: "/leads", icon: ContactRound },
  { title: "Team members", to: "/team", icon: Users },
  { title: "Billing", to: "/billing", icon: CreditCard },
  { title: "Security reports", to: "/security", icon: ShieldCheck },
] as const;

const publicPaths = [
  "/login",
  "/signup",
  "/forgot-password",
  "/reset-password",
  "/invite/accept",
  "/invite/accept-existing",
  "/invite/set-password",
  "/onboarding",
];

interface SearchLead {
  id: string;
  name: string;
  email: string;
  company: string;
  status: string;
  created_at: string;
}

interface AppNotification {
  id: string;
  organization_id: string | null;
  type: "welcome" | "security" | "invitation" | "organization" | "lead";
  title: string;
  message: string;
  entity_type: string | null;
  entity_id: string | null;
  metadata: Record<string, unknown> | null;
  read_at: string | null;
  created_at: string;
}

function getNotificationHref(notification: AppNotification) {
  if (notification.type === "invitation" && notification.entity_id) {
    return `/invite/accept-existing?invitation_id=${encodeURIComponent(notification.entity_id)}`;
  }

  if (notification.type === "lead" && notification.entity_id) {
    return `/leads/${notification.entity_id}`;
  }

  if (notification.type === "organization") {
    return "/team";
  }

  if (notification.type === "security") {
    return "/security";
  }

  return "/";
}

function getNotificationIcon(type: AppNotification["type"]) {
  switch (type) {
    case "invitation":
      return Mail;

    case "organization":
      return Users;

    case "lead":
      return ContactRound;

    case "security":
      return LockKeyhole;

    case "welcome":
    default:
      return Sparkles;
  }
}

export function Brand() {
  return (
    <Link href="/" className="brand">
      <span className="brand-mark">
        <ShieldCheck />
      </span>

      <span className="sidebar-text">
        TenantGuard<span className="text-success">.</span>
      </span>
    </Link>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const path = usePathname();

  if (publicPaths.includes(path)) {
    return <>{children}</>;
  }

  return (
    <OrganizationProvider>
      <AppShellContent path={path}>{children}</AppShellContent>
    </OrganizationProvider>
  );
}

function AppShellContent({ children, path }: { children: ReactNode; path: string }) {
  const demo = useDemo();

  const {
    organizations,
    currentOrganization,
    currentOrganizationId,
    currentRole,
    loading: organizationsLoading,
    error: organizationError,
    switchOrganization,
    refreshOrganizations,
  } = useOrganization();

  const [supabase] = useState(() => createClient());

  const [profileAvatarUrl, setProfileAvatarUrl] = useState<string | null>(null);
  const [leadCount, setLeadCount] = useState(0);
  const [collapsed, setCollapsed] = useState(false);
  const [mobile, setMobile] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [searchResults, setSearchResults] = useState<SearchLead[]>([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [help, setHelp] = useState(false);

  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [notificationsLoading, setNotificationsLoading] = useState(true);

  const unreadCount = notifications.filter((notification) => !notification.read_at).length;

  // Search real leads, always scoped to the active organization.
  useEffect(() => {
    if (!searchOpen) return;

    let active = true;
    setSearchLoading(true);
    setSearchError(null);

    const timeout = window.setTimeout(async () => {
      if (!currentOrganizationId) {
        if (active) {
          setSearchResults([]);
          setSearchLoading(false);
        }
        return;
      }

      const columns = ["name", "email", "company"] as const;
      const term = search.trim();

      const requests = term
        ? await Promise.all(
            columns.map((column) =>
              supabase
                .from("leads")
                .select("id, name, email, company, status, created_at")
                .eq("organization_id", currentOrganizationId)
                .ilike(column, `%${term}%`)
                .order("created_at", { ascending: false })
                .limit(8),
            ),
          )
        : [
            await supabase
              .from("leads")
              .select("id, name, email, company, status, created_at")
              .eq("organization_id", currentOrganizationId)
              .order("created_at", { ascending: false })
              .limit(8),
          ];

      if (!active) return;

      const failedRequest = requests.find((result) => result.error);
      if (failedRequest?.error) {
        console.error("Failed to search workspace leads:", failedRequest.error);
        setSearchResults([]);
        setSearchError("Couldn't search leads right now. Please try again.");
        setSearchLoading(false);
        return;
      }

      const uniqueLeads = new Map<string, SearchLead>();
      for (const result of requests) {
        for (const lead of result.data ?? []) {
          uniqueLeads.set(lead.id, lead as SearchLead);
        }
      }

      setSearchResults(
        [...uniqueLeads.values()]
          .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at))
          .slice(0, 8),
      );
      setSearchLoading(false);
    }, 250);

    return () => {
      active = false;
      window.clearTimeout(timeout);
    };
  }, [currentOrganizationId, search, searchOpen, supabase]);

  // Load the authenticated user's real profile photo.
  useEffect(() => {
    let active = true;
    let channel: ReturnType<typeof supabase.channel> | null = null;

    async function loadProfileAvatar() {
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (!active) return;

      if (userError || !user) {
        setProfileAvatarUrl(null);
        return;
      }

      const { data, error } = await supabase
        .from("profiles")
        .select("avatar_url")
        .eq("id", user.id)
        .maybeSingle();

      if (!active) return;

      if (error) {
        console.error("Failed to load profile avatar:", error);
        return;
      }

      setProfileAvatarUrl(data?.avatar_url ?? null);

      channel = supabase
        .channel(`profile-avatar-${user.id}`)
        .on(
          "postgres_changes",
          {
            event: "UPDATE",
            schema: "public",
            table: "profiles",
            filter: `id=eq.${user.id}`,
          },
          (payload) => {
            if (active) {
              setProfileAvatarUrl((payload.new as { avatar_url: string | null }).avatar_url);
            }
          },
        )
        .subscribe();
    }

    void loadProfileAvatar();

    return () => {
      active = false;

      if (channel) {
        void supabase.removeChannel(channel);
      }
    };
  }, [supabase]);

  // Fetch the real lead count for the current organization.
  useEffect(() => {
    let active = true;

    async function fetchLeadCount() {
      if (!currentOrganizationId) {
        setLeadCount(0);
        return;
      }

      const { count, error } = await supabase
        .from("leads")
        .select("id", { count: "exact", head: true })
        .eq("organization_id", currentOrganizationId);

      if (!active) return;

      if (error) {
        setLeadCount(0);
        return;
      }

      setLeadCount(count ?? 0);
    }

    void fetchLeadCount();

    return () => {
      active = false;
    };
  }, [currentOrganizationId, path, supabase]);

  // Load notifications belonging to the authenticated user.
  // Notifications from all organizations remain visible because
  // invitations can exist before the user joins an organization.
  useEffect(() => {
    let active = true;
    let channel: ReturnType<typeof supabase.channel> | null = null;

    async function loadNotifications(userId: string) {
      const { data, error } = await supabase
        .from("notifications")
        .select(
          [
            "id",
            "organization_id",
            "type",
            "title",
            "message",
            "entity_type",
            "entity_id",
            "metadata",
            "read_at",
            "created_at",
          ].join(", "),
        )
        .eq("user_id", userId)
        .order("created_at", { ascending: false })
        .limit(20);

      if (!active) return;

      if (error) {
        console.error("Failed to load notifications:", error);
        return;
      }

      setNotifications((data ?? []) as unknown as AppNotification[]);
    }

    async function initializeNotifications() {
      setNotificationsLoading(true);

      const {
        data: { user },
        error,
      } = await supabase.auth.getUser();

      if (!active) return;

      if (error || !user) {
        setNotifications([]);
        setNotificationsLoading(false);
        return;
      }

      await loadNotifications(user.id);

      if (!active) return;

      channel = supabase
        .channel(`notifications-${user.id}`)
        .on(
          "postgres_changes",
          {
            event: "*",
            schema: "public",
            table: "notifications",
            filter: `user_id=eq.${user.id}`,
          },
          () => {
            void loadNotifications(user.id);
          },
        )
        .subscribe();

      setNotificationsLoading(false);
    }

    void initializeNotifications();

    return () => {
      active = false;

      if (channel) {
        void supabase.removeChannel(channel);
      }
    };
  }, [supabase]);

  // Mark one notification as read.
  async function markNotificationRead(notificationId: string) {
    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError || !user) return;

    const readAt = new Date().toISOString();

    const { error } = await supabase
      .from("notifications")
      .update({ read_at: readAt })
      .eq("id", notificationId)
      .eq("user_id", user.id)
      .is("read_at", null);

    if (error) {
      console.error("Failed to mark notification as read:", error);
      return;
    }

    setNotifications((current) =>
      current.map((notification) =>
        notification.id === notificationId ? { ...notification, read_at: readAt } : notification,
      ),
    );
  }

  // Mark every unread notification as read.
  async function markAllNotificationsRead() {
    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError || !user) return;

    const readAt = new Date().toISOString();

    const { error } = await supabase
      .from("notifications")
      .update({ read_at: readAt })
      .eq("user_id", user.id)
      .is("read_at", null);

    if (error) {
      console.error("Failed to mark notifications as read:", error);
      return;
    }

    setNotifications((current) =>
      current.map((notification) => ({
        ...notification,
        read_at: notification.read_at ?? readAt,
      })),
    );
  }

  const current = navigation.find((item) =>
    item.to === "/" ? path === "/" : path.startsWith(item.to),
  );

  const title = current?.title ?? (path.startsWith("/settings") ? "Settings" : "TenantGuard");

  const organizationName =
    currentOrganization?.name ??
    (organizationsLoading ? "Loading organization..." : "No organization");

  return (
    <div className={`${collapsed ? "app-collapsed" : ""} ${mobile ? "app-mobile-open" : ""}`}>
      {mobile && <div className="mobile-overlay" onClick={() => setMobile(false)} />}

      <aside className="app-sidebar" aria-label="Main navigation">
        <div className="relative">
          <Brand />

          <Button
            variant="sidebar"
            size="icon"
            className="absolute right-2 top-6 md:hidden"
            aria-label="Close navigation"
            onClick={() => setMobile(false)}
          >
            <X />
          </Button>
        </div>

        {/* Real Supabase organization switcher */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="sidebar"
              className="org-switch"
              aria-label="Switch organization"
              disabled={organizationsLoading}
            >
              {currentOrganization?.logo_url ? (
                <img
                  src={currentOrganization.logo_url}
                  alt={`${currentOrganization.name} logo`}
                  className="org-monogram size-8 rounded-lg object-cover"
                />
              ) : (
                <span className="org-monogram">
                  {currentOrganization?.name?.[0]?.toUpperCase() ?? "?"}
                </span>
              )}

              <span className="sidebar-text min-w-0 flex-1 text-left">
                <span className="block truncate text-xs font-semibold">{organizationName}</span>

                <span className="mt-1 block text-[10px] text-sidebar-muted">
                  {currentRole
                    ? `${currentRole} workspace`
                    : organizationsLoading
                      ? "Loading..."
                      : "No membership"}
                </span>
              </span>

              <ChevronsUpDown className="sidebar-text size-3.5" />
            </Button>
          </DropdownMenuTrigger>

          <DropdownMenuContent align="start" className="w-60">
            <DropdownMenuLabel className="text-xs text-muted-foreground">
              Your organizations
            </DropdownMenuLabel>

            {organizationsLoading ? (
              <DropdownMenuItem disabled>Loading organizations...</DropdownMenuItem>
            ) : organizationError ? (
              <DropdownMenuItem disabled className="whitespace-normal">
                {organizationError}
              </DropdownMenuItem>
            ) : organizations.length === 0 ? (
              <DropdownMenuItem disabled>No organizations found</DropdownMenuItem>
            ) : (
              organizations.map((organization) => {
                const membershipRole =
                  organization.id === currentOrganizationId ? currentRole : null;

                return (
                  <DropdownMenuItem
                    key={organization.id}
                    onClick={() => {
                      switchOrganization(organization.id);
                      setMobile(false);
                    }}
                  >
                    {organization.logo_url ? (
                      <img
                        src={organization.logo_url}
                        alt=""
                        className="size-7 rounded-md object-cover"
                      />
                    ) : (
                      <span className="flex size-7 shrink-0 items-center justify-center rounded-md bg-muted text-xs font-semibold">
                        {organization.name[0]?.toUpperCase() ?? "?"}
                      </span>
                    )}

                    <span className="min-w-0 flex-1 truncate">{organization.name}</span>

                    {membershipRole && (
                      <span className="text-[10px] text-muted-foreground">{membershipRole}</span>
                    )}

                    {organization.id === currentOrganizationId && <Check className="ml-auto" />}
                  </DropdownMenuItem>
                );
              })
            )}

            <DropdownMenuSeparator />

            <DropdownMenuItem
              onClick={() => void refreshOrganizations()}
              disabled={organizationsLoading}
            >
              <Building2 />
              Refresh organizations
            </DropdownMenuItem>

            <DropdownMenuItem asChild>
              <Link href="/onboarding" onClick={() => setMobile(false)}>
                <Plus />
                Create organization
              </Link>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        <div className="nav-section-label">Workspace</div>

        <nav>
          {navigation.map((item) => (
            <Link
              key={item.to}
              href={item.to}
              title={collapsed ? item.title : undefined}
              onClick={() => setMobile(false)}
              className={`nav-link ${title === item.title ? "active" : ""}`}
            >
              <item.icon />

              <span className="sidebar-text">{item.title}</span>

              {item.to === "/leads" && <span className="nav-count">{leadCount}</span>}

              {item.to === "/security" && (
                <span className="ml-auto size-1.5 rounded-full bg-success sidebar-text" />
              )}
            </Link>
          ))}
        </nav>

        <div className="nav-section-label mt-8">Manage</div>

        <Link
          href="/settings/profile"
          onClick={() => setMobile(false)}
          className={`nav-link ${title === "Settings" ? "active" : ""}`}
          title={collapsed ? "Settings" : undefined}
        >
          <Settings />
          <span className="sidebar-text">Settings</span>
        </Link>

        <Button
          variant="sidebar"
          className="nav-link justify-start"
          onClick={() => setHelp(true)}
          title="Help and support"
        >
          <CircleHelp />
          <span className="sidebar-text">Help & support</span>
          <ArrowUpRight className="sidebar-text ml-auto !size-3.5" />
        </Button>

        <div className="mt-auto">
          <div className="sidebar-plan">
            <div className="flex items-center justify-between text-xs font-semibold">
              <span className="flex items-center gap-2">
                <Sparkles className="size-4 text-success" />A little more possibility
              </span>
            </div>

            <p className="mt-2 text-[11px] leading-relaxed text-sidebar-muted">
              More leads. More teammates.
              <br />
              Room for your next chapter.
            </p>

            <Link href="/billing" onClick={() => setMobile(false)} className="plan-link">
              Explore Pro <ArrowUpRight className="size-3.5" />
            </Link>
          </div>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="sidebar"
                className="sidebar-profile h-auto w-full justify-start rounded-none"
                aria-label="Open profile menu"
              >
                <Avatar name={demo.profile.display_name} tone={2} src={profileAvatarUrl} />

                <span className="sidebar-text min-w-0 flex-1 text-left">
                  <span className="block truncate text-xs font-semibold">
                    {demo.profile.display_name}
                  </span>

                  <span className="mt-1 block truncate text-[10px] text-sidebar-muted">
                    {demo.profile.email}
                  </span>
                </span>

                <ChevronsUpDown className="sidebar-text !size-3.5" />
              </Button>
            </DropdownMenuTrigger>

            <DropdownMenuContent side="top" className="w-56">
              <DropdownMenuLabel>Sample profile</DropdownMenuLabel>

              <DropdownMenuItem asChild>
                <Link href="/settings/profile">
                  <Settings />
                  Profile settings
                </Link>
              </DropdownMenuItem>

              <DropdownMenuSeparator />

              <DropdownMenuItem asChild>
                <Link href="/login">
                  <LogIn />
                  View sign-in
                </Link>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </aside>

      <div className="app-main">
        <header className="app-header">
          <div className="flex items-center gap-3">
            <Button
              variant="ghost"
              size="icon"
              className="hidden md:inline-flex"
              title={collapsed ? "Expand navigation" : "Collapse navigation"}
              aria-label={collapsed ? "Expand navigation" : "Collapse navigation"}
              onClick={() => setCollapsed(!collapsed)}
            >
              {collapsed ? <PanelLeftOpen /> : <PanelLeftClose />}
            </Button>

            <Button
              variant="ghost"
              size="icon"
              className="md:hidden"
              aria-label="Open navigation"
              onClick={() => setMobile(true)}
            >
              <Menu />
            </Button>

            <span className="hidden items-center gap-3 text-xs text-muted-foreground sm:flex">
              Workspace
              <ChevronRight className="size-3" />
              <span className="font-medium text-foreground">{title}</span>
            </span>

            <span className="text-sm font-medium sm:hidden">{title}</span>
          </div>

          <div className="flex items-center gap-2 sm:gap-4">
            <span className="status status-contacted hidden sm:inline-flex">
              <span className="status-dot" />
              {currentOrganization?.name ?? "Your workspace"}
            </span>

            <Button
              variant="ghost"
              size="icon"
              title="Search workspace"
              aria-label="Search workspace"
              onClick={() => setSearchOpen(true)}
            >
              <Search className="text-muted-foreground" />
            </Button>

            {/* Real Supabase notifications */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="relative"
                  aria-label={`Notifications${unreadCount > 0 ? `, ${unreadCount} unread` : ""}`}
                >
                  <Bell className="text-muted-foreground" />

                  {unreadCount > 0 && (
                    <span className="absolute right-1.5 top-1.5 size-2 rounded-full bg-primary" />
                  )}
                </Button>
              </DropdownMenuTrigger>

              <DropdownMenuContent align="end" className="w-80">
                <DropdownMenuLabel className="flex items-center justify-between">
                  <span>Notifications</span>

                  {unreadCount > 0 && (
                    <span className="text-xs font-normal text-muted-foreground">
                      {unreadCount} unread
                    </span>
                  )}
                </DropdownMenuLabel>

                <DropdownMenuSeparator />

                {notificationsLoading ? (
                  <div className="p-4 text-center text-xs text-muted-foreground">
                    Loading notifications...
                  </div>
                ) : notifications.length === 0 ? (
                  <div className="p-4 text-center text-xs text-muted-foreground">
                    You're all caught up.
                  </div>
                ) : (
                  <>
                    <div className="max-h-96 overflow-y-auto">
                      {notifications.map((notification) => {
                        const NotificationIcon = getNotificationIcon(notification.type);

                        return (
                          <DropdownMenuItem
                            key={notification.id}
                            asChild
                            className="cursor-pointer items-start gap-3 whitespace-normal py-3"
                          >
                            <Link
                              href={getNotificationHref(notification)}
                              onClick={() => {
                                if (!notification.read_at) {
                                  void markNotificationRead(notification.id);
                                }
                              }}
                            >
                              <NotificationIcon className="mt-0.5 size-4 shrink-0 text-muted-foreground" />

                              <span className="min-w-0 flex-1 space-y-1">
                                <span className="flex items-center gap-2">
                                  <span className="text-sm font-medium">{notification.title}</span>

                                  {!notification.read_at && (
                                    <span className="size-1.5 shrink-0 rounded-full bg-primary" />
                                  )}
                                </span>

                                <span className="block text-xs leading-relaxed text-muted-foreground">
                                  {notification.message}
                                </span>

                                <span className="block text-[10px] text-muted-foreground">
                                  {new Date(notification.created_at).toLocaleString()}
                                </span>
                              </span>
                            </Link>
                          </DropdownMenuItem>
                        );
                      })}
                    </div>

                    {unreadCount > 0 && (
                      <>
                        <DropdownMenuSeparator />

                        <DropdownMenuItem
                          onSelect={() => {
                            void markAllNotificationsRead();
                          }}
                          className="justify-center text-xs"
                        >
                          <Check className="mr-2 size-3.5" />
                          Mark all as read
                        </DropdownMenuItem>
                      </>
                    )}
                  </>
                )}
              </DropdownMenuContent>
            </DropdownMenu>

            <div className="hidden h-6 w-px bg-border sm:block" />

            <Link href="/settings/profile" aria-label="Profile settings">
              <Avatar name={demo.profile.display_name} tone={2} src={profileAvatarUrl} />
            </Link>
          </div>
        </header>

        <main className="app-content">
          <div key={currentOrganizationId ?? "no-organization"}>{children}</div>

          <footer className="footer">
            <span>© 2026 TenantGuard. All rights reserved.</span>

            <span className="flex items-center gap-1.5">
              <ShieldCheck className="size-3" />
              Manage your organization's customer relationships.
            </span>
          </footer>
        </main>
      </div>

      <Dialog
        open={searchOpen}
        onOpenChange={(open) => {
          setSearchOpen(open);
          if (!open) {
            setSearch("");
            setSearchResults([]);
            setSearchError(null);
          }
        }}
      >
        <DialogContent className="w-[calc(100%-32px)] rounded-lg">
          <DialogTitle>Search workspace</DialogTitle>

          <DialogDescription>
            Search leads in {organizationName} by name, email, or company.
          </DialogDescription>

          <SearchInput value={search} onChange={setSearch} />

          <div className="max-h-72 overflow-auto">
            {searchLoading ? (
              <p className="p-4 text-center text-xs text-muted-foreground">Searching leads...</p>
            ) : searchError ? (
              <p className="p-4 text-center text-xs text-destructive">{searchError}</p>
            ) : searchResults.length > 0 ? (
              searchResults.map((lead) => (
                <Link
                  href={`/leads/${lead.id}`}
                  key={lead.id}
                  onClick={() => setSearchOpen(false)}
                  className="flex items-center gap-3 rounded-md p-3 hover:bg-muted"
                >
                  <Avatar name={lead.name} />

                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{lead.name}</p>
                    <p className="truncate text-xs text-muted-foreground">
                      {lead.company} · {lead.email}
                    </p>
                  </div>

                  <Status value={lead.status} />
                </Link>
              ))
            ) : (
              <EmptyState
                title="No results"
                description={
                  search.trim()
                    ? "No leads match that name, email, or company."
                    : "No leads have been added to this organization yet."
                }
              />
            )}
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={help} onOpenChange={setHelp}>
        <DialogContent className="w-[calc(100%-32px)] rounded-lg">
          <DialogTitle>Help & support</DialogTitle>

          <DialogDescription>TenantGuard workspace</DialogDescription>

          <div className="space-y-4 text-sm leading-relaxed">
            <p>
              TenantGuard brings your organization's leads, team access, subscription billing, and
              security controls together in one workspace.
            </p>

            <p className="text-muted-foreground">
              For help with workspace access or organization settings, contact your organization's
              administrator. Administrators can manage team invitations, member roles, and billing
              from the workspace.
            </p>

            <Button asChild variant="outline" onClick={() => setHelp(false)}>
              <Link href="/security">
                <ShieldCheck />
                View security controls
              </Link>
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
