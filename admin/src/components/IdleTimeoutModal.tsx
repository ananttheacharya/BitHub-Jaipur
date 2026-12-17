import { Clock } from "lucide-react";

export function IdleTimeoutModal({
  open,
  secondsRemaining,
  onStaySignedIn,
  onSignOutNow,
}: {
  open: boolean;
  secondsRemaining: number;
  onStaySignedIn: () => void;
  onSignOutNow: () => void;
}) {
  if (!open) return null;

  const mins = Math.floor(secondsRemaining / 60);
  const secs = secondsRemaining % 60;
  const formatted = `${mins}:${String(secs).padStart(2, "0")}`;

  return (
    <div
      className="modal-backdrop"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="idle-timeout-title"
    >
      <div className="modal-card">
        <div className="row-gap" style={{ marginBottom: 8 }}>
          <Clock size={20} style={{ color: "var(--warning)" }} />
          <h3 id="idle-timeout-title" className="modal-title">
            Session Idle Timeout Warning
          </h3>
        </div>
        <p style={{ margin: "0 0 12px", color: "var(--text-muted)", fontSize: 13 }}>
          Admin sessions automatically sign out after 15 minutes of inactivity. You will be signed
          out in <strong className="mono" style={{ color: "var(--danger)" }}>{formatted}</strong>.
        </p>
        <div className="modal-footer">
          <button type="button" className="btn" onClick={onSignOutNow}>
            Sign out now
          </button>
          <button type="button" className="btn btn-primary" onClick={onStaySignedIn} autoFocus>
            Stay signed in
          </button>
        </div>
      </div>
    </div>
  );
}
