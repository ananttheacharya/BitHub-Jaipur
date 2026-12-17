import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ColumnDef } from "@tanstack/react-table";
import { Mail, ShieldAlert, ToggleLeft, ToggleRight } from "lucide-react";
import { adminApi, ApiError } from "../api";
import type { EmailOutboxItem, EmailSuppression } from "../types/admin";
import { useAdminAuth } from "../auth/AuthContext";
import { useToast } from "../components/Toast";
import { DataTable } from "../components/DataTable";
import { StatusBadge } from "../components/StatusBadge";

export function EmailPage() {
  const queryClient = useQueryClient();
  const { requireStepUp } = useAdminAuth();
  const { pushToast } = useToast();

  const [tab, setTab] = useState<"outbox" | "suppressions">("outbox");
  const [toggleReason, setToggleReason] = useState("");
  const [showToggleModal, setShowToggleModal] = useState(false);

  const emailQuery = useQuery({
    queryKey: ["admin", "email"],
    queryFn: () => adminApi.getEmailStatus(),
  });

  const data = emailQuery.data;
  const currentEnabled = Boolean(data?.featureClubEmail);
  const nextEnabled = !currentEnabled;

  const toggleFlagMutation = useMutation({
    mutationFn: () =>
      adminApi.requestToggleEmailFlag({
        enabled: nextEnabled,
        reason: toggleReason.trim(),
      }),
    onSuccess: () => {
      setShowToggleModal(false);
      setToggleReason("");
      void queryClient.invalidateQueries({ queryKey: ["admin", "email"] });
      void queryClient.invalidateQueries({ queryKey: ["admin", "pending-actions"] });
      void queryClient.invalidateQueries({ queryKey: ["admin", "overview"] });
      pushToast({
        tone: "warning",
        title: "Sent to Pending Actions — Four-Eyes Approval Required",
        message: `A second admin must approve setting FEATURE_CLUB_EMAIL=${nextEnabled ? "ON" : "OFF"}.`,
      });
    },
    onError: (err) => {
      pushToast({
        tone: "danger",
        title: "Toggle request failed",
        message: err instanceof ApiError ? err.message : "Could not queue flag toggle.",
      });
    },
  });

  const outboxColumns = useMemo<ColumnDef<EmailOutboxItem, unknown>[]>(
    () => [
      {
        accessorKey: "toEmail",
        header: "Recipient",
        cell: ({ row }) => <span className="mono">{row.original.toEmail}</span>,
      },
      {
        accessorKey: "template",
        header: "Template",
        cell: ({ row }) => <span className="mono">{row.original.template}</span>,
      },
      {
        accessorKey: "category",
        header: "Category",
        cell: ({ row }) => <StatusBadge tone="neutral">{row.original.category}</StatusBadge>,
      },
      {
        accessorKey: "status",
        header: "Status",
        cell: ({ row }) => <StatusBadge status={row.original.status} />,
      },
      {
        accessorKey: "attempts",
        header: "Attempts",
        cell: ({ row }) => <span className="mono">{row.original.attempts}</span>,
      },
      {
        accessorKey: "lastError",
        header: "Last Error",
        cell: ({ row }) =>
          row.original.lastError ? (
            <span style={{ color: "var(--danger)", fontSize: 12 }}>{row.original.lastError}</span>
          ) : (
            "—"
          ),
      },
      {
        accessorKey: "createdAt",
        header: "Queued At",
        cell: ({ row }) => (
          <span style={{ fontSize: 12, whiteSpace: "nowrap" }}>
            {new Date(row.original.createdAt).toLocaleString()}
          </span>
        ),
      },
    ],
    [],
  );

  const suppressionColumns = useMemo<ColumnDef<EmailSuppression, unknown>[]>(
    () => [
      {
        accessorKey: "email",
        header: "Email Address",
        cell: ({ row }) => <span className="mono">{row.original.email}</span>,
      },
      {
        accessorKey: "reason",
        header: "Reason",
        cell: ({ row }) => <StatusBadge status={row.original.reason} />,
      },
      {
        accessorKey: "at",
        header: "Recorded At",
        cell: ({ row }) => (
          <span style={{ fontSize: 12, whiteSpace: "nowrap" }}>
            {new Date(row.original.at).toLocaleString()}
          </span>
        ),
      },
    ],
    [],
  );

  return (
    <div className="stack-md">
      <div className="page-header">
        <div>
          <h1 className="page-title">Email &amp; Suppressions</h1>
          <p className="page-subtitle">
            Monitor the SES email outbox, bounce/complaint suppressions, and the institute club-mail
            feature flag.
          </p>
        </div>

        <div className="pill-group">
          <button
            type="button"
            className={`pill${tab === "outbox" ? " active" : ""}`}
            onClick={() => setTab("outbox")}
          >
            Outbox ({data?.outbox.length ?? 0})
          </button>
          <button
            type="button"
            className={`pill${tab === "suppressions" ? " active" : ""}`}
            onClick={() => setTab("suppressions")}
          >
            Suppressions ({data?.suppressions.length ?? 0})
          </button>
        </div>
      </div>

      {/* FEATURE_CLUB_EMAIL flag card */}
      <div className="card stack-sm">
        <div className="row-gap" style={{ justifyContent: "space-between" }}>
          <div className="row-gap">
            <Mail size={18} style={{ color: "var(--accent)" }} />
            <div>
              <div className="row-gap">
                <h2 className="card-title mono">FEATURE_CLUB_EMAIL</h2>
                <StatusBadge tone={currentEnabled ? "success" : "warning"}>
                  {currentEnabled ? "ENABLED (ON)" : "DISABLED (OFF)"}
                </StatusBadge>
              </div>
              <p className="card-subtitle">
                Bulk club notifications remain off until BIT Jaipur email policy sign-off. Flipping
                this flag requires Four-Eyes approval.
              </p>
            </div>
          </div>

          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setShowToggleModal(true)}
          >
            {currentEnabled ? <ToggleLeft size={16} /> : <ToggleRight size={16} />}
            Request Flip to {nextEnabled ? "ON" : "OFF"} (Four-Eyes)
          </button>
        </div>

        {data?.pendingToggleAction && data.pendingToggleAction.status === "pending" && (
          <div className="callout callout-warning">
            <ShieldAlert size={16} style={{ flexShrink: 0, marginTop: 2 }} />
            <div>
              A pending four-eyes request (#{data.pendingToggleAction.id}) is awaiting second-admin
              approval in <Link to="/pending-actions">Pending Actions</Link>.
            </div>
          </div>
        )}
      </div>

      {/* Tables */}
      <div className="card">
        {emailQuery.isLoading ? (
          <div className="field-hint">Loading email pipeline state…</div>
        ) : tab === "outbox" ? (
          <DataTable
            data={data?.outbox ?? []}
            columns={outboxColumns}
            searchPlaceholder="Search recipient, template, category, status..."
            emptyTitle="Outbox is empty"
            emptyDescription="No queued or sent emails recorded yet."
            csvFilename="email-outbox.csv"
          />
        ) : (
          <DataTable
            data={data?.suppressions ?? []}
            columns={suppressionColumns}
            searchPlaceholder="Search suppressed email or reason..."
            emptyTitle="No suppressed addresses"
            emptyDescription="SES bounces, complaints, and global unsubscribes appear here."
            csvFilename="email-suppressions.csv"
          />
        )}
      </div>

      {/* Request Toggle Flag Modal */}
      {showToggleModal && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-card stack-sm">
            <h3 className="modal-title">
              Request FEATURE_CLUB_EMAIL → {nextEnabled ? "ON" : "OFF"}
            </h3>
            <p style={{ margin: 0, fontSize: 13, color: "var(--text-muted)" }}>
              This creates a <code className="mono">toggle_email_flag</code> entry in Pending
              Actions. Another admin must approve it before the flag changes.
            </p>
            <label className="field">
              <span className="field-label">Reason / Policy Reference *</span>
              <textarea
                className="textarea"
                rows={3}
                placeholder="e.g., Written approval received from Dean Student Welfare on 2026-12-15."
                value={toggleReason}
                onChange={(e) => setToggleReason(e.target.value)}
              />
            </label>
            <div className="modal-footer">
              <button type="button" className="btn" onClick={() => setShowToggleModal(false)}>
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-primary"
                disabled={toggleReason.trim().length < 5 || toggleFlagMutation.isPending}
                onClick={() =>
                  requireStepUp(
                    `Request FEATURE_CLUB_EMAIL=${nextEnabled ? "ON" : "OFF"}`,
                    () => {
                      toggleFlagMutation.mutate();
                    },
                  )
                }
              >
                {toggleFlagMutation.isPending ? "Submitting..." : "Submit Four-Eyes Request"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
