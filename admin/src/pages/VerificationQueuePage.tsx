import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, ClipboardCheck, XCircle } from "lucide-react";
import { adminApi, ApiError } from "../api";
import type { RoleRequest } from "../types/admin";
import { useAdminAuth } from "../auth/AuthContext";
import { useToast } from "../components/Toast";
import { StatusBadge } from "../components/StatusBadge";

const COORDINATOR_CHECKS = [
  { key: "roster", label: "Matched student against official club coordinator roster" },
  { key: "rollNo", label: "Verified student roll number and @bitmesra.ac.in email" },
  { key: "facultyInCharge", label: "Confirmed with club Faculty In-Charge" },
] as const;

const FACULTY_CHECKS = [
  { key: "initials", label: "Confirmed timetable initials (facultyCode) belong to this person" },
  { key: "identity", label: "Verified faculty full name, department, and @bitmesra.ac.in email" },
] as const;

export function VerificationQueuePage() {
  const queryClient = useQueryClient();
  const { requireStepUp } = useAdminAuth();
  const { pushToast } = useToast();

  const [roleFilter, setRoleFilter] = useState<"all" | "coordinator" | "faculty">("all");
  const [statusFilter, setStatusFilter] = useState<"pending" | "approved" | "rejected">("pending");
  const [selected, setSelected] = useState<RoleRequest | null>(null);
  const [checks, setChecks] = useState<Record<string, boolean>>({});
  const [reviewNote, setReviewNote] = useState("");

  const requestsQuery = useQuery({
    queryKey: ["admin", "role-requests", roleFilter, statusFilter],
    queryFn: () => adminApi.getRoleRequests({ role: roleFilter, status: statusFilter }),
  });

  const approveMutation = useMutation({
    mutationFn: ({ id, note }: { id: number | string; note?: string }) =>
      adminApi.approveRoleRequest(id, { note }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["admin", "role-requests"] });
      void queryClient.invalidateQueries({ queryKey: ["admin", "overview"] });
      setSelected(null);
      setChecks({});
      setReviewNote("");
      pushToast({
        tone: "success",
        title: "Verification request approved",
        message: "Role granted, audited, and requester notified.",
      });
    },
    onError: (err) => {
      pushToast({
        tone: "danger",
        title: "Approval failed",
        message: err instanceof ApiError ? err.message : "Could not approve request.",
      });
    },
  });

  const rejectMutation = useMutation({
    mutationFn: ({ id, note }: { id: number | string; note: string }) =>
      adminApi.rejectRoleRequest(id, { note }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["admin", "role-requests"] });
      void queryClient.invalidateQueries({ queryKey: ["admin", "overview"] });
      setSelected(null);
      setChecks({});
      setReviewNote("");
      pushToast({
        tone: "warning",
        title: "Verification request rejected",
        message: "Decision recorded in audit log.",
      });
    },
    onError: (err) => {
      pushToast({
        tone: "danger",
        title: "Rejection failed",
        message: err instanceof ApiError ? err.message : "Could not reject request.",
      });
    },
  });

  const openReviewer = (req: RoleRequest) => {
    setSelected(req);
    setChecks({});
    setReviewNote(req.reviewNote ?? "");
  };

  const checklist = selected?.role === "faculty" ? FACULTY_CHECKS : COORDINATOR_CHECKS;
  const allChecked = checklist.every((c) => Boolean(checks[c.key]));

  const handleApprove = () => {
    if (!selected || !allChecked) return;
    const req = selected;
    const note = reviewNote.trim() || undefined;
    requireStepUp(`Approve ${req.role} request #${req.id}`, () => {
      approveMutation.mutate({ id: req.id, note });
    });
  };

  const handleReject = () => {
    if (!selected) return;
    if (reviewNote.trim().length < 3) {
      pushToast({
        tone: "warning",
        title: "Review note required",
        message: "Provide a brief reason when rejecting a verification request.",
      });
      return;
    }
    const req = selected;
    const note = reviewNote.trim();
    requireStepUp(`Reject ${req.role} request #${req.id}`, () => {
      rejectMutation.mutate({ id: req.id, note });
    });
  };

  const requests = requestsQuery.data ?? [];

  return (
    <div className="stack-md">
      <div className="page-header">
        <div>
          <h1 className="page-title">Verification Queue</h1>
          <p className="page-subtitle">
            One-time identity verification for club coordinators and faculty members (M0 role
            requests).
          </p>
        </div>

        <div className="page-actions">
          <div className="pill-group" role="tablist" aria-label="Role filter">
            {(["all", "coordinator", "faculty"] as const).map((r) => (
              <button
                key={r}
                type="button"
                className={`pill${roleFilter === r ? " active" : ""}`}
                onClick={() => setRoleFilter(r)}
              >
                {r === "all" ? "All roles" : r === "coordinator" ? "Coordinator" : "Faculty"}
              </button>
            ))}
          </div>

          <div className="pill-group" role="tablist" aria-label="Status filter">
            {(["pending", "approved", "rejected"] as const).map((s) => (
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
      </div>

      {requestsQuery.isError && (
        <div className="callout callout-danger">
          Failed to load role requests:{" "}
          {requestsQuery.error instanceof ApiError
            ? requestsQuery.error.message
            : "Unknown error"}
        </div>
      )}

      <div className="grid-2" style={{ alignItems: "start" }}>
        {/* Queue List */}
        <div className="card stack-sm">
          <div className="card-header" style={{ marginBottom: 0 }}>
            <h2 className="card-title">
              Requests ({requests.length})
            </h2>
          </div>

          {requestsQuery.isLoading ? (
            <div className="field-hint">Loading verification requests…</div>
          ) : requests.length === 0 ? (
            <div className="empty-state">
              <div className="empty-state-title">Queue is clear</div>
              <div>
                No {statusFilter} {roleFilter === "all" ? "" : roleFilter} requests found.
              </div>
            </div>
          ) : (
            <div className="stack-sm">
              {requests.map((req) => {
                const isSelected = selected && String(selected.id) === String(req.id);
                const targetLabel =
                  req.role === "coordinator"
                    ? req.clubName || req.clubSlug || `Club #${req.clubId ?? "?"}`
                    : `Initials: ${req.facultyCode ?? "—"}`;
                return (
                  <button
                    key={String(req.id)}
                    type="button"
                    onClick={() => openReviewer(req)}
                    className="card"
                    style={{
                      textAlign: "left",
                      cursor: "pointer",
                      padding: "14px 16px",
                      borderColor: isSelected ? "var(--accent)" : undefined,
                      background: isSelected ? "var(--panel-hover)" : undefined,
                    }}
                  >
                    <div className="row-gap" style={{ justifyContent: "space-between" }}>
                      <div className="row-gap">
                        <StatusBadge status={req.role} />
                        <strong>{req.userName || req.userEmail || `User #${req.userId}`}</strong>
                      </div>
                      <StatusBadge status={req.status} />
                    </div>
                    <div style={{ fontSize: 12, color: "var(--text-muted)", marginTop: 6 }}>
                      {req.userEmail && <span className="mono">{req.userEmail}</span>}
                      {" · "}
                      <span>{targetLabel}</span>
                    </div>
                    <div style={{ fontSize: 11, color: "var(--text-muted)", marginTop: 4 }}>
                      Requested {new Date(req.createdAt).toLocaleString()}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Verification Review Panel */}
        <div className="card stack-md">
          {!selected ? (
            <div className="empty-state">
              <ClipboardCheck size={28} style={{ color: "var(--accent)" }} />
              <div className="empty-state-title">Select a request to review</div>
              <div>
                Complete the identity verification checklist before approving any coordinator or
                faculty role.
              </div>
            </div>
          ) : (
            <>
              <div className="row-gap" style={{ justifyContent: "space-between" }}>
                <div>
                  <h2 className="card-title">
                    Request #{selected.id} ·{" "}
                    {selected.role === "coordinator" ? "Club Coordinator" : "Faculty Verification"}
                  </h2>
                  <p className="card-subtitle">
                    Submitted {new Date(selected.createdAt).toLocaleString()}
                  </p>
                </div>
                <StatusBadge status={selected.status} />
              </div>

              <div className="grid-2" style={{ gap: 10 }}>
                <div>
                  <div className="field-hint">Applicant</div>
                  <div style={{ fontWeight: 600 }}>
                    {selected.userName || String(selected.details.fullName ?? selected.details.full_name ?? "—")}
                  </div>
                  <div className="mono" style={{ fontSize: 12, color: "var(--text-muted)" }}>
                    {selected.userEmail || `User #${selected.userId}`}
                  </div>
                </div>

                {selected.role === "coordinator" ? (
                  <div>
                    <div className="field-hint">Club &amp; Roll Number</div>
                    <div style={{ fontWeight: 600 }}>
                      {selected.clubName || selected.clubSlug || `Club #${selected.clubId ?? "—"}`}
                    </div>
                    <div className="mono" style={{ fontSize: 12 }}>
                      Roll:{" "}
                      {String(
                        selected.details.rollNo ??
                          selected.details.roll_no ??
                          selected.userRollNo ??
                          "—",
                      )}
                      {selected.details.position ? ` · ${String(selected.details.position)}` : ""}
                    </div>
                  </div>
                ) : (
                  <div>
                    <div className="field-hint">Timetable Initials &amp; Department</div>
                    <div className="mono" style={{ fontWeight: 700, fontSize: 15 }}>
                      {selected.facultyCode ?? "—"}
                    </div>
                    <div style={{ fontSize: 12, color: "var(--text-muted)" }}>
                      Dept: {String(selected.details.department ?? "—")}
                    </div>
                  </div>
                )}
              </div>

              {selected.details.evidence && (
                <div className="callout">
                  <div>
                    <strong>Submitted Evidence:</strong> {String(selected.details.evidence)}
                  </div>
                </div>
              )}

              {selected.status === "pending" ? (
                <>
                  <div className="stack-sm">
                    <div className="field-label">
                      {selected.role === "coordinator"
                        ? "Coordinator Identity Checklist (all required to approve)"
                        : "Faculty Initials Checklist (all required to approve)"}
                    </div>
                    <div className="checklist">
                      {checklist.map((item) => (
                        <label key={item.key} className="checklist-item">
                          <input
                            type="checkbox"
                            checked={Boolean(checks[item.key])}
                            onChange={(e) =>
                              setChecks((prev) => ({ ...prev, [item.key]: e.target.checked }))
                            }
                          />
                          <span>{item.label}</span>
                        </label>
                      ))}
                    </div>
                  </div>

                  <label className="field">
                    <span className="field-label">
                      Review Note (optional for approve, required for reject)
                    </span>
                    <textarea
                      className="textarea"
                      rows={3}
                      placeholder="e.g., Confirmed with club roster & Dr. Sharma; roll no. matches."
                      value={reviewNote}
                      onChange={(e) => setReviewNote(e.target.value)}
                    />
                  </label>

                  <div className="row-gap" style={{ justifyContent: "flex-end" }}>
                    <button
                      type="button"
                      className="btn btn-danger"
                      disabled={rejectMutation.isPending || approveMutation.isPending}
                      onClick={handleReject}
                    >
                      <XCircle size={15} /> Reject
                    </button>
                    <button
                      type="button"
                      className="btn btn-primary"
                      disabled={!allChecked || approveMutation.isPending || rejectMutation.isPending}
                      onClick={handleApprove}
                      title={
                        allChecked
                          ? "Approve and grant role"
                          : "Complete all checklist items to enable approval"
                      }
                    >
                      <CheckCircle2 size={15} /> Approve &amp; Grant Role
                    </button>
                  </div>
                </>
              ) : (
                <div className="callout">
                  <div>
                    <strong>Reviewed:</strong>{" "}
                    {selected.reviewedAt
                      ? new Date(selected.reviewedAt).toLocaleString()
                      : "Completed"}{" "}
                    {selected.reviewedByEmail ? `by ${selected.reviewedByEmail}` : ""}
                    {selected.reviewNote && (
                      <div style={{ marginTop: 4 }}>Note: {selected.reviewNote}</div>
                    )}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
