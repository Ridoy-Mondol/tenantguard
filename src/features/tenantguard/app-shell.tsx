// "use client";

// import Link from "next/link";
// import { usePathname } from "next/navigation";
// import { useState, type ReactNode } from "react";
// import {
//   LayoutDashboard,
//   Users,
//   ContactRound,
//   CreditCard,
//   ShieldCheck,
//   Settings,
//   ChevronsUpDown,
//   Plus,
//   ChevronRight,
//   PanelLeftClose,
//   PanelLeftOpen,
//   Menu,
//   X,
//   Bell,
//   Search,
//   ArrowUpRight,
//   Check,
//   LogIn,
//   CircleHelp,
//   Building2,
//   Sparkles,
//   ChevronDown,
// } from "lucide-react";
// import { Button } from "@/components/ui/button";
// import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
// import {
//   DropdownMenu,
//   DropdownMenuTrigger,
//   DropdownMenuContent,
//   DropdownMenuItem,
//   DropdownMenuLabel,
//   DropdownMenuSeparator,
// } from "@/components/ui/dropdown-menu";
// import { Avatar, SearchInput, Status, EmptyState } from "./shared";
// import { useDemo } from "./demo-store";
// import { selectOrganizationLeads } from "./types";
// const navigation = [
//   { title: "Overview", to: "/", icon: LayoutDashboard },
//   { title: "Leads", to: "/leads", icon: ContactRound },
//   { title: "Team members", to: "/team", icon: Users },
//   { title: "Billing", to: "/billing", icon: CreditCard },
//   { title: "Security report", to: "/security", icon: ShieldCheck },
// ] as const;
// const publicPaths = ["/login", "/signup", "/forgot-password", "/reset-password", "/onboarding"];
// export function Brand() {
//   return (
//     <Link href="/" className="brand">
//       <span className="brand-mark">
//         <ShieldCheck />
//       </span>
//       <span className="sidebar-text">
//         TenantGuard<span className="text-success">.</span>
//       </span>
//     </Link>
//   );
// }

