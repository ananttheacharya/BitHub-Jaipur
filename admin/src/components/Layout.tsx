import { useState, type ReactNode } from "react";
import { NavLink } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  Building2,
  CheckSquare,
  Clock,
  FileSearch,
  Film,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Mail,
  Menu,
  Moon,
  ShieldAlert,
  ShieldCheck,
  Sun,
  Users,
  UserCheck,
  X,
  Flag,
} from "lucide-react";
import { useAdminAuth } from "../auth/AuthContext";
import { useTheme } from "../context/ThemeContext";
import { adminApi } from "../api";
import { StatusBadge } from "./StatusBadge";

interface NavItemDef {
  to: string;
  label: string;
  icon: ReactNode;
  adminOnly?: boolean;
  badgeKey?: "roleRequests" | "lfReports" | "pendingActions" | "unavailableVideos";
  section: "operations" | "directory" | "system";
}

const NAV_ITEMS: NavItemDef[] = [
  { to: "/", label: "Overview", icon: <LayoutDashboard size={17} />, section: "operations" },
  {
    to: "/verification",
    label: "Verification Queue",
    icon: <UserCheck size={17} />,
    badgeKey: "roleRequests",
    section: "operations",
  },
  {
    to: "/moderation",
    label: "Moderation",
    icon: <Flag size={17} />,
    badgeKey: "lfReports",
    section: "operations",
  },
  {
    to: "/pending-actions",
    label: "Pending Actions",
    icon: <CheckSquare size={17} />,
    adminOnly: true,
    badgeKey: "pendingActions",
    section: "operations",
  },
  { to: "/clubs", label: "Clubs", icon: <Users size={17} />, section: "directory" },
  {
    to: "/users",
    label: "Users & Roles",
    icon: <ShieldCheck size={17} />,
    adminOnly: true,
    section: "directory",
  },
  {
    to: "/faculty",
    label: "Faculty",
    icon: <GraduationCap size={17} />,
    adminOnly: true,
    section: "directory",
  },
  {
    to: "/rooms",
    label: "Rooms & Timetable",
    icon: <Building2 size={17} />,
    adminOnly: true,
    section: "system",
  },
  {
    to: "/content",
    label: "Content & Videos",
    icon: <Film size={17} />,
    adminOnly: true,
    badgeKey: "unavailableVideos",
    section: "system",
  },
  {
    to: "/email",
    label: "Email",
    icon: <Mail size={17} />,
    adminOnly: true,
    section: "system",
  },
  {
    to: "/audit",
    label: "Audit Log",
    icon: <FileSearch size={17} />,
    adminOnly: true,
    section: "system",
  },
];

export function Layout({ children }: { children: ReactNode }) {
  const {
    me,
    isAdmin,
    mfaVerified,
    idleSecondsLeft,
    absoluteMinutesLeft,
    signOut,
    authMode,
  } = useAdminAuth();
  const { theme, toggleTheme } = useTheme();
  const [mobileOpen, setMobileOpen] = useState(false);

  const overviewQuery = useQuery({
    queryKey: ["admin", "overview"],
    queryFn: () => adminApi.getOverview(),
    staleTime: 30_000,
  });

  const queues = overviewQuery.data?.queues;

  const visibleItems = NAV_ITEMS.filter((item) => !item.adminOnly || isAdmin);
  const idleMins = Math.floor(idleSecondsLeft / 60);
  const idleSecs = idleSecondsLeft % 60;
  const absHours = Math.floor(absoluteMinutesLeft / 60);
  const absMins = absoluteMinutesLeft % 60;

  const renderSection = (section: NavItemDef["section"], heading: string) => {
    const items = visibleItems.filter((i) => i.section === section);
    if (items.length === 0) return null;
    return (
      <div>
        <div className="nav-section-label">{heading}</div>
        {items.map((item) => {
          const count = item.badgeKey && queues ? queues[item.badgeKey] : 0;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === "/"}
              className={({ isActive }) => `nav-item${isActive ? " active" : ""}`}
              onClick={() => setMobileOpen(false)}
            >
              <span className="nav-item-left">
                {item.icon}
                <span>{item.label}</span>
              </span>
              {count > 0 && <span className="nav-count">{count}</span>}
            </NavLink>
          );
        })}
      </div>
    );
  };

  return (
    <div className="admin-shell">
      {mobileOpen && (
        <div
          className="sidebar-scrim"
          onClick={() => setMobileOpen(false)}
          aria-hidden="true"
        />
      )}

      <aside className={`admin-sidebar${mobileOpen ? " open" : ""}`} aria-label="Admin navigation">
        <div className="sidebar-brand">
          <div className="brand-mark">
            <div className="brand-badge">BH</div>
            <div>
              <div className="brand-title">BitHub Admin</div>
              <div className="brand-sub">Prospero Gateway</div>
            </div>
          </div>
          <button
            type="button"
            className="btn btn-quiet btn-sm mobile-menu-btn"
            onClick={() => setMobileOpen(false)}
            aria-label="Close menu"
          >
            <X size={18} />
          </button>
        </div>

        <nav className="sidebar-nav">
          {renderSection("operations", "Queues & Safety")}
          {renderSection("directory", "Directory & Roles")}
          {renderSection("system", "Data & Infrastructure")}
        </nav>

        <div className="sidebar-footer stack-sm" style={{ gap: 4 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span>Session cap</span>
            <span className="mono">
              {absHours}h {String(absMins).padStart(2, "0")}m
            </span>
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span>Auth mode</span>
            <span className="mono">{authMode === "clerk" ? "Clerk OTP" : "Dev Token"}</span>
          </div>
        </div>
      </aside>

      <div className="admin-main-col">
        <header className="admin-topbar">
          <div className="topbar-left">
            <button
              type="button"
              className="btn btn-quiet btn-sm mobile-menu-btn"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
            >
              <Menu size={18} />
            </button>
            <StatusBadge tone={mfaVerified ? "success" : "danger"}>
              {mfaVerified ? <ShieldCheck size={13} /> : <ShieldAlert size={13} />}
              {mfaVerified ? "TOTP MFA Verified" : "MFA Required"}
            </StatusBadge>
            <span
              className="badge badge-neutral mono"
              title="Automatic idle timeout after 15 minutes of inactivity"
            >
              <Clock size={12} /> Idle {idleMins}:{String(idleSecs).padStart(2, "0")}
            </span>
          </div>

          <div className="topbar-right">
            <span style={{ fontSize: 13, color: "var(--text-muted)" }}>
              <strong style={{ color: "var(--text-strong)" }}>
                {me?.displayName || me?.email}
              </strong>{" "}
              <StatusBadge status={isAdmin ? "admin" : "organizer"} />
            </span>

            <button
              type="button"
              className="btn btn-sm"
              onClick={toggleTheme}
              title={`Switch to ${theme === "dark" ? "light" : "dark"} theme`}
            >
              {theme === "dark" ? <Sun size={14} /> : <Moon size={14} />}
              <span>{theme === "dark" ? "Light" : "Dark"}</span>
            </button>

            <button
              type="button"
              className="btn btn-sm"
              onClick={() => void signOut("You signed out of the Admin Gateway.")}
            >
              <LogOut size={14} /> Sign out
            </button>
          </div>
        </header>

        <main className="admin-content">{children}</main>
      </div>
    </div>
  );
}
