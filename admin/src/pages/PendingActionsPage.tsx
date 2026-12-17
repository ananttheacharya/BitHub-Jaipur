import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, ShieldAlert, XCircle } from "lucide-react";
import { adminApi, ApiError } from "../api";
import type { PendingAction } from "../types/admin";
import { useAdminAuth } from "../auth/AuthContext";
import { useToast } from "../components/Toast";
import { StatusBadge } from "../components/StatusBadge";
import { JsonDiffViewer } from "../components/JsonDiffViewer";

const KIND_LABELS: Record<string, string> = {
  grant_admin: "Grant Admin Role",
  bulk_delete: "Bulk Delete",
  export: "Sensitive Data Export",
  toggle_email_flag: "Toggle FEATURE_CLUB_EMAIL",
};

export function PendingActionsPage() {
  const queryClient = useQueryClient();
  const { me, requireStepUp } = useAdminAuth();
  const { pushToast } = useToast();

  const [statusFilter, setStatusFilter] = useState<"pending" | "approved" | "rejected" | "expired" | "all">(
    "pending",
  );
  const [rejectTarget, setRejectTarget] = useState<PendingAction | null>(null);
  const [rejectReason, setRejectReason] = useState("");

  const actionsQuery = useQuery({
    queryKey: ["admin", "pending-actions", statusFilter],
    queryFn: () => adminApi.getPendingActions(statusFilter),
  });

  const approveMutation = useMutation({
    mutationFn: (id: number | string) => adminApi.approvePendingAction(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["admin", "pending-actions"] });
      void queryClient.invalidateQueries({ queryKey: ["admin", "overview"] });
      void queryClient.invalidateQueries({ queryKey: ["admin", "email"] });
      void queryClient.invalidateQueries({ queryKey: ["admin", "users"] });
      pushToast({
        tone: "success",
        title: "Pending action approved",
        message: "Four-eyes approval recorded and action executed.",
      });
    },
    onError: (err) => {
      pushToast({
        tone: "danger",
        title: "Approval failed",
        message: err instanceof ApiError ? err.message : "Could not approve action.",
      });
    },
  });

  const rejectMutation = useMutation({
    mutationFn: ({ id, reason }: { id: number | string; reason: string }) =>
      adminApi.rejectPendingAction(id, { note: reason }),
    onSuccess: () => {
      setRejectTarget(null);
      setRejectReason("");
      void queryClient.invalidateQueries({ queryKey: ["admin", "pending-actions"] });
      void queryClient.invalidateQueries({ queryKey: ["admin", "overview"] });
      void queryClient.invalidateQueries({ queryKey: ["admin", "email"] });
      pushToast({
        tone: "warning",
        title: "Pending action rejected",
        message: "Request rejected and logged in audit trail.",
      });
    },
    onError: (err) => {
      pushToast({
        tone: "danger",
        title: "Rejection failed",
        message: err instanceof ApiError ? err.message : "Could not reject action.",
      });
    },
  });

  const isSelfRequested = (action: PendingAction): boolean => {
    if (!me) return false;
    if (String(action.requestedBy) === String(me.id)) return true;
    if (
      action.requestedByEmail &&
      me.email &&
      action.requestedByEmail.toLowerCase() === me.email.toLowerCase()
    ) {
      return true;
    }
    return false;
  };

  const actions = actionsQuery.data ?? [];

  return (
    <div className="stack-md">
      <div className="page-header">
        <div>
          <h1 className="page-title">Pending Actions (Four-Eyes Queue)</h1>
          <p className="page-subtitle">
            High-impact changes (admin grants, bulk deletes, exports, email flag toggles) require a
            second admin to approve within 72 hours. Self-approval is strictly forbidden.
          </p>
        </div>

        <div className="pill-group">
          {(["pending", "approved", "rejected", "expired", "all"] as const).map((s) => (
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

      {actionsQuery.isLoading ? (
        <div className="field-hint">Loading four-eyes queue…</div>
      ) : actions.length === 0 ? (
        <div className="card empty-state">
          <div className="empty-state-title">No {statusFilter === "all" ? "" : statusFilter} actions</div>
          <div>High-privilege requests needing second-admin sign-off will appear here.</div>
        </div>
      ) : (
        <div className="stack-md">
          {actions.map((action) => {
            const self = isSelfRequested(action);
            return (
              <div key={String(action.id)} className="card stack-sm">
                <div className="row-gap" style={{ justifyContent: "space-between" }}>
                  <div className="row-gap">
                    <span className="mono" style={{ fontWeight: 700 }}>
                      #{action.id}
                    </span>
                    <StatusBadge tone="accent">
                      {KIND_LABELS[action.kind] ?? action.kind}
                    </StatusBadge>
                    <StatusBadge status={action.status} />
                  </div>
                  <div style={{ fontSize: 12, color: "var(--text-muted)" }}>
                    Requested {new Date(action.requestedAt).toLocaleString()} by{" "}
                    <strong className="mono">
                      {action.requestedByEmail || `User #${action.requestedBy}`}
                    </strong>
                  </div>
                </div>

                {self && action.status === "pending" && (
                  <div className="callout callout-warning">
                    <ShieldAlert size={16} style={{ flexShrink: 0, marginTop: 2 }} />
                    <div>
                      <strong>Self-approval blocked (Four-Eyes Rule):</strong> You submitted this
                      request. A different admin must approve it.
                    </div>
                  </div>
                )}

                <JsonDiffViewer
                  beforeLabel="Request Metadata"
                  afterLabel="Action Payload"
                  before={{
                    kind: action.kind,
                    requestedBy: action.requestedByEmail || action.requestedBy,
                    expiresAt: action.expiresAt ?? "72h from request",
                    approvedBy: action.approvedByEmail || action.approvedBy || null,
                    approvedAt: action.approvedAt ?? null,
                  }}
                  after={action.payloadJson}
                />

                {action.status === "pending" && (
                  <div className="row-gap" style={{ justifyContent: "flex-end" }}>
                    <button
                      type="button"
                      className="btn btn-danger"
                      disabled={rejectMutation.isPending || approveMutation.isPending}
                      onClick={() => {
                        setRejectTarget(action);
                        setRejectReason("");
                      }}
                    >
                      <XCircle size={15} /> Reject
                    </button>
                    <button
                      type="button"
                      className="btn btn-primary"
                      disabled={self || approveMutation.isPending || rejectMutation.isPending}
                      title={
                        self
                          ? "You cannot approve your own four-eyes request"
                          : "Approve and execute this pending action"
                      }
                      onClick={() =>
                        requireStepUp(
                          `Approve four-eyes action #${action.id} (${action.kind})`,
                          () => {
                            approveMutation.mutate(action.id);
                          },
                        )
                      }
                    >
                      <CheckCircle2 size={15} />{" "}
                      {self ? "Self-Approval Disabled" : "Approve & Execute"}
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {rejectTarget && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-card stack-sm">
            <h3 className="modal-title">Reject Pending Action #{rejectTarget.id}</h3>
            <label className="field">
              <span className="field-label">Rejection Reason *</span>
              <textarea
                className="textarea"
                rows={3}
                placeholder="Explain why this four-eyes request is being rejected..."
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
              />
            </label>
            <div className="modal-footer">
              <button type="button" className="btn" onClick={() => setRejectTarget(null)}>
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-danger"
                disabled={rejectReason.trim().length < 3 || rejectMutation.isPending}
                onClick={() => {
                  const id = rejectTarget.id;
                  const reason = rejectReason.trim();
                  requireStepUp(`Reject pending action #${id}`, () => {
                    rejectMutation.mutate({ id, reason });
                  });
                }}
              >
                {rejectMutation.isPending ? "Rejecting..." : "Reject Action"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
