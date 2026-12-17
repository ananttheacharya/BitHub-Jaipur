import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  AlertTriangle,
  ArrowRight,
  Building2,
  CheckSquare,
  FileSearch,
  FileSpreadsheet,
  Film,
  Flag,
  Mail,
  RefreshCw,
  UserCheck,
  Users,
} from "lucide-react";
import { adminApi, ApiError } from "../api";
import { useAdminAuth } from "../auth/AuthContext";
import { StatusBadge } from "../components/StatusBadge";

export function OverviewPage() {
  const { isAdmin } = useAdminAuth();

  const overviewQuery = useQuery({
    queryKey: ["admin", "overview"],
    queryFn: () => adminApi.getOverview(),
    refetchInterval: 60_000,
  });

  const data = overviewQuery.data;

  return (
    <div className="stack-md">
      <div className="page-header">
        <div>
          <h1 className="page-title">Admin Overview</h1>
          <p className="page-subtitle">
            Live queues, outbox health, last versioned import, and BIT Jaipur system totals.
          </p>
        </div>
        <div className="page-actions">
          <button
            type="button"
            className="btn"
            onClick={() => void overviewQuery.refetch()}
            disabled={overviewQuery.isFetching}
          >
            <RefreshCw size={15} />
            {overviewQuery.isFetching ? "Refreshing…" : "Refresh"}
          </button>
        </div>
      </div>

      {overviewQuery.isError && (
        <div className="callout callout-danger">
          <AlertTriangle size={16} style={{ flexShrink: 0, marginTop: 2 }} />
          <div>
            Could not load overview:{" "}
            {overviewQuery.error instanceof ApiError
              ? `${overviewQuery.error.code} — ${overviewQuery.error.message}`
              : "Check API connectivity."}
          </div>
        </div>
      )}

      {/* Queue Counts */}
      <section className="stack-sm">
        <div style={{ fontWeight: 600, fontSize: 13, color: "var(--text-muted)" }}>
          ACTION QUEUES
        </div>
        <div className="grid-4">
          <Link to="/verification" style={{ textDecoration: "none" }}>
            <div className="stat-card">
              <div className="stat-label">
                <span>Verification Queue</span>
                <UserCheck size={16} style={{ color: "var(--accent)" }} />
              </div>
              <div className="stat-value">{data?.queues.roleRequests ?? "—"}</div>
              <div className="stat-meta">Pending coordinator &amp; faculty requests →</div>
            </div>
          </Link>

          <Link to="/moderation" style={{ textDecoration: "none" }}>
            <div className="stat-card">
              <div className="stat-label">
                <span>L&amp;F Flagged Reports</span>
                <Flag size={16} style={{ color: "var(--warning)" }} />
              </div>
              <div className="stat-value">{data?.queues.lfReports ?? "—"}</div>
              <div className="stat-meta">Open reports &amp; auto-hidden items →</div>
            </div>
          </Link>

          <Link to={isAdmin ? "/pending-actions" : "/"} style={{ textDecoration: "none" }}>
            <div className="stat-card">
              <div className="stat-label">
                <span>Four-Eyes Pending</span>
                <CheckSquare size={16} style={{ color: "var(--info)" }} />
              </div>
              <div className="stat-value">{data?.queues.pendingActions ?? "—"}</div>
              <div className="stat-meta">Admin grants, bulk deletes &amp; toggles →</div>
            </div>
          </Link>

          <Link to={isAdmin ? "/content" : "/"} style={{ textDecoration: "none" }}>
            <div className="stat-card">
              <div className="stat-label">
                <span>Unavailable Videos</span>
                <Film size={16} style={{ color: "var(--danger)" }} />
              </div>
              <div className="stat-value">{data?.queues.unavailableVideos ?? "—"}</div>
              <div className="stat-meta">Dead YouTube embeds from link checker →</div>
            </div>
          </Link>
        </div>
      </section>

      {/* Email Outbox Health & Last Import */}
      <div className="grid-2">
        <div className="card stack-sm">
          <div className="card-header" style={{ marginBottom: 0 }}>
            <div>
              <h2 className="card-title">Email Outbox Health</h2>
              <p className="card-subtitle">SES worker queue, lag, and club mail gate</p>
            </div>
            <StatusBadge tone={data?.email.clubEmailEnabled ? "success" : "warning"}>
              FEATURE_CLUB_EMAIL: {data?.email.clubEmailEnabled ? "ON" : "OFF"}
            </StatusBadge>
          </div>

          <div className="grid-4" style={{ gap: 10 }}>
            <div>
              <div className="field-hint">Queued</div>
              <div style={{ fontSize: 20, fontWeight: 700 }}>{data?.email.queued ?? "—"}</div>
            </div>
            <div>
              <div className="field-hint">Sent</div>
              <div style={{ fontSize: 20, fontWeight: 700, color: "var(--success)" }}>
                {data?.email.sent ?? "—"}
              </div>
            </div>
            <div>
              <div className="field-hint">Failed</div>
              <div
                style={{
                  fontSize: 20,
                  fontWeight: 700,
                  color: (data?.email.failed ?? 0) > 0 ? "var(--danger)" : "inherit",
                }}
              >
                {data?.email.failed ?? "—"}
              </div>
            </div>
            <div>
              <div className="field-hint">Outbox Lag</div>
              <div className="mono" style={{ fontSize: 18, fontWeight: 700 }}>
                {data ? `${data.email.outboxLagSec}s` : "—"}
              </div>
            </div>
          </div>

          <div className="row-gap" style={{ justifyContent: "space-between", marginTop: 4 }}>
            <span className="field-hint">
              Suppressed addresses: <strong>{data?.email.suppressed ?? 0}</strong>
            </span>
            {isAdmin && (
              <Link to="/email" className="btn btn-sm">
                <Mail size={14} /> Manage Email <ArrowRight size={13} />
              </Link>
            )}
          </div>
        </div>

        <div className="card stack-sm">
          <div className="card-header" style={{ marginBottom: 0 }}>
            <div>
              <h2 className="card-title">Last Import Batch</h2>
              <p className="card-subtitle">Latest CSV dry-run or applied dataset</p>
            </div>
            {data?.lastImport && <StatusBadge status={data.lastImport.status} />}
          </div>

          {data?.lastImport ? (
            <div className="stack-sm">
              <div className="row-gap">
                <FileSpreadsheet size={16} style={{ color: "var(--accent)" }} />
                <strong>{data.lastImport.fileName}</strong>
                <StatusBadge tone="neutral">{data.lastImport.kind}</StatusBadge>
              </div>
              <div className="row-gap" style={{ fontSize: 12, color: "var(--text-muted)" }}>
                <span>
                  Rows: <strong className="mono">{data.lastImport.rowsOk}/{data.lastImport.rowsTotal}</strong>
                </span>
                <span>•</span>
                <span>
                  SHA-256:{" "}
                  <code className="mono">
                    {data.lastImport.sha256 ? `${data.lastImport.sha256.slice(0, 12)}…` : "n/a"}
                  </code>
                </span>
                <span>•</span>
                <span>{new Date(data.lastImport.createdAt).toLocaleString()}</span>
              </div>
            </div>
          ) : (
            <div className="field-hint" style={{ padding: "12px 0" }}>
              No import batches recorded yet.
            </div>
          )}

          <div className="row-gap" style={{ justifyContent: "flex-end", marginTop: "auto" }}>
            {isAdmin && (
              <Link to="/rooms" className="btn btn-sm">
                <Building2 size={14} /> Rooms &amp; Imports <ArrowRight size={13} />
              </Link>
            )}
          </div>
        </div>
      </div>

      {/* System Entity Counts */}
      <div className="card stack-sm">
        <div className="card-header" style={{ marginBottom: 0 }}>
          <div>
            <h2 className="card-title">System Entity Counts</h2>
            <p className="card-subtitle">Live records across BitHub Prospero modules</p>
          </div>
        </div>

        <div className="grid-4" style={{ gap: 12 }}>
          <div className="stat-card">
            <span className="stat-label">Users</span>
            <span className="stat-value">{data?.counts.users ?? "—"}</span>
          </div>
          <div className="stat-card">
            <span className="stat-label">Clubs</span>
            <span className="stat-value">{data?.counts.clubs ?? "—"}</span>
          </div>
          <div className="stat-card">
            <span className="stat-label">Club Events</span>
            <span className="stat-value">{data?.counts.events ?? "—"}</span>
          </div>
          <div className="stat-card">
            <span className="stat-label">Lost &amp; Found Items</span>
            <span className="stat-value">{data?.counts.lfItems ?? "—"}</span>
          </div>
          <div className="stat-card">
            <span className="stat-label">Classrooms</span>
            <span className="stat-value">{data?.counts.classrooms ?? "—"}</span>
          </div>
          <div className="stat-card">
            <span className="stat-label">Faculty Records</span>
            <span className="stat-value">{data?.counts.faculty ?? "—"}</span>
          </div>
          <div className="stat-card">
            <span className="stat-label">Timetable Entries</span>
            <span className="stat-value">{data?.counts.timetableEntries ?? "—"}</span>
          </div>
          <div className="stat-card">
            <span className="stat-label">Unvalidated Time Slots</span>
            <span
              className="stat-value"
              style={{
                color: (data?.counts.unvalidatedSlots ?? 0) > 0 ? "var(--warning)" : undefined,
              }}
            >
              {data?.counts.unvalidatedSlots ?? "—"}
            </span>
          </div>
        </div>
      </div>

      {/* Quick Links */}
      <div className="card">
        <div className="card-header">
          <h2 className="card-title">Quick Links</h2>
        </div>
        <div className="row-gap">
          <Link to="/verification" className="btn">
            <UserCheck size={15} /> Verify Coordinators / Faculty
          </Link>
          <Link to="/moderation" className="btn">
            <Flag size={15} /> Moderation &amp; Takedowns
          </Link>
          <Link to="/clubs" className="btn">
            <Users size={15} /> Manage Clubs
          </Link>
          {isAdmin && (
            <>
              <Link to="/users" className="btn">
                Users &amp; Roles
              </Link>
              <Link to="/rooms" className="btn">
                <Building2 size={15} /> Import Timetable / Calendar
              </Link>
              <Link to="/audit" className="btn">
                <FileSearch size={15} /> Inspect Audit Log
              </Link>
              <Link to="/pending-actions" className="btn">
                <CheckSquare size={15} /> Review Four-Eyes Queue
              </Link>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
