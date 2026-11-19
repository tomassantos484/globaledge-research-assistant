import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link, useLocation } from "wouter";
import {
  Archive,
  BookMarked,
  ChevronDown,
  FileSearch,
  History,
  LayoutDashboard,
  Library,
  LogOut,
  Menu,
  Settings,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { BrandLockup, RuntimeStatusBadge } from "@/components/common";
import { ROLES, useAccess, type Area, type RoleId } from "@/lib/demo-access";
import { usePrefs } from "@/lib/prefs";
import { useResearchStore } from "@/lib/research-store";

type NavItem = { href: string; label: string; area: Area; icon: typeof LayoutDashboard; match?: string[] };

const PRIMARY: NavItem[] = [
  { href: "/", label: "Dashboard", area: "dashboard", icon: LayoutDashboard },
  { href: "/research", label: "Research Workspace", area: "research", icon: FileSearch, match: ["/brief"] },
  { href: "/history", label: "Research History", area: "history", icon: History },
  { href: "/saved", label: "Saved Briefs", area: "saved", icon: BookMarked },
  { href: "/sources", label: "Source Library", area: "sources", icon: Library },
];
const SECONDARY: NavItem[] = [
  { href: "/governance", label: "Compliance & Governance", area: "governance", icon: ShieldCheck, match: ["/disclaimers"] },
  { href: "/settings", label: "Settings", area: "settings", icon: Settings },
];

function isActive(item: NavItem, path: string) {
  if (item.href === "/") return path === "/";
  return path.startsWith(item.href) || !!item.match?.some((m) => path.startsWith(m));
}

function NavList({ items, label, path, onNavigate }: { items: NavItem[]; label: string; path: string; onNavigate?: () => void }) {
  const { can } = useAccess();
  const { active } = useResearchStore();
  const visible = items.filter((item) => can(item.area));
  if (!visible.length) return null;
  return (
    <div className="nav-group">
      <p className="nav-group-label">{label}</p>
      <ul>
        {visible.map((item) => {
          const current = isActive(item, path);
          const Icon = item.icon;
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                className={`nav-link ${current ? "is-active" : ""}`}
                aria-current={current ? "page" : undefined}
                onClick={onNavigate}
                data-testid={`link-nav-${item.area}`}
              >
                <Icon size={16} aria-hidden="true" />
                <span>{item.label}</span>
                {item.area === "research" && active.kind === "loading" && (
                  <span className="nav-pulse" aria-label="Research in progress" />
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function SidebarContent({ path, onNavigate }: { path: string; onNavigate?: () => void }) {
  const { role } = useAccess();
  return (
    <div className="sidebar-inner">
      <Link href="/" className="sidebar-brand" onClick={onNavigate} aria-label="GlobalEdge Research dashboard">
        <BrandLockup inverse />
      </Link>
      <nav aria-label="Primary">
        <NavList items={PRIMARY} label="Research" path={path} onNavigate={onNavigate} />
        <NavList items={SECONDARY} label="Administration" path={path} onNavigate={onNavigate} />
      </nav>
      <div className="sidebar-foot">
        <span className="mono-meta">Demonstration access</span>
        <span>{role?.label}</span>
      </div>
    </div>
  );
}

function ProfileMenu() {
  const { role, enter, signOut } = useAccess();
  const [, navigate] = useLocation();
  if (!role) return null;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="profile-trigger" data-testid="button-profile-menu">
        <span className="avatar" aria-hidden="true">{role.initials}</span>
        <span className="profile-text">
          <span className="profile-name">{role.person}</span>
          <span className="profile-role">{role.label}</span>
        </span>
        <ChevronDown size={14} aria-hidden="true" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="profile-menu">
        <DropdownMenuLabel>
          <span className="block font-semibold">{role.person}</span>
          <span className="block text-xs font-normal text-muted-foreground">Sample identity · demonstration role</span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => navigate("/settings")} data-testid="menu-settings">
          <UserRound size={14} /> Account &amp; Preferences
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuLabel className="text-xs font-medium text-muted-foreground">Switch demonstration role</DropdownMenuLabel>
        <DropdownMenuRadioGroup value={role.id} onValueChange={(value) => { enter(value as RoleId); navigate("/"); }}>
          {Object.values(ROLES).map((r) => (
            <DropdownMenuRadioItem key={r.id} value={r.id} data-testid={`menu-role-${r.id}`}>
              {r.label}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => { signOut(); navigate("/sign-in"); }} data-testid="menu-sign-out">
          <LogOut size={14} /> Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const [location] = useLocation();
  const path = location.replace(/\/+$/, "") || "/";
  const { prefs } = usePrefs();
  const [drawer, setDrawer] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);
  const drawerNavigated = useRef(false);
  const { records, storageFailed } = useResearchStore();
  const liveVerified = records.some((r) => r.result?.mode === "live");
  const previous = useRef(path);

  useEffect(() => {
    if (previous.current === path) return;
    previous.current = path;
    window.scrollTo(0, 0);
    window.requestAnimationFrame(() => {
      const anchor = window.location.hash.slice(1);
      const destination = anchor ? document.getElementById(anchor) : null;
      (destination ?? document.getElementById("page-title"))?.focus({ preventScroll: true });
      destination?.scrollIntoView({ block: "start", behavior: "instant" });
    });
  }, [path]);

  return (
    <div className="app" data-density={prefs.density}>
      <a href="#main" className="skip-link">Skip to content</a>
      <aside className="sidebar no-print" aria-label="Sidebar">
        <SidebarContent path={path} />
      </aside>
      <Sheet open={drawer} onOpenChange={setDrawer}>
        <SheetContent side="left" className="drawer" onCloseAutoFocus={(event) => {
          event.preventDefault();
          const target = drawerNavigated.current
            ? document.getElementById("page-title")
            : menuButton.current;
          target?.focus({ preventScroll: true });
        }}>
          <SheetTitle className="sr-only">Navigation</SheetTitle>
          <SheetDescription className="sr-only">GlobalEdge Research sections</SheetDescription>
          <SidebarContent path={path} onNavigate={() => {
            drawerNavigated.current = true;
            setDrawer(false);
          }} />
        </SheetContent>
      </Sheet>
      <div className="app-main">
        <header className="topbar no-print">
          <button ref={menuButton} type="button" className="icon-btn menu-btn" aria-label="Open navigation" onClick={() => {
            drawerNavigated.current = false;
            setDrawer(true);
          }} data-testid="button-open-nav">
            <Menu size={18} />
          </button>
          <div className="topbar-context">
            <Archive size={14} aria-hidden="true" />
            <span>Historical research records</span>
            <span className="topbar-sep" aria-hidden="true" />
            <span className="mono-meta">Not a live market feed</span>
          </div>
          <div className="topbar-right">
            <RuntimeStatusBadge verifiedLiveResponse={liveVerified} />
            <span className="demo-flag" title="No authentication service is connected">Demo access</span>
            <ProfileMenu />
          </div>
        </header>
        {storageFailed && (
          <div className="storage-warning no-print" role="alert" data-testid="notice-storage-failed">
            Browser storage is unavailable or full. Saved sample briefs and history are now kept for this session only and will clear on reload.
          </div>
        )}
        <main id="main" className="page">{children}</main>
        <footer className="app-footer no-print">
          <span>GlobalEdge Brokerage · Market Intelligence &amp; Research</span>
          <Link href="/governance" className="footer-link">Research disclosures</Link>
        </footer>
      </div>
    </div>
  );
}
