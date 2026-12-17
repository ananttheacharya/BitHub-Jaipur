import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ColumnDef } from "@tanstack/react-table";
import { AlertOctagon, Ban, Check, ShieldAlert, Trash2, X } from "lucide-react";
import { adminApi, ApiError } from "../api";
import type { LfReportItem } from "../types/admin";
import { useAdminAuth } from "../auth/AuthContext";
import { useToast } from "../components/Toast";
import { DataTable } from "../components/DataTable";
import { StatusBadge } from "../components/StatusBadge";
import { TypedConfirmDialog } from "../components/TypedConfirmDialog";

export function ModerationPage() {
  const queryClient = useQueryClient();
  const { requireStepUp } = useAdminAuth();
  const { pushToast } = useToast();

  const [statusFilter, setStatusFilter] = useState<"open" | "actioned" | "dismissed" | "all">("open");
  const [removeTarget, setRemoveTarget] = useState<{ publicId: string; title: string } | null>(null);

  // Event takedown state
  const [eventPublicId, setEventPublicId] = useState("");
  const [eventReason, setEventReason] = useState("");
  const [confirmEventTakedown, setConfirmEventTakedown] = useState(false);

  const reportsQuery = useQuery({
    queryKey: ["admin", "lf-reports", statusFilter],
    queryFn: () => adminApi.getLfReports(statusFilter),
  });

  const actionReportMutation = useMutation({
    mutationFn: (id: number | string) => adminApi.actionLfReport(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["admin", "lf-reports"] });
      void queryClient.invalidateQueries({ queryKey: ["admin", "overview"] });
      pushToast({
        tone: "success",
        title: "Report actioned",
        message: "Flagged Lost & Found report marked actioned and audited.",
      });
    },
    onError: (err) => {
      pushToast({
        tone: "danger",
        title: "Action failed",
        message: err instanceof ApiError ? err.message : "Could not action report.",
      });
    },
  });

  const dismissReportMutation = useMutation({
    mutationFn: (id: number | string) => adminApi.dismissLfReport(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["admin", "lf-reports"] });
      void queryClient.invalidateQueries({ queryKey: ["admin", "overview"] });
      pushToast({
        tone: "info",
        title: "Report dismissed",
        message: "Report dismissed and logged.",
      });
    },
    onError: (err) => {
      pushToast({
        tone: "danger",
        title: "Dismiss failed",
        message: err instanceof ApiError ? err.message : "Could not dismiss report.",
      });
    },
  });

  const removeItemMutation = useMutation({
    mutationFn: ({ publicId, reason }: { publicId: string; reason: string }) =>
      adminApi.removeLfItem(publicId, { reason }),
    onSuccess: () => {
      setRemoveTarget(null);
      void queryClient.invalidateQueries({ queryKey: ["admin", "lf-reports"] });
      void queryClient.invalidateQueries({ queryKey: ["admin", "overview"] });
      pushToast({
        tone: "warning",
        title: "Lost & Found item removed",
        message: "Item soft-removed and recorded in audit log.",
      });
    },
    onError: (err) => {
      pushToast({
        tone: "danger",
        title: "Remove failed",
        message: err instanceof ApiError ? err.message : "Could not remove item.",
      });
    },
  });

  const takedownEventMutation = useMutation({
    mutationFn: ({ publicId, reason }: { publicId: string; reason: string }) =>
      adminApi.takedownEvent(publicId, { reason }),
    onSuccess: () => {
      setConfirmEventTakedown(false);
      setEventPublicId("");
      setEventReason("");
      void queryClient.invalidateQueries({ queryKey: ["admin", "overview"] });
      pushToast({
        tone: "warning",
        title: "Event taken down",
        message: "Event hidden from public feeds and coordinator notified.",
      });
    },
    onError: (err) => {
      pushToast({
        tone: "danger",
        title: "Takedown failed",
        message: err instanceof ApiError ? err.message : "Could not take down event.",
      });
    },
  });

  const reports = reportsQuery.data ?? [];

  const autoHiddenItems = useMemo(() => {
    const map = new Map<string, LfReportItem>();
    for (const r of reports) {
      if (r.autoHidden || (r.openReportCount ?? 0) >= 3) {
        if (!map.has(r.itemPublicId)) {
          map.set(r.itemPublicId, r);
        }
      }
    }
    return Array.from(map.values());
  }, [reports]);

  const columns = useMemo<ColumnDef<LfReportItem, unknown>[]>(
    () => [
      {
        accessorKey: "itemTitle",
        header: "Item",
        cell: ({ row }) => {
          const r = row.original;
          return (
            <div>
              <div style={{ fontWeight: 600 }}>
                {r.itemTitle}{" "}
                {r.autoHidden && <StatusBadge tone="danger">Auto-hidden (3+ flags)</StatusBadge>}
              </div>
              <div className="mono" style={{ fontSize: 11, color: "var(--text-muted)" }}>
                {r.itemPublicId}
                {r.itemKind ? ` · ${r.itemKind}` : ""}
                {r.itemLocation ? ` · ${r.itemLocation}` : ""}
              </div>
            </div>
          );
        },
      },
      {
        accessorKey: "reason",
        header: "Reason",
        cell: ({ row }) => (
          <div>
            <StatusBadge tone="warning">{row.original.reason}</StatusBadge>
            {row.original.note && (
              <div style={{ fontSize: 12, color: "var(--text-muted)", marginTop: 4 }}>
                {row.original.note}
              </div>
            )}
          </div>
        ),
      },
      {
        accessorKey: "reporterEmail",
        header: "Reporter",
        cell: ({ row }) => (
          <span className="mono" style={{ fontSize: 12 }}>
            {row.original.reporterEmail || `User #${row.original.reporterId ?? "?"}`}
          </span>
        ),
      },
      {
        accessorKey: "status",
        header: "Status",
        cell: ({ row }) => <StatusBadge status={row.original.status} />,
      },
      {
        accessorKey: "createdAt",
        header: "Reported",
        cell: ({ row }) => (
          <span style={{ fontSize: 12, whiteSpace: "nowrap" }}>
            {new Date(row.original.createdAt).toLocaleString()}
          </span>
        ),
      },
      {
        id: "actions",
        header: "Actions",
        enableSorting: false,
        cell: ({ row }) => {
          const r = row.original;
          return (
            <div className="row-gap">
              {r.status === "open" && (
                <>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    disabled={actionReportMutation.isPending}
                    onClick={() =>
                      requireStepUp(`Action L&F report #${r.id}`, () => {
                        actionReportMutation.mutate(r.id);
                      })
                    }
                  >
                    <Check size={13} /> Action
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm"
                    disabled={dismissReportMutation.isPending}
                    onClick={() => dismissReportMutation.mutate(r.id)}
                  >
                    <X size={13} /> Dismiss
                  </button>
                </>
              )}
              {r.itemStatus !== "removed" && (
                <button
                  type="button"
                  className="btn btn-danger btn-sm"
                  onClick={() =>
                    setRemoveTarget({ publicId: r.itemPublicId, title: r.itemTitle })
                  }
                >
                  <Trash2 size={13} /> Remove Item
                </button>
              )}
            </div>
          );
        },
      },
    ],
    [actionReportMutation, dismissReportMutation, requireStepUp],
  );

  return (
    <div className="stack-md">
      <div className="page-header">
        <div>
          <h1 className="page-title">Moderation</h1>
          <p className="page-subtitle">
            Review flagged Lost &amp; Found posts, auto-hidden items, and execute audited club event
            takedowns.
          </p>
        </div>

        <div className="pill-group">
          {(["open", "actioned", "dismissed", "all"] as const).map((s) => (
            <button
              key={s}
              type="button"
              className={`pill${statusFilter === s ? " active" : ""}`}
              onClick={() => setStatusFilter(s)}
            >
              {s.charAt(0).toUpperCase() + s.slice(1)}
            </button>
          ))}
        </div>
      </div>

      {/* Auto-hidden items banner */}
      {autoHiddenItems.length > 0 && (
        <div className="card stack-sm" style={{ borderColor: "var(--warning)" }}>
          <div className="row-gap">
            <ShieldAlert size={18} style={{ color: "var(--warning)" }} />
            <h2 className="card-title">
              Auto-Hidden Items ({autoHiddenItems.length})
            </h2>
          </div>
          <p className="card-subtitle" style={{ margin: 0 }}>
            Items with 3 or more open reports are hidden from students automatically until reviewed.
          </p>
          <div className="stack-sm">
            {autoHiddenItems.map((item) => (
              <div
                key={item.itemPublicId}
                className="callout callout-warning"
                style={{ justifyContent: "space-between", alignItems: "center" }}
              >
                <div>
                  <strong>{item.itemTitle}</strong>{" "}
                  <code className="mono">({item.itemPublicId})</code> ·{" "}
                  {item.openReportCount ?? 3} open reports
                </div>
                <button
                  type="button"
                  className="btn btn-danger btn-sm"
                  onClick={() =>
                    setRemoveTarget({ publicId: item.itemPublicId, title: item.itemTitle })
                  }
                >
                  Remove Item
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Flagged Lost & Found Reports Table */}
      <div className="card stack-sm">
        <div className="card-header" style={{ marginBottom: 0 }}>
          <div>
            <h2 className="card-title">Flagged Lost &amp; Found Reports</h2>
            <p className="card-subtitle">
              Action valid flags or dismiss false reports; every decision is logged.
            </p>
          </div>
        </div>

        {reportsQuery.isLoading ? (
          <div className="field-hint">Loading reports…</div>
        ) : (
          <DataTable
            data={reports}
            columns={columns}
            searchPlaceholder="Search item title, public ID, reporter, reason..."
            emptyTitle="No Lost & Found reports"
            emptyDescription={`There are no ${statusFilter} reports right now.`}
            csvFilename={`lf-reports-${statusFilter}.csv`}
          />
        )}
      </div>

      {/* Club Event Takedown Form */}
      <div className="card stack-md">
        <div className="card-header" style={{ marginBottom: 0 }}>
          <div className="row-gap">
            <AlertOctagon size={18} style={{ color: "var(--danger)" }} />
            <div>
              <h2 className="card-title">Club Event Takedown</h2>
              <p className="card-subtitle">
                Immediately hide a published club event from public feeds and notify the
                coordinator.
              </p>
            </div>
          </div>
        </div>

        <div className="grid-2">
          <label className="field">
            <span className="field-label">Event Public ID (ULID) *</span>
            <input
              type="text"
              className="input mono"
              placeholder="01J..."
              value={eventPublicId}
              onChange={(e) => setEventPublicId(e.target.value)}
            />
          </label>
          <label className="field">
            <span className="field-label">Takedown Reason *</span>
            <input
              type="text"
              className="input"
              placeholder="e.g., Duplicate event or violates campus posting guidelines"
              value={eventReason}
              onChange={(e) => setEventReason(e.target.value)}
            />
          </label>
        </div>

        <div className="row-gap" style={{ justifyContent: "flex-end" }}>
          <button
            type="button"
            className="btn btn-danger"
            disabled={eventPublicId.trim().length < 4 || eventReason.trim().length < 5}
            onClick={() => setConfirmEventTakedown(true)}
          >
            <Ban size={15} /> Take Down Event
          </button>
        </div>
      </div>

      <TypedConfirmDialog
        open={Boolean(removeTarget)}
        title="Remove Lost & Found Item"
        description={`Removing "${removeTarget?.title}" (${removeTarget?.publicId}) hides it permanently from students and logs an audit entry.`}
        targetName={removeTarget?.title ?? ""}
        confirmLabel="Remove Item"
        requireReason
        reasonPlaceholder="Explain why this Lost & Found item is being removed..."
        busy={removeItemMutation.isPending}
        onCancel={() => setRemoveTarget(null)}
        onConfirm={(reason) => {
          if (!removeTarget) return;
          const target = removeTarget;
          requireStepUp(`Remove L&F item ${target.publicId}`, () => {
            removeItemMutation.mutate({ publicId: target.publicId, reason });
          });
        }}
      />

      <TypedConfirmDialog
        open={confirmEventTakedown}
        title="Confirm Event Takedown"
        description={`Taking down event ${eventPublicId.trim()} removes it from all public feeds and emails the club coordinator with reason: "${eventReason.trim()}".`}
        targetName={eventPublicId.trim()}
        confirmLabel="Execute Event Takedown"
        busy={takedownEventMutation.isPending}
        onCancel={() => setConfirmEventTakedown(false)}
        onConfirm={() => {
          const publicId = eventPublicId.trim();
          const reason = eventReason.trim();
          requireStepUp(`Take down event ${publicId}`, () => {
            takedownEventMutation.mutate({ publicId, reason });
          });
        }}
      />
    </div>
  );
}
