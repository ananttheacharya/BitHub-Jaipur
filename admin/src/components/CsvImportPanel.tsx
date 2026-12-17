import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, FileSpreadsheet, RotateCcw, Upload } from "lucide-react";
import { adminApi, ApiError } from "../api";
import type { ImportBatch, ImportKind } from "../types/admin";
import { useAdminAuth } from "../auth/AuthContext";
import { useToast } from "./Toast";
import { StatusBadge } from "./StatusBadge";
import { JsonDiffViewer } from "./JsonDiffViewer";
import { TypedConfirmDialog } from "./TypedConfirmDialog";

const KIND_LABELS: Record<ImportKind, string> = {
  rooms: "Classrooms Inventory (rooms)",
  timetable: "Master Timetable (timetable)",
  calendar: "Academic Calendar & Holidays (calendar)",
  faculty: "Faculty Directory (faculty)",
  programmes: "Programmes (programmes)",
  clubs: "Clubs (clubs)",
  videos: "Curated Videos (videos)",
  content: "Curriculum & Content (content)",
};

function countDiffField(val: unknown): number {
  if (typeof val === "number") return val;
  if (Array.isArray(val)) return val.length;
  return 0;
}

export function CsvImportPanel({
  allowedKinds,
  defaultKind,
  title = "CSV Import (Dry Run → Diff → Apply / Rollback)",
  subtitle = "Every import runs a dry-run diff first, records the file SHA-256, and can be rolled back.",
  showHistory = true,
}: {
  allowedKinds: ImportKind[];
  defaultKind?: ImportKind;
  title?: string;
  subtitle?: string;
  showHistory?: boolean;
}) {
  const queryClient = useQueryClient();
  const { requireStepUp } = useAdminAuth();
  const { pushToast } = useToast();

  const [kind, setKind] = useState<ImportKind>(defaultKind ?? allowedKinds[0] ?? "timetable");
  const [fileName, setFileName] = useState("");
  const [csvText, setCsvText] = useState("");
  const [activeBatch, setActiveBatch] = useState<ImportBatch | null>(null);
  const [rollbackTarget, setRollbackTarget] = useState<ImportBatch | null>(null);

  const importsQuery = useQuery({
    queryKey: ["admin", "imports"],
    queryFn: () => adminApi.getImports(),
  });

  const filteredHistory = useMemo(() => {
    const all = importsQuery.data ?? [];
    return all.filter((b) => allowedKinds.includes(b.kind));
  }, [importsQuery.data, allowedKinds]);

  const dryRunMutation = useMutation({
    mutationFn: () =>
      adminApi.dryRunImport(kind, {
        fileName: fileName.trim() || `${kind}-${new Date().toISOString().slice(0, 10)}.csv`,
        csvText,
      }),
    onSuccess: (batch) => {
      setActiveBatch(batch);
      void queryClient.invalidateQueries({ queryKey: ["admin", "imports"] });
      pushToast({
        tone: batch.rowsErr > 0 ? "warning" : "info",
        title: "Dry-run diff ready",
        message: `Batch #${batch.id}: ${batch.rowsOk}/${batch.rowsTotal} rows valid (${batch.rowsErr} errors).`,
      });
    },
    onError: (err) => {
      pushToast({
        tone: "danger",
        title: "Dry run failed",
        message: err instanceof ApiError ? err.message : "Could not parse CSV.",
      });
    },
  });

  const applyMutation = useMutation({
    mutationFn: (batchId: number | string) => adminApi.applyImport(batchId),
    onSuccess: (batch) => {
      setActiveBatch(batch);
      void queryClient.invalidateQueries({ queryKey: ["admin", "imports"] });
      void queryClient.invalidateQueries({ queryKey: ["admin", "overview"] });
      void queryClient.invalidateQueries({ queryKey: ["admin", "faculty"] });
      void queryClient.invalidateQueries({ queryKey: ["admin", "rooms"] });
      pushToast({
        tone: "success",
        title: `Import batch #${batch.id} applied`,
        message: `${batch.fileName} (${batch.kind}) is now live.`,
      });
    },
    onError: (err) => {
      pushToast({
        tone: "danger",
        title: "Apply failed",
        message: err instanceof ApiError ? err.message : "Could not apply import batch.",
      });
    },
  });

  const rollbackMutation = useMutation({
    mutationFn: (batchId: number | string) => adminApi.rollbackImport(batchId),
    onSuccess: (batch) => {
      setRollbackTarget(null);
      if (activeBatch && String(activeBatch.id) === String(batch.id)) {
        setActiveBatch(batch);
      }
      void queryClient.invalidateQueries({ queryKey: ["admin", "imports"] });
      void queryClient.invalidateQueries({ queryKey: ["admin", "overview"] });
      pushToast({
        tone: "warning",
        title: `Import batch #${batch.id} rolled back`,
        message: `${batch.fileName} changes reverted.`,
      });
    },
    onError: (err) => {
      pushToast({
        tone: "danger",
        title: "Rollback failed",
        message: err instanceof ApiError ? err.message : "Could not roll back batch.",
      });
    },
  });

  const handleFileUpload = async (file: File | undefined) => {
    if (!file) return;
    setFileName(file.name);
    const text = await file.text();
    setCsvText(text);
  };

  const triggerDryRun = () => {
    if (!csvText.trim()) return;
    requireStepUp(`Dry-run CSV import (${kind})`, () => {
      dryRunMutation.mutate();
    });
  };

  const triggerApply = (batch: ImportBatch) => {
    requireStepUp(`Apply import batch #${batch.id} (${batch.kind})`, () => {
      applyMutation.mutate(batch.id);
    });
  };

  return (
    <div className="stack-md">
      <div className="card stack-md">
        <div className="card-header" style={{ marginBottom: 0 }}>
          <div>
            <h3 className="card-title">{title}</h3>
            <p className="card-subtitle">{subtitle}</p>
          </div>
        </div>

        <div className="grid-2">
          <label className="field">
            <span className="field-label">Import Kind</span>
            <select
              className="select"
              value={kind}
              onChange={(e) => setKind(e.target.value as ImportKind)}
            >
              {allowedKinds.map((k) => (
                <option key={k} value={k}>
                  {KIND_LABELS[k] ?? k}
                </option>
              ))}
            </select>
          </label>

          <label className="field">
            <span className="field-label">Upload CSV File</span>
            <input
              type="file"
              accept=".csv,text/csv"
              className="input"
              onChange={(e) => void handleFileUpload(e.target.files?.[0])}
            />
          </label>
        </div>

        <div className="grid-2">
          <label className="field">
            <span className="field-label">File Name</span>
            <input
              type="text"
              className="input mono"
              placeholder={`${kind}.csv`}
              value={fileName}
              onChange={(e) => setFileName(e.target.value)}
            />
          </label>
          <div className="field" style={{ justifyContent: "flex-end" }}>
            <button
              type="button"
              className="btn btn-primary"
              disabled={!csvText.trim() || dryRunMutation.isPending}
              onClick={triggerDryRun}
            >
              <Upload size={15} />
              {dryRunMutation.isPending ? "Running dry run..." : "Run Dry-Run Diff"}
            </button>
          </div>
        </div>

        <label className="field">
          <span className="field-label">CSV Content Preview / Paste</span>
          <textarea
            className="textarea mono"
            rows={5}
            placeholder="Paste CSV text or select a .csv file above..."
            value={csvText}
            onChange={(e) => setCsvText(e.target.value)}
          />
        </label>

        {activeBatch && (
          <div
            className="card stack-sm"
            style={{ background: "var(--bg-subtle)", borderColor: "var(--border-strong)" }}
          >
            <div className="row-gap" style={{ justifyContent: "space-between" }}>
              <div className="row-gap">
                <FileSpreadsheet size={18} style={{ color: "var(--accent)" }} />
                <strong>
                  Batch #{activeBatch.id} · {activeBatch.fileName}
                </strong>
                <StatusBadge status={activeBatch.status} />
              </div>
              <span className="mono" style={{ fontSize: 11, color: "var(--text-muted)" }}>
                SHA-256: {activeBatch.sha256 ? activeBatch.sha256.slice(0, 16) + "…" : "n/a"}
              </span>
            </div>

            <div className="row-gap">
              <StatusBadge tone="neutral">Total: {activeBatch.rowsTotal}</StatusBadge>
              <StatusBadge tone="success">OK: {activeBatch.rowsOk}</StatusBadge>
              <StatusBadge tone={activeBatch.rowsErr > 0 ? "danger" : "neutral"}>
                Errors: {activeBatch.rowsErr}
              </StatusBadge>
              {activeBatch.diff && (
                <>
                  <StatusBadge tone="info">
                    Added: {countDiffField(activeBatch.diff.added)}
                  </StatusBadge>
                  <StatusBadge tone="warning">
                    Updated: {countDiffField(activeBatch.diff.updated)}
                  </StatusBadge>
                  <StatusBadge tone="danger">
                    Removed: {countDiffField(activeBatch.diff.removed)}
                  </StatusBadge>
                </>
              )}
            </div>

            {activeBatch.diff && (
              <JsonDiffViewer
                beforeLabel="Diff Summary / Warnings"
                afterLabel="Diff Payload"
                before={{
                  warnings: activeBatch.diff.warnings ?? [],
                  errors: activeBatch.diff.errors ?? [],
                }}
                after={activeBatch.diff}
              />
            )}

            <div className="row-gap" style={{ justifyContent: "flex-end" }}>
              {activeBatch.status === "dry_run" && (
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={applyMutation.isPending}
                  onClick={() => triggerApply(activeBatch)}
                >
                  <CheckCircle2 size={15} />
                  {applyMutation.isPending ? "Applying..." : "Apply Batch"}
                </button>
              )}
              {activeBatch.status === "applied" && (
                <button
                  type="button"
                  className="btn btn-danger"
                  onClick={() => setRollbackTarget(activeBatch)}
                >
                  <RotateCcw size={15} /> Rollback Batch
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {showHistory && (
        <div className="card stack-sm">
          <div className="card-header" style={{ marginBottom: 0 }}>
            <div>
              <h3 className="card-title">Import Batch History</h3>
              <p className="card-subtitle">
                Versioned import runs with SHA-256 integrity hashes and rollback controls
              </p>
            </div>
          </div>

          {importsQuery.isLoading ? (
            <div style={{ color: "var(--text-muted)", fontSize: 13 }}>Loading import batches…</div>
          ) : filteredHistory.length === 0 ? (
            <div className="empty-state">
              <div className="empty-state-title">No import batches yet</div>
              <div>Run a CSV dry run above to create the first versioned batch.</div>
            </div>
          ) : (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Batch</th>
                    <th>Kind</th>
                    <th>File</th>
                    <th>Rows</th>
                    <th>SHA-256</th>
                    <th>Status</th>
                    <th>Created</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredHistory.map((b) => (
                    <tr key={String(b.id)}>
                      <td className="mono">#{b.id}</td>
                      <td>
                        <StatusBadge tone="neutral">{b.kind}</StatusBadge>
                      </td>
                      <td>{b.fileName}</td>
                      <td className="mono">
                        {b.rowsOk}/{b.rowsTotal}
                        {b.rowsErr > 0 && (
                          <span style={{ color: "var(--danger)" }}> ({b.rowsErr} err)</span>
                        )}
                      </td>
                      <td className="mono" title={b.sha256}>
                        {b.sha256 ? `${b.sha256.slice(0, 12)}…` : "—"}
                      </td>
                      <td>
                        <StatusBadge status={b.status} />
                      </td>
                      <td style={{ whiteSpace: "nowrap", fontSize: 12 }}>
                        {new Date(b.createdAt).toLocaleString()}
                      </td>
                      <td>
                        <div className="row-gap">
                          <button
                            type="button"
                            className="btn btn-sm"
                            onClick={() => setActiveBatch(b)}
                          >
                            Inspect
                          </button>
                          {b.status === "dry_run" && (
                            <button
                              type="button"
                              className="btn btn-primary btn-sm"
                              onClick={() => triggerApply(b)}
                            >
                              Apply
                            </button>
                          )}
                          {b.status === "applied" && (
                            <button
                              type="button"
                              className="btn btn-danger btn-sm"
                              onClick={() => setRollbackTarget(b)}
                            >
                              Rollback
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      <TypedConfirmDialog
        open={Boolean(rollbackTarget)}
        title="Rollback Import Batch"
        description={`Rolling back batch #${rollbackTarget?.id} (${rollbackTarget?.fileName}) will revert the imported records for "${rollbackTarget?.kind}".`}
        targetName={rollbackTarget?.fileName ?? ""}
        confirmLabel="Rollback Batch"
        busy={rollbackMutation.isPending}
        onCancel={() => setRollbackTarget(null)}
        onConfirm={() => {
          if (!rollbackTarget) return;
          const target = rollbackTarget;
          requireStepUp(`Rollback import batch #${target.id}`, () => {
            rollbackMutation.mutate(target.id);
          });
        }}
      />
    </div>
  );
}
