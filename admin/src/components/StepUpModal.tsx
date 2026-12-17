import { useEffect, useState } from "react";
import { ShieldCheck } from "lucide-react";

export interface StepUpModalProps {
  open: boolean;
  actionLabel: string;
  authMode: "clerk" | "dev";
  onCancel: () => void;
  onVerified: () => void;
}

export function StepUpModal({
  open,
  actionLabel,
  authMode,
  onCancel,
  onVerified,
}: StepUpModalProps) {
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setCode("");
      setError(null);
    }
  }, [open]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = code.replace(/\s+/g, "");
    if (!/^\d{6}$/.test(cleaned)) {
      setError("Enter a valid 6-digit TOTP authenticator code.");
      return;
    }
    onVerified();
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="step-up-title"
    >
      <div className="modal-card">
        <div className="row-gap" style={{ marginBottom: 8 }}>
          <ShieldCheck size={20} style={{ color: "var(--accent)" }} />
          <h3 id="step-up-title" className="modal-title">
            Fresh MFA Step-Up Required
          </h3>
        </div>
        <p style={{ margin: "0 0 12px", fontSize: 13, color: "var(--text-muted)" }}>
          Sensitive action: <strong style={{ color: "var(--text-strong)" }}>{actionLabel}</strong>.
          Confirm your authenticator TOTP code before proceeding.
        </p>

        {authMode === "dev" && (
          <div className="callout callout-info" style={{ marginBottom: 12 }}>
            <div>
              <strong>Local QA mode:</strong> Enter any 6-digit code (e.g.{" "}
              <code className="mono">000000</code>) to simulate fresh TOTP step-up verification.
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="stack-sm">
          <label className="field">
            <span className="field-label">6-digit Authenticator Code</span>
            <input
              type="text"
              inputMode="numeric"
              maxLength={6}
              className="input mono"
              placeholder="123456"
              value={code}
              onChange={(e) => {
                setCode(e.target.value.replace(/[^\d]/g, "").slice(0, 6));
                setError(null);
              }}
              autoFocus
              autoComplete="one-time-code"
            />
          </label>
          {error && <div style={{ color: "var(--danger)", fontSize: 12 }}>{error}</div>}
          <div className="modal-footer">
            <button type="button" className="btn" onClick={onCancel}>
              Cancel
            </button>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={code.length !== 6}
            >
              Verify &amp; Continue
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
