import { useEffect, useState } from "react";
import { AlertTriangle } from "lucide-react";

export interface TypedConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  targetName: string;
  confirmLabel?: string;
  requireReason?: boolean;
  reasonLabel?: string;
  reasonPlaceholder?: string;
  busy?: boolean;
  onCancel: () => void;
  onConfirm: (reason: string) => void;
}

export function TypedConfirmDialog({
  open,
  title,
  description,
  targetName,
  confirmLabel = "Confirm destructive action",
  requireReason = false,
  reasonLabel = "Audit reason",
  reasonPlaceholder = "Explain why this action is being taken...",
  busy = false,
  onCancel,
  onConfirm,
}: TypedConfirmDialogProps) {
  const [typed, setTyped] = useState("");
  const [reason, setReason] = useState("");

  useEffect(() => {
    if (open) {
      setTyped("");
      setReason("");
    }
  }, [open, targetName]);

  if (!open) return null;

  const nameMatches = typed.trim() === targetName.trim();
  const reasonOk = !requireReason || reason.trim().length >= 3;
  const canConfirm = nameMatches && reasonOk && !busy;

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="typed-confirm-title"
    >
      <div className="modal-card">
        <div className="row-gap" style={{ marginBottom: 8 }}>
          <AlertTriangle size={20} style={{ color: "var(--danger)" }} />
          <h3 id="typed-confirm-title" className="modal-title">
            {title}
          </h3>
        </div>
        <p style={{ margin: "0 0 14px", color: "var(--text-muted)", fontSize: 13 }}>
          {description}
        </p>

        <div className="stack-sm">
          {requireReason && (
            <label className="field">
              <span className="field-label">{reasonLabel} *</span>
              <textarea
                className="textarea"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder={reasonPlaceholder}
                rows={2}
              />
            </label>
          )}

          <label className="field">
            <span className="field-label">
              Type <code className="mono">{targetName}</code> to confirm
            </span>
            <input
              type="text"
              className="input mono"
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              placeholder={targetName}
              autoFocus
              autoComplete="off"
            />
          </label>
        </div>

        <div className="modal-footer">
          <button type="button" className="btn" onClick={onCancel} disabled={busy}>
            Cancel
          </button>
          <button
            type="button"
            className="btn btn-danger"
            disabled={!canConfirm}
            onClick={() => onConfirm(reason.trim())}
          >
            {busy ? "Processing..." : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