// export function AppShell({ children }: { children: ReactNode }) {
//   const path = usePathname();
//   const demo = useDemo();
//   const [collapsed, setCollapsed] = useState(false);
//   const [mobile, setMobile] = useState(false);
//   const [searchOpen, setSearchOpen] = useState(false);
//   const [search, setSearch] = useState("");
//   const [help, setHelp] = useState(false);
//   const [read, setRead] = useState(false);
//   if (publicPaths.includes(path)) return <>{children}</>;
//   const current = navigation.find((item) =>
//     item.to === "/" ? path === "/" : path.startsWith(item.to),
//   );
//   const title = current?.title ?? (path.startsWith("/settings") ? "Settings" : "TenantGuard");
//   const leads = selectOrganizationLeads(demo.leads, demo.organizationId);
//   return (
//     <div className={`${collapsed ? "app-collapsed" : ""} ${mobile ? "app-mobile-open" : ""}`}>
//       {mobile && <div className="mobile-overlay" onClick={() => setMobile(false)} />}
//       <aside className="app-sidebar" aria-label="Main navigation">
//         <div className="relative">
//           <Brand />
//           <Button
//             variant="sidebar"
//             size="icon"
//             className="absolute right-2 top-6 md:hidden"
//             aria-label="Close navigation"
//             onClick={() => setMobile(false)}
//           >
//             <X />
//           </Button>
//         </div>
//         <DropdownMenu>
//           <DropdownMenuTrigger asChild>
//             <Button variant="sidebar" className="org-switch" aria-label="Switch organization">
//               <span className="org-monogram">{demo.organization.name[0]}</span>
//               <span className="sidebar-text min-w-0 flex-1 text-left">
//                 <span className="block truncate text-xs font-semibold">
//                   {demo.organization.name}
//                 </span>
//                 <span className="mt-1 block text-[10px] text-sidebar-muted">
//                   {demo.role} workspace
//                 </span>
//               </span>
//               <ChevronsUpDown className="sidebar-text size-3.5" />
//             </Button>
//           </DropdownMenuTrigger>
//           <DropdownMenuContent align="start" className="w-60">
//             <DropdownMenuLabel className="text-xs text-muted-foreground">
//               Sample organizations
//             </DropdownMenuLabel>
//             {demo.organizations.map((org) => (
//               <DropdownMenuItem
//                 key={org.id}
//                 onClick={() => {
//                   demo.setOrganizationId(org.id);
//                   setMobile(false);
//                 }}
//               >
//                 <Building2 />
//                 <span className="truncate">{org.name}</span>
//                 {org.id === demo.organizationId && <Check className="ml-auto" />}
//               </DropdownMenuItem>
//             ))}
//             <DropdownMenuSeparator />
//             <DropdownMenuItem asChild>
//               <Link href="/onboarding" onClick={() => setMobile(false)}>
//                 <Plus />
//                 Create organization
//               </Link>
//             </DropdownMenuItem>
//           </DropdownMenuContent>
//         </DropdownMenu>
//         <div className="nav-section-label">Workspace</div>
//         <nav>
//           {navigation.map((item) => (
//             <Link
//               key={item.to}
//               href={item.to}
//               title={collapsed ? item.title : undefined}
//               onClick={() => setMobile(false)}
//               className={`nav-link ${title === item.title ? "active" : ""}`}
//             >
//               <item.icon />
//               <span className="sidebar-text">{item.title}</span>
//               {item.to === "/leads" && <span className="nav-count">{leads.length}</span>}
//               {item.to === "/security" && (
//                 <span className="ml-auto size-1.5 rounded-full bg-success sidebar-text" />
//               )}
//             </Link>
//           ))}
//         </nav>
//         <div className="nav-section-label mt-8">Manage</div>
//         <Link
//           href="/settings/profile"
//           onClick={() => setMobile(false)}
//           className={`nav-link ${title === "Settings" ? "active" : ""}`}
//           title={collapsed ? "Settings" : undefined}
//         >
//           <Settings />
//           <span className="sidebar-text">Settings</span>
//         </Link>
//         <Button
//           variant="sidebar"
//           className="nav-link justify-start"
//           onClick={() => setHelp(true)}
//           title="Help and support"
//         >
//           <CircleHelp />
//           <span className="sidebar-text">Help & support</span>
//           <ArrowUpRight className="sidebar-text ml-auto !size-3.5" />
//         </Button>
//         <div className="mt-auto">
//           <div className="sidebar-plan">
//             <div className="flex items-center justify-between text-xs font-semibold">
//               <span className="flex items-center gap-2">
//                 <Sparkles className="size-4 text-success" />A little more possibility
//               </span>
//             </div>
//             <p className="mt-2 text-[11px] leading-relaxed text-sidebar-muted">
//               More leads. More teammates.
//               <br />
//               Room for your next chapter.
//             </p>
//             <Link href="/billing" onClick={() => setMobile(false)} className="plan-link">
//               Explore Pro <ArrowUpRight className="size-3.5" />
//             </Link>
//           </div>
//           <DropdownMenu>
//             <DropdownMenuTrigger asChild>
//               <Button
//                 variant="sidebar"
//                 className="sidebar-profile h-auto w-full justify-start rounded-none"
//                 aria-label="Open profile menu"
//               >
//                 <Avatar name={demo.profile.display_name} tone={2} />
//                 <span className="sidebar-text min-w-0 flex-1 text-left">
//                   <span className="block truncate text-xs font-semibold">
//                     {demo.profile.display_name}
//                   </span>
//                   <span className="mt-1 block truncate text-[10px] text-sidebar-muted">
//                     {demo.profile.email}
//                   </span>
//                 </span>
//                 <ChevronsUpDown className="sidebar-text !size-3.5" />
//               </Button>
//             </DropdownMenuTrigger>
//             <DropdownMenuContent side="top" className="w-56">
//               <DropdownMenuLabel>Sample profile</DropdownMenuLabel>
//               <DropdownMenuItem asChild>
//                 <Link href="/settings/profile">
//                   <Settings />
//                   Profile settings
//                 </Link>
//               </DropdownMenuItem>
//               <DropdownMenuSeparator />
//               <DropdownMenuItem asChild>
//                 <Link href="/login">
//                   <LogIn />
//                   View sign-in
//                 </Link>
//               </DropdownMenuItem>
//             </DropdownMenuContent>
//           </DropdownMenu>
//         </div>
//       </aside>
//       <div className="app-main">
//         <header className="app-header">
//           <div className="flex items-center gap-3">
//             <Button
//               variant="ghost"
//               size="icon"
//               className="hidden md:inline-flex"
//               title={collapsed ? "Expand navigation" : "Collapse navigation"}
//               aria-label={collapsed ? "Expand navigation" : "Collapse navigation"}
//               onClick={() => setCollapsed(!collapsed)}
//             >
//               {collapsed ? <PanelLeftOpen /> : <PanelLeftClose />}
//             </Button>
//             <Button
//               variant="ghost"
//               size="icon"
//               className="md:hidden"
//               aria-label="Open navigation"
//               onClick={() => setMobile(true)}
//             >
//               <Menu />
//             </Button>
//             <span className="hidden items-center gap-3 text-xs text-muted-foreground sm:flex">
//               Workspace
//               <ChevronRight className="size-3" />
//               <span className="font-medium text-foreground">{title}</span>
//             </span>
//             <span className="text-sm font-medium sm:hidden">{title}</span>
//           </div>
//           <div className="flex items-center gap-2 sm:gap-4">
//             <span className="status status-contacted hidden sm:inline-flex">
//               <span className="status-dot" />
//               Demo workspace
//             </span>
//             <Button
//               variant="ghost"
//               size="icon"
//               title="Search workspace"
//               aria-label="Search workspace"
//               onClick={() => setSearchOpen(true)}
//             >
//               <Search className="text-muted-foreground" />
//             </Button>
//             <DropdownMenu>
//               <DropdownMenuTrigger asChild>
//                 <Button variant="ghost" size="icon" className="relative" aria-label="Notifications">
//                   <Bell className="text-muted-foreground" />
//                   {!read && (
//                     <span className="absolute right-2 top-2 size-1.5 rounded-full bg-primary" />
//                   )}
//                 </Button>
//               </DropdownMenuTrigger>
//               <DropdownMenuContent align="end" className="w-72">
//                 <DropdownMenuLabel className="flex items-center justify-between">
//                   Notifications
//                   <span className="text-[10px] font-normal text-muted-foreground">
//                     Sample activity
//                   </span>
//                 </DropdownMenuLabel>
//                 <DropdownMenuSeparator />
//                 {read ? (
//                   <div className="p-4 text-center text-xs text-muted-foreground">
//                     You're all caught up.
//                   </div>
//                 ) : (
//                   <>
//                     <DropdownMenuItem asChild>
//                       <Link href="/leads/lead-1" className="py-3">
//                         <ContactRound />
//                         Olivia Rhye was qualified
//                       </Link>
//                     </DropdownMenuItem>
//                     <DropdownMenuItem asChild>
//                       <Link href="/security" className="py-3">
//                         <ShieldCheck />
//                         Security report is available
//                       </Link>
//                     </DropdownMenuItem>
//                     <DropdownMenuSeparator />
//                     <DropdownMenuItem onClick={() => setRead(true)}>
//                       <Check />
//                       Mark all as read
//                     </DropdownMenuItem>
//                   </>
//                 )}
//               </DropdownMenuContent>
//             </DropdownMenu>
//             <div className="hidden h-6 w-px bg-border sm:block" />
//             <Link href="/settings/profile" aria-label="Profile settings">
//               <Avatar name={demo.profile.display_name} tone={2} />
//             </Link>
//           </div>
//         </header>
//         <main className="app-content">
//           <div key={demo.organizationId}>{children}</div>
//           <footer className="footer">
//             <span>© 2026 TenantGuard. All rights reserved.</span>
//             <span className="flex items-center gap-1.5">
//               <ShieldCheck className="size-3" />
//               Sample workspace · No live integrations
//             </span>
//           </footer>
//         </main>
//       </div>
//       <Dialog open={searchOpen} onOpenChange={setSearchOpen}>
//         <DialogContent className="w-[calc(100%-32px)] rounded-lg">
//           <DialogTitle>Search workspace</DialogTitle>
//           <DialogDescription>Leads in {demo.organization.name}</DialogDescription>
//           <SearchInput value={search} onChange={setSearch} />
//           <div className="max-h-72 overflow-auto">
//             {leads
//               .filter((lead) =>
//                 `${lead.name} ${lead.company} ${lead.email}`
//                   .toLowerCase()
//                   .includes(search.toLowerCase()),
//               )
//               .map((lead) => (
//                 <Link
//                   href={`/leads/${lead.id}`}
//                   key={lead.id}
//                   onClick={() => setSearchOpen(false)}
//                   className="flex items-center gap-3 rounded-md p-3 hover:bg-muted"
//                 >
//                   <Avatar name={lead.name} />
//                   <div className="flex-1">
//                     <p className="text-sm font-medium">{lead.name}</p>
//                     <p className="text-xs text-muted-foreground">{lead.company}</p>
//                   </div>
//                   <Status value={lead.status} />
//                 </Link>
//               ))}
//             {!leads.some((lead) =>
//               `${lead.name} ${lead.company} ${lead.email}`
//                 .toLowerCase()
//                 .includes(search.toLowerCase()),
//             ) && <EmptyState title="No results" description="No leads match this search." />}
//           </div>
//         </DialogContent>
//       </Dialog>
//       <Dialog open={help} onOpenChange={setHelp}>
//         <DialogContent className="w-[calc(100%-32px)] rounded-lg">
//           <DialogTitle>Help & support</DialogTitle>
//           <DialogDescription>TenantGuard preview workspace</DialogDescription>
//           <div className="space-y-4 text-sm leading-relaxed">
//             <p>
//               This workspace contains fictional organizations, contacts, and security reports.
//               Changes last for this session only.
//             </p>
//             <p className="text-muted-foreground">
//               Authentication, database operations, email invitations, and Stripe billing have not
//               been connected. No real security tests have run.
//             </p>
//             <Button asChild variant="outline" onClick={() => setHelp(false)}>
//               <Link href="/security">
//                 <ShieldCheck />
//                 View sample security report
//               </Link>
//             </Button>
//           </div>
//         </DialogContent>
//       </Dialog>
//     </div>
//   );
// }





