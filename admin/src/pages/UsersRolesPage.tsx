import { useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertCircle,
  Search,
  ShieldAlert,
  ShieldPlus,
  UserCheck,
  UserX,
  XCircle,
} from "lucide-react";
import { adminApi, ApiError } from "../api";
import type { RoleName, UserRole } from "../types/admin";
import { useAdminAuth } from "../auth/AuthContext";
import { useToast } from "../components/Toast";
import { StatusBadge } from "../components/StatusBadge";
import { TypedConfirmDialog } from "../components/TypedConfirmDialog";

const ASSIGNABLE_ROLES: RoleName[] = ["organizer", "coordinator", "faculty", "admin", "student"];

export function UsersRolesPage() {
  const queryClient = useQueryClient();
  const { requireStepUp } = useAdminAuth();
  const { pushToast } = useToast();

  const [queryText, setQueryText] = useState("");
  const [submittedQuery, setSubmittedQuery] = useState("");
  const [selectedUserId, setSelectedUserId] = useState<number | string | null>(null);

  // Grant role form
  const [grantRole, setGrantRole] = useState<RoleName>("organizer");
  const [grantClubSlug, setGrantClubSlug] = useState<string>("");
  const [grantFacultyCode, setGrantFacultyCode] = useState("");
  const [grantReason, setGrantReason] = useState("");
  const [fourEyesBanner, setFourEyesBanner] = useState<string | null>(null);

  // Destructive targets
  const [suspendTarget, setSuspendTarget] = useState<{
    id: number | string;
    email: string;
  } | null>(null);
  const [revokeTarget, setRevokeTarget] = useState<{
    userId: number | string;
    userEmail: string;
    role: UserRole;
  } | null>(null);

  const usersQuery = useQuery({
    queryKey: ["admin", "users", submittedQuery],
    queryFn: () => adminApi.searchUsers(submittedQuery),
  });

  const clubsQuery = useQuery({
    queryKey: ["admin", "clubs"],
    queryFn: () => adminApi.getClubs(),
  });

  const detailQuery = useQuery({
    queryKey: ["admin", "user", selectedUserId],
    queryFn: () => adminApi.getUserDetail(selectedUserId!),
    enabled: selectedUserId !== null,
  });

  const grantMutation = useMutation({
    mutationFn: () =>
      adminApi.grantUserRole(selectedUserId!, {
        role: grantRole,
        clubSlug: grantRole === "coordinator" && grantClubSlug ? grantClubSlug : undefined,
        facultyCode:
          grantRole === "faculty" && grantFacultyCode.trim()
            ? grantFacultyCode.trim().toUpperCase()
            : undefined,
        reason: grantReason.trim(),
      }),
    onSuccess: (res) => {
      setGrantReason("");
      setGrantFacultyCode("");
      void queryClient.invalidateQueries({ queryKey: ["admin", "user", selectedUserId] });
      void queryClient.invalidateQueries({ queryKey: ["admin", "users"] });
      void queryClient.invalidateQueries({ queryKey: ["admin", "pending-actions"] });
      void queryClient.invalidateQueries({ queryKey: ["admin", "overview"] });

      if (grantRole === "admin" || res?.status === "pending_approval" || res?.pendingAction) {
        const msg = "Sent to Pending Actions — Four-Eyes Approval Required";
        setFourEyesBanner(msg);
        pushToast({
          tone: "warning",
          title: msg,
          message: "A second admin must approve this admin role grant in Pending Actions.",
        });
      } else {
        setFourEyesBanner(null);
        pushToast({
          tone: "success",
          title: `Role "${grantRole}" granted`,
          message: "Role updated and logged in audit history.",
        });
      }
    },
    onError: (err) => {
      pushToast({
        tone: "danger",
        title: "Grant role failed",
        message: err instanceof ApiError ? err.message : "Could not grant role.",
      });
    },
  });

  const revokeMutation = useMutation({
    mutationFn: ({
      userId,
      roleId,
      reason,
    }: {
      userId: number | string;
      roleId: number | string;
      reason: string;
    }) => adminApi.revokeUserRole(userId, roleId, { reason }),
    onSuccess: () => {
      setRevokeTarget(null);
      void queryClient.invalidateQueries({ queryKey: ["admin", "user", selectedUserId] });
      void queryClient.invalidateQueries({ queryKey: ["admin", "users"] });
      pushToast({ tone: "warning", title: "Role revoked", message: "Audit entry recorded." });
    },
    onError: (err) => {
      pushToast({
        tone: "danger",
        title: "Revoke failed",
        message: err instanceof ApiError ? err.message : "Could not revoke role.",
      });
    },
  });

  const suspendMutation = useMutation({
    mutationFn: ({ userId, reason }: { userId: number | string; reason: string }) =>
      adminApi.suspendUser(userId, { reason }),
    onSuccess: () => {
      setSuspendTarget(null);
      void queryClient.invalidateQueries({ queryKey: ["admin", "user", selectedUserId] });
      void queryClient.invalidateQueries({ queryKey: ["admin", "users"] });
      pushToast({ tone: "warning", title: "Account suspended", message: "User blocked immediately." });
    },
    onError: (err) => {
      pushToast({
        tone: "danger",
        title: "Suspend failed",
        message: err instanceof ApiError ? err.message : "Could not suspend account.",
      });
    },
  });

  const unsuspendMutation = useMutation({
    mutationFn: (userId: number | string) => adminApi.unsuspendUser(userId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["admin", "user", selectedUserId] });
      void queryClient.invalidateQueries({ queryKey: ["admin", "users"] });
      pushToast({ tone: "success", title: "Account restored", message: "User status is now active." });
    },
    onError: (err) => {
      pushToast({
        tone: "danger",
        title: "Unsuspend failed",
        message: err instanceof ApiError ? err.message : "Could not unsuspend account.",
      });
    },
  });

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittedQuery(queryText.trim());
  };

  const detail = detailQuery.data;
  const users = usersQuery.data ?? [];

  return (
    <div className="stack-md">
      <div className="page-header">
        <div>
          <h1 className="page-title">Users &amp; Roles</h1>
          <p className="page-subtitle">
            Search institute accounts, manage role assignments (admin grants require four-eyes
            approval), and inspect per-user audit history.
          </p>
        </div>

        <form onSubmit={handleSearch} className="row-gap">
          <div style={{ position: "relative" }}>
            <Search
              size={15}
              style={{
                position: "absolute",
                left: 10,
                top: "50%",
                transform: "translateY(-50%)",
                color: "var(--text-muted)",
              }}
            />
            <input
              type="search"
              className="input"
              style={{ paddingLeft: 32, width: 280 }}
              placeholder="Search email, name, roll no..."
              value={queryText}
              onChange={(e) => setQueryText(e.target.value)}
            />
          </div>
          <button type="submit" className="btn btn-primary">
            Search
          </button>
        </form>
      </div>

      <div className="grid-2" style={{ alignItems: "start" }}>
        {/* Users list */}
        <div className="card stack-sm">
          <div className="card-header" style={{ marginBottom: 0 }}>
            <h2 className="card-title">Accounts ({users.length})</h2>
          </div>

          {usersQuery.isLoading ? (
            <div className="field-hint">Searching accounts…</div>
          ) : users.length === 0 ? (
            <div className="empty-state">
              <div className="empty-state-title">No matching users</div>
              <div>Try searching by @bitmesra.ac.in email or roll number.</div>
            </div>
          ) : (
            <div className="stack-sm">
              {users.map((u) => {
                const isSelected = selectedUserId !== null && String(selectedUserId) === String(u.id);
                return (
                  <button
                    key={String(u.id)}
                    type="button"
                    className="card"
                    onClick={() => {
                      setSelectedUserId(u.id);
                      setFourEyesBanner(null);
                    }}
                    style={{
                      textAlign: "left",
                      cursor: "pointer",
                      padding: "12px 14px",
                      borderColor: isSelected ? "var(--accent)" : undefined,
                      background: isSelected ? "var(--panel-hover)" : undefined,
                    }}
                  >
                    <div className="row-gap" style={{ justifyContent: "space-between" }}>
                      <strong>{u.displayName || u.email}</strong>
                      <StatusBadge status={u.status} />
                    </div>
                    <div className="mono" style={{ fontSize: 12, color: "var(--text-muted)" }}>
                      {u.email}
                      {u.rollNo ? ` · ${u.rollNo}` : ""}
                    </div>
                    <div className="row-gap" style={{ marginTop: 6 }}>
                      {u.roles
                        .filter((r) => !r.revokedAt)
                        .map((r) => (
                          <StatusBadge key={String(r.id)} status={r.role} />
                        ))}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Selected User Detail */}
        <div className="card stack-md">
          {selectedUserId === null ? (
            <div className="empty-state">
              <div className="empty-state-title">Select a user</div>
              <div>Inspect roles, grant or revoke privileges, suspend, and view audit history.</div>
            </div>
          ) : detailQuery.isLoading ? (
            <div className="field-hint">Loading user profile &amp; audit history…</div>
          ) : !detail ? (
            <div className="callout callout-danger">Could not load user details.</div>
          ) : (
            <>
              <div className="row-gap" style={{ justifyContent: "space-between" }}>
                <div>
                  <h2 className="card-title">{detail.displayName || detail.email}</h2>
                  <div className="mono" style={{ fontSize: 12, color: "var(--text-muted)" }}>
                    {detail.email}
                    {detail.rollNo ? ` · Roll ${detail.rollNo}` : ""}
                  </div>
                </div>
                <div className="row-gap">
                  <StatusBadge status={detail.status} />
                  {detail.status === "active" ? (
                    <button
                      type="button"
                      className="btn btn-danger btn-sm"
                      onClick={() => setSuspendTarget({ id: detail.id, email: detail.email })}
                    >
                      <UserX size={13} /> Suspend
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      disabled={unsuspendMutation.isPending}
                      onClick={() =>
                        requireStepUp(`Unsuspend ${detail.email}`, () => {
                          unsuspendMutation.mutate(detail.id);
                        })
                      }
                    >
                      <UserCheck size={13} /> Unsuspend
                    </button>
                  )}
                </div>
              </div>

              {fourEyesBanner && (
                <div className="callout callout-warning">
                  <ShieldAlert size={16} style={{ flexShrink: 0, marginTop: 2 }} />
                  <div>
                    <strong>{fourEyesBanner}</strong>
                    <div style={{ marginTop: 4 }}>
                      Another admin must approve this request in{" "}
                      <Link to="/pending-actions">Pending Actions</Link>.
                    </div>
                  </div>
                </div>
              )}

              {/* Active Roles */}
              <div className="stack-sm">
                <div className="field-label">Assigned Roles</div>
                {detail.roles.length === 0 ? (
                  <div className="field-hint">No roles assigned.</div>
                ) : (
                  <div className="stack-sm" style={{ gap: 6 }}>
                    {detail.roles.map((r) => (
                      <div
                        key={String(r.id)}
                        className="row-gap"
                        style={{
                          justifyContent: "space-between",
                          padding: "8px 10px",
                          background: "var(--bg-subtle)",
                          borderRadius: "var(--radius-sm)",
                        }}
                      >
                        <div className="row-gap">
                          <StatusBadge status={r.role} />
                          {r.clubName || r.clubSlug ? (
                            <span style={{ fontSize: 12 }}>
                              Club: <strong>{r.clubName || r.clubSlug}</strong>
                            </span>
                          ) : null}
                          {r.facultyCode ? (
                            <span className="mono" style={{ fontSize: 12 }}>
                              Initials: {r.facultyCode}
                            </span>
                          ) : null}
                          {r.revokedAt && <StatusBadge tone="danger">Revoked</StatusBadge>}
                        </div>
                        {!r.revokedAt && r.role !== "student" && (
                          <button
                            type="button"
                            className="btn btn-danger btn-sm"
                            onClick={() =>
                              setRevokeTarget({
                                userId: detail.id,
                                userEmail: detail.email,
                                role: r,
                              })
                            }
                          >
                            <XCircle size={13} /> Revoke
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Grant Role Form */}
              <div
                className="stack-sm"
                style={{
                  padding: 14,
                  border: "1px solid var(--border)",
                  borderRadius: "var(--radius-sm)",
                }}
              >
                <div className="row-gap">
                  <ShieldPlus size={16} style={{ color: "var(--accent)" }} />
                  <span className="field-label">Grant Role</span>
                </div>

                {grantRole === "admin" && (
                  <div className="callout callout-warning" style={{ fontSize: 12 }}>
                    <AlertCircle size={14} style={{ flexShrink: 0, marginTop: 2 }} />
                    <span>
                      Granting <strong>admin</strong> enforces the Four-Eyes rule: it creates a{" "}
                      <code className="mono">pending_actions</code> request requiring a second admin
                      to approve.
                    </span>
                  </div>
                )}

                <div className="grid-2">
                  <label className="field">
                    <span className="field-label">Role</span>
                    <select
                      className="select"
                      value={grantRole}
                      onChange={(e) => setGrantRole(e.target.value as RoleName)}
                    >
                      {ASSIGNABLE_ROLES.map((r) => (
                        <option key={r} value={r}>
                          {r}
                        </option>
                      ))}
                    </select>
                  </label>

                  {grantRole === "coordinator" && (
                    <label className="field">
                      <span className="field-label">Club *</span>
                      <select
                        className="select"
                        value={grantClubSlug}
                        onChange={(e) => setGrantClubSlug(e.target.value)}
                      >
                        <option value="">Select club…</option>
                        {(clubsQuery.data ?? []).map((c) => (
                          <option key={c.slug} value={c.slug}>
                            {c.name} ({c.slug})
                          </option>
                        ))}
                      </select>
                    </label>
                  )}

                  {grantRole === "faculty" && (
                    <label className="field">
                      <span className="field-label">Faculty Initials (facultyCode) *</span>
                      <input
                        className="input mono"
                        placeholder="e.g., JKC"
                        value={grantFacultyCode}
                        onChange={(e) => setGrantFacultyCode(e.target.value)}
                      />
                    </label>
                  )}
                </div>

                <label className="field">
                  <span className="field-label">Reason (audited) *</span>
                  <input
                    className="input"
                    placeholder="e.g., Appointed campus organizer for Odd Sem 2026"
                    value={grantReason}
                    onChange={(e) => setGrantReason(e.target.value)}
                  />
                </label>

                <div className="row-gap" style={{ justifyContent: "flex-end" }}>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    disabled={
                      grantReason.trim().length < 3 ||
                      (grantRole === "coordinator" && !grantClubSlug) ||
                      (grantRole === "faculty" && !grantFacultyCode.trim()) ||
                      grantMutation.isPending
                    }
                    onClick={() =>
                      requireStepUp(`Grant "${grantRole}" role to ${detail.email}`, () => {
                        grantMutation.mutate();
                      })
                    }
                  >
                    {grantMutation.isPending
                      ? "Submitting..."
                      : grantRole === "admin"
                        ? "Request Admin Grant (Four-Eyes)"
                        : `Grant ${grantRole}`}
                  </button>
                </div>
              </div>

              {/* Inline User Audit History */}
              <div className="stack-sm">
                <div className="field-label">
                  Inline Audit History ({detail.auditHistory.length})
                </div>
                {detail.auditHistory.length === 0 ? (
                  <div className="field-hint">No audit entries recorded for this account.</div>
                ) : (
                  <div className="table-wrap">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>Time</th>
                          <th>Action</th>
                          <th>Reason</th>
                        </tr>
                      </thead>
                      <tbody>
                        {detail.auditHistory.slice(0, 10).map((a) => (
                          <tr key={String(a.id)}>
                            <td style={{ fontSize: 11, whiteSpace: "nowrap" }}>
                              {new Date(a.at).toLocaleString()}
                            </td>
                            <td className="mono">{a.action}</td>
                            <td style={{ fontSize: 12, color: "var(--text-muted)" }}>
                              {a.reason || "—"}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Suspend Typed Confirm */}
      <TypedConfirmDialog
        open={Boolean(suspendTarget)}
        title="Suspend Account"
        description={`Suspending ${suspendTarget?.email} immediately revokes their ability to sign in or perform any authenticated API action.`}
        targetName={suspendTarget?.email ?? ""}
        confirmLabel="Suspend User"
        requireReason
        reasonPlaceholder="Explain why this account is being suspended..."
        busy={suspendMutation.isPending}
        onCancel={() => setSuspendTarget(null)}
        onConfirm={(reason) => {
          if (!suspendTarget) return;
          const target = suspendTarget;
          requireStepUp(`Suspend user ${target.email}`, () => {
            suspendMutation.mutate({ userId: target.id, reason });
          });
        }}
      />

      {/* Revoke Role Typed Confirm */}
      <TypedConfirmDialog
        open={Boolean(revokeTarget)}
        title="Revoke User Role"
        description={`Revoking the "${revokeTarget?.role.role}" role from ${revokeTarget?.userEmail} immediately strips those permissions.`}
        targetName={revokeTarget?.role.role ?? ""}
        confirmLabel="Revoke Role"
        requireReason
        reasonPlaceholder="Reason for revoking this role..."
        busy={revokeMutation.isPending}
        onCancel={() => setRevokeTarget(null)}
        onConfirm={(reason) => {
          if (!revokeTarget) return;
          const t = revokeTarget;
          requireStepUp(`Revoke "${t.role.role}" from ${t.userEmail}`, () => {
            revokeMutation.mutate({ userId: t.userId, roleId: t.role.id, reason });
          });
        }}
      />
    </div>
  );
}
