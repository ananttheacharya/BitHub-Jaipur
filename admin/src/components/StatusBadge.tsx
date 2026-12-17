import type { ReactNode } from "react";

export type BadgeTone = "neutral" | "success" | "warning" | "danger" | "info" | "accent";

const STATUS_TONE_MAP: Record<string, BadgeTone> = {
  active: "success",
  approved: "success",
  applied: "success",
  sent: "success",
  granted: "success",
  verified: "success",
  freed: "success",
  resolved: "success",

  pending: "warning",
  open: "warning",
  dry_run: "warning",
  queued: "warning",
  sending: "info",
  inferred: "warning",

  rejected: "danger",
  suspended: "danger",
  removed: "danger",
  taken_down: "danger",
  failed: "danger",
  revoked: "danger",
  blocked: "danger",
  suppressed: "danger",
  bounce: "danger",
  complaint: "danger",
  rolled_back: "warning",
  expired: "neutral",
  dismissed: "neutral",
  none: "neutral",

  admin: "accent",
  organizer: "info",
  coordinator: "success",
  faculty: "info",
  student: "neutral",
};

export function StatusBadge({
  status,
  tone,
  children,
}: {
  status?: string;
  tone?: BadgeTone;
  children?: ReactNode;
}) {
  const resolvedTone =
    tone ?? (status ? STATUS_TONE_MAP[status.toLowerCase()] ?? "neutral" : "neutral");
  return <span className={`badge badge-${resolvedTone}`}>{children ?? status}</span>;
}