"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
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

import { Avatar, SearchInput, Status, EmptyState } from "./shared";
import { useDemo } from "./demo-store";
import { OrganizationProvider, useOrganization } from "./organization-store";

const navigation = [
  { title: "Overview", to: "/", icon: LayoutDashboard },
  { title: "Leads", to: "/leads", icon: ContactRound },
  { title: "Team members", to: "/team", icon: Users },
  { title: "Billing", to: "/billing", icon: CreditCard },
  { title: "Security report", to: "/security", icon: ShieldCheck },
] as const;

const publicPaths = ["/login", "/signup", "/forgot-password", "/reset-password", "/onboarding"];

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

  const [collapsed, setCollapsed] = useState(false);
  const [mobile, setMobile] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [help, setHelp] = useState(false);
  const [read, setRead] = useState(false);

  const current = navigation.find((item) =>
    item.to === "/" ? path === "/" : path.startsWith(item.to),
  );

  const title = current?.title ?? (path.startsWith("/settings") ? "Settings" : "TenantGuard");

  // Demo leads are not mixed into real organizations.
  const leads = currentOrganizationId
    ? demo.leads.filter((lead) => lead.organization_id === currentOrganizationId)
    : [];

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
              <span className="org-monogram">{currentOrganization?.name?.[0] ?? "?"}</span>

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
                    <Building2 />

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

              {item.to === "/leads" && <span className="nav-count">{leads.length}</span>}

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
                <Avatar name={demo.profile.display_name} tone={2} />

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
              Demo workspace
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

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" className="relative" aria-label="Notifications">
                  <Bell className="text-muted-foreground" />

                  {!read && (
                    <span className="absolute right-2 top-2 size-1.5 rounded-full bg-primary" />
                  )}
                </Button>
              </DropdownMenuTrigger>

              <DropdownMenuContent align="end" className="w-72">
                <DropdownMenuLabel className="flex items-center justify-between">
                  Notifications
                  <span className="text-[10px] font-normal text-muted-foreground">
                    Sample activity
                  </span>
                </DropdownMenuLabel>

                <DropdownMenuSeparator />

                {read ? (
                  <div className="p-4 text-center text-xs text-muted-foreground">
                    You're all caught up.
                  </div>
                ) : (
                  <>
                    <DropdownMenuItem asChild>
                      <Link href="/leads/lead-1" className="py-3">
                        <ContactRound />
                        Olivia Rhye was qualified
                      </Link>
                    </DropdownMenuItem>

                    <DropdownMenuItem asChild>
                      <Link href="/security" className="py-3">
                        <ShieldCheck />
                        Security report is available
                      </Link>
                    </DropdownMenuItem>

                    <DropdownMenuSeparator />

                    <DropdownMenuItem onClick={() => setRead(true)}>
                      <Check />
                      Mark all as read
                    </DropdownMenuItem>
                  </>
                )}
              </DropdownMenuContent>
            </DropdownMenu>

            <div className="hidden h-6 w-px bg-border sm:block" />

            <Link href="/settings/profile" aria-label="Profile settings">
              <Avatar name={demo.profile.display_name} tone={2} />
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

      <Dialog open={searchOpen} onOpenChange={setSearchOpen}>
        <DialogContent className="w-[calc(100%-32px)] rounded-lg">
          <DialogTitle>Search workspace</DialogTitle>

          <DialogDescription>Leads in {organizationName}</DialogDescription>

          <SearchInput value={search} onChange={setSearch} />

          <div className="max-h-72 overflow-auto">
            {leads
              .filter((lead) =>
                `${lead.name} ${lead.company} ${lead.email}`
                  .toLowerCase()
                  .includes(search.toLowerCase()),
              )
              .map((lead) => (
                <Link
                  href={`/leads/${lead.id}`}
                  key={lead.id}
                  onClick={() => setSearchOpen(false)}
                  className="flex items-center gap-3 rounded-md p-3 hover:bg-muted"
                >
                  <Avatar name={lead.name} />

                  <div className="flex-1">
                    <p className="text-sm font-medium">{lead.name}</p>

                    <p className="text-xs text-muted-foreground">{lead.company}</p>
                  </div>

                  <Status value={lead.status} />
                </Link>
              ))}

            {!leads.some((lead) =>
              `${lead.name} ${lead.company} ${lead.email}`
                .toLowerCase()
                .includes(search.toLowerCase()),
            ) && <EmptyState title="No results" description="No leads match this search." />}
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={help} onOpenChange={setHelp}>
        <DialogContent className="w-[calc(100%-32px)] rounded-lg">
          <DialogTitle>Help & support</DialogTitle>

          <DialogDescription>TenantGuard preview workspace</DialogDescription>

          <div className="space-y-4 text-sm leading-relaxed">
            <p>
              This workspace contains fictional organizations, contacts, and security reports.
              Changes last for this session only.
            </p>

            <p className="text-muted-foreground">
              Authentication, database operations, email invitations, and Stripe billing have not
              been connected. No real security tests have run.
            </p>

            <Button asChild variant="outline" onClick={() => setHelp(false)}>
              <Link href="/security">
                <ShieldCheck />
                View sample security report
              </Link>
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

