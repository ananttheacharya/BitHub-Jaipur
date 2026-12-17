import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import type { ColumnDef } from "@tanstack/react-table";
import { ChevronDown, ChevronRight, Download, Filter } from "lucide-react";
import { adminApi, exportRowsToCsv } from "../api";
import type { AuditLogEntry } from "../types/admin";
import { useAdminAuth } from "../auth/AuthContext";
import { useToast } from "../components/Toast";
import { DataTable } from "../components/DataTable";
import { JsonDiffViewer } from "../components/JsonDiffViewer";
import { StatusBadge } from "../components/StatusBadge";

export function AuditLogPage() {
  const { requireStepUp } = useAdminAuth();
  const { pushToast } = useToast();

  const [actorInput, setActorInput] = useState("");
  const [entityInput, setEntityInput] = useState("");
  const [actionInput, setActionInput] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  const [appliedFilters, setAppliedFilters] = useState({
    actor: "",
    entity: "",
    action: "",
  });

  const [expandedId, setExpandedId] = useState<string | null>(null);

  const auditQuery = useQuery({
    queryKey: ["admin", "audit", appliedFilters],
    queryFn: () => adminApi.getAuditLog(appliedFilters),
  });

  const filteredEntries = useMemo(() => {
    const rows = auditQuery.data ?? [];
    return rows.filter((entry) => {
      const ts = new Date(entry.at).getTime();
      if (dateFrom) {
        const fromTs = new Date(`${dateFrom}T00:00:00`).getTime();
        if (ts < fromTs) return false;
      }
      if (dateTo) {
        const toTs = new Date(`${dateTo}T23:59:59.999`).getTime();
        if (ts > toTs) return false;
      }
      return true;
    });
  }, [auditQuery.data, dateFrom, dateTo]);

  const handleApplyFilters = (e: React.FormEvent) => {
    e.preventDefault();
    setAppliedFilters({
      actor: actorInput.trim(),
      entity: entityInput.trim(),
      action: actionInput.trim(),
    });
  };

  const handleExportCsv = (rowsToExport: AuditLogEntry[]) => {
    requireStepUp(`Export ${rowsToExport.length} audit log rows to CSV`, () => {
      exportRowsToCsv(
        `bithub-audit-log-${new Date().toISOString().slice(0, 10)}.csv`,
        rowsToExport.map((r) => ({
          id: r.id,
          at: r.at,
          actorUserId: r.actorUserId,
          actorEmail: r.actorEmail ?? "",
          actorIp: r.actorIp ?? "",
          requestId: r.requestId ?? "",
          action: r.action,
          entityType: r.entityType,
          entityId: r.entityId,
          reason: r.reason ?? "",
          beforeJson: r.beforeJson ? JSON.stringify(r.beforeJson) : "",
          afterJson: r.afterJson ? JSON.stringify(r.afterJson) : "",
        })),
      );
      pushToast({
        tone: "success",
        title: "Audit log exported",
        message: `Downloaded ${rowsToExport.length} rows as CSV.`,
      });
    });
  };

  const columns = useMemo<ColumnDef<AuditLogEntry, unknown>[]>(
    () => [
      {
        id: "expand",
        header: "",
        enableSorting: false,
        cell: ({ row }) => {
          const id = String(row.original.id);
          const isOpen = expandedId === id;
          return (
            <button
              type="button"
              className="btn btn-quiet btn-sm"
              style={{ padding: 4, minHeight: 26 }}
              aria-label={isOpen ? "Collapse diff" : "Expand before/after diff"}
              onClick={() => setExpandedId(isOpen ? null : id)}
            >
              {isOpen ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
            </button>
          );
        },
      },
      {
        accessorKey: "at",
        header: "Timestamp",
        cell: ({ row }) => (
          <span className="mono" style={{ fontSize: 12, whiteSpace: "nowrap" }}>
            {new Date(row.original.at).toLocaleString()}
          </span>
        ),
      },
      {
        accessorKey: "actorEmail",
        header: "Actor",
        cell: ({ row }) => (
          <div>
            <div className="mono" style={{ fontSize: 12 }}>
              {row.original.actorEmail ||
                (row.original.actorUserId != null ? `User #${row.original.actorUserId}` : "system")}
            </div>
            {row.original.actorIp && (
              <div className="mono" style={{ fontSize: 11, color: "var(--text-muted)" }}>
                {row.original.actorIp}
              </div>
            )}
          </div>
        ),
      },
      {
        accessorKey: "action",
        header: "Action",
        cell: ({ row }) => <StatusBadge tone="accent">{row.original.action}</StatusBadge>,
      },
      {
        id: "entity",
        header: "Entity",
        accessorFn: (r) => `${r.entityType}:${r.entityId}`,
        cell: ({ row }) => (
          <span className="mono" style={{ fontSize: 12 }}>
            {row.original.entityType}:{row.original.entityId}
          </span>
        ),
      },
      {
        accessorKey: "reason",
        header: "Reason",
        cell: ({ row }) => (
          <span style={{ fontSize: 12, color: "var(--text-muted)" }}>
            {row.original.reason || "—"}
          </span>
        ),
      },
    ],
    [expandedId],
  );

  return (
    <div className="stack-md">
      <div className="page-header">
        <div>
          <h1 className="page-title">Audit Log</h1>
          <p className="page-subtitle">
            Append-only business audit trail (INSERT-only DB grant). Expand any row to inspect the
            before/after JSON diff.
          </p>
        </div>

        <button
          type="button"
          className="btn btn-primary"
          disabled={filteredEntries.length === 0}
          onClick={() => handleExportCsv(filteredEntries)}
        >
          <Download size={15} /> Export CSV ({filteredEntries.length})
        </button>
      </div>

      {/* Filter Bar */}
      <form onSubmit={handleApplyFilters} className="card stack-sm">
        <div className="grid-4">
          <label className="field">
            <span className="field-label">Actor (email or ID)</span>
            <input
              className="input"
              placeholder="admin@bitmesra.ac.in"
              value={actorInput}
              onChange={(e) => setActorInput(e.target.value)}
            />
          </label>
          <label className="field">
            <span className="field-label">Entity Type</span>
            <input
              className="input mono"
              placeholder="user_role, club, lf_item..."
              value={entityInput}
              onChange={(e) => setEntityInput(e.target.value)}
            />
          </label>
          <label className="field">
            <span className="field-label">Action</span>
            <input
              className="input mono"
              placeholder="role_request.approve..."
              value={actionInput}
              onChange={(e) => setActionInput(e.target.value)}
            />
          </label>
          <div className="field" style={{ justifyContent: "flex-end" }}>
            <button type="submit" className="btn btn-primary">
              <Filter size={15} /> Apply Filters
            </button>
          </div>
        </div>

        <div className="row-gap">
          <label className="row-gap" style={{ fontSize: 12, color: "var(--text-muted)" }}>
            <span>From:</span>
            <input
              type="date"
              className="input mono"
              style={{ width: 160, minHeight: 32 }}
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
            />
          </label>
          <label className="row-gap" style={{ fontSize: 12, color: "var(--text-muted)" }}>
            <span>To:</span>
            <input
              type="date"
              className="input mono"
              style={{ width: 160, minHeight: 32 }}
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
            />
          </label>
        </div>
      </form>

      <div className="card">
        {auditQuery.isLoading ? (
          <div className="field-hint">Loading audit trail…</div>
        ) : (
          <DataTable
            data={filteredEntries}
            columns={columns}
            searchPlaceholder="Quick filter visible entries..."
            emptyTitle="No audit entries found"
            emptyDescription="Try broadening your actor, entity, action, or date filters."
            getRowId={(r) => String(r.id)}
            expandedRowId={expandedId}
            onCsvExport={handleExportCsv}
            renderExpandedRow={(entry) => (
              <div className="stack-sm">
                <div className="row-gap" style={{ fontSize: 12, color: "var(--text-muted)" }}>
                  <span>
                    Request ID: <code className="mono">{entry.requestId || "—"}</code>
                  </span>
                  <span>•</span>
                  <span>
                    IP: <code className="mono">{entry.actorIp || "—"}</code>
                  </span>
                  <span>•</span>
                  <span>
                    UA: <span className="mono">{entry.actorUa || "—"}</span>
                  </span>
                </div>
                <JsonDiffViewer
                  before={entry.beforeJson}
                  after={entry.afterJson}
                  beforeLabel="Before State (before_json)"
                  afterLabel="After State (after_json)"
                />
              </div>
            )}
          />
        )}
      </div>
    </div>
  );
}
