import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ColumnDef } from "@tanstack/react-table";
import { Plus, Trash2 } from "lucide-react";
import { adminApi, ApiError } from "../api";
import type { CreateRoomOverridePayload, RoomInventoryItem, RoomOverride } from "../types/admin";
import { useAdminAuth } from "../auth/AuthContext";
import { useToast } from "../components/Toast";
import { CsvImportPanel } from "../components/CsvImportPanel";
import { DataTable } from "../components/DataTable";
import { StatusBadge } from "../components/StatusBadge";
import { TypedConfirmDialog } from "../components/TypedConfirmDialog";

export function RoomsTimetablePage() {
  const queryClient = useQueryClient();
  const { requireStepUp } = useAdminAuth();
  const { pushToast } = useToast();

  const [tab, setTab] = useState<"imports" | "inventory" | "overrides">("imports");
  const [deleteTarget, setDeleteTarget] = useState<RoomOverride | null>(null);

  const [form, setForm] = useState<CreateRoomOverridePayload>({
    classroomId: "CR-01",
    date: new Date().toISOString().slice(0, 10),
    start: "10:00",
    end: "11:00",
    kind: "blocked",
    reason: "",
  });

  const roomsQuery = useQuery({
    queryKey: ["admin", "rooms"],
    queryFn: () => adminApi.getRoomsInventory(),
  });

  const overridesQuery = useQuery({
    queryKey: ["admin", "room-overrides"],
    queryFn: () => adminApi.getRoomOverrides(),
  });

  const createOverrideMutation = useMutation({
    mutationFn: () => adminApi.createRoomOverride(form),
    onSuccess: () => {
      setForm((p) => ({ ...p, reason: "" }));
      void queryClient.invalidateQueries({ queryKey: ["admin", "room-overrides"] });
      pushToast({
        tone: "success",
        title: "Room override created",
        message: `${form.classroomId} marked ${form.kind} on ${form.date}.`,
      });
    },
    onError: (err) => {
      pushToast({
        tone: "danger",
        title: "Create override failed",
        message: err instanceof ApiError ? err.message : "Could not create room override.",
      });
    },
  });

  const deleteOverrideMutation = useMutation({
    mutationFn: (id: number | string) => adminApi.deleteRoomOverride(id),
    onSuccess: () => {
      setDeleteTarget(null);
      void queryClient.invalidateQueries({ queryKey: ["admin", "room-overrides"] });
      pushToast({ tone: "warning", title: "Room override deleted", message: "Logged to audit." });
    },
    onError: (err) => {
      pushToast({
        tone: "danger",
        title: "Delete failed",
        message: err instanceof ApiError ? err.message : "Could not delete override.",
      });
    },
  });

  const roomColumns = useMemo<ColumnDef<RoomInventoryItem, unknown>[]>(
    () => [
      {
        accessorKey: "classroomId",
        header: "Room ID",
        cell: ({ row }) => (
          <span className="mono" style={{ fontWeight: 700 }}>
            {row.original.classroomId}
          </span>
        ),
      },
      { accessorKey: "displayName", header: "Display Name" },
      {
        accessorKey: "venueType",
        header: "Venue Type",
        cell: ({ row }) => <StatusBadge tone="neutral">{row.original.venueType}</StatusBadge>,
      },
      {
        accessorKey: "building",
        header: "Building / Floor",
        cell: ({ row }) =>
          [row.original.building, row.original.floor].filter(Boolean).join(" · ") || "—",
      },
      {
        accessorKey: "capacity",
        header: "Capacity",
        cell: ({ row }) => (row.original.capacity != null ? row.original.capacity : "—"),
      },
    ],
    [],
  );

  const overrideColumns = useMemo<ColumnDef<RoomOverride, unknown>[]>(
    () => [
      {
        accessorKey: "classroomId",
        header: "Room",
        cell: ({ row }) => (
          <span className="mono" style={{ fontWeight: 700 }}>
            {row.original.classroomId}
          </span>
        ),
      },
      { accessorKey: "date", header: "Date", cell: ({ row }) => <span className="mono">{row.original.date}</span> },
      {
        id: "window",
        header: "Time Window",
        cell: ({ row }) => (
          <span className="mono">
            {row.original.startTime} – {row.original.endTime}
          </span>
        ),
      },
      {
        accessorKey: "kind",
        header: "Kind",
        cell: ({ row }) => <StatusBadge status={row.original.kind} />,
      },
      { accessorKey: "reason", header: "Reason" },
      {
        id: "actions",
        header: "Actions",
        enableSorting: false,
        cell: ({ row }) => (
          <button
            type="button"
            className="btn btn-danger btn-sm"
            onClick={() => setDeleteTarget(row.original)}
          >
            <Trash2 size={13} /> Delete
          </button>
        ),
      },
    ],
    [],
  );

  return (
    <div className="stack-md">
      <div className="page-header">
        <div>
          <h1 className="page-title">Rooms &amp; Timetable</h1>
          <p className="page-subtitle">
            Classroom inventory, versioned CSV imports (rooms, master timetable, academic calendar),
            and one-off room availability overrides.
          </p>
        </div>

        <div className="pill-group">
          <button
            type="button"
            className={`pill${tab === "imports" ? " active" : ""}`}
            onClick={() => setTab("imports")}
          >
            CSV Imports &amp; History
          </button>
          <button
            type="button"
            className={`pill${tab === "inventory" ? " active" : ""}`}
            onClick={() => setTab("inventory")}
          >
            Classroom Inventory ({roomsQuery.data?.length ?? 0})
          </button>
          <button
            type="button"
            className={`pill${tab === "overrides" ? " active" : ""}`}
            onClick={() => setTab("overrides")}
          >
            Room Overrides ({overridesQuery.data?.length ?? 0})
          </button>
        </div>
      </div>

      {tab === "imports" && (
        <CsvImportPanel
          allowedKinds={["rooms", "timetable", "calendar"]}
          defaultKind="timetable"
          title="Timetable, Rooms & Calendar CSV Import"
          subtitle="Upload master_timetable.csv, classrooms.csv, or calendar.csv. Always dry-runs first with diff preview and rollback."
        />
      )}

      {tab === "inventory" && (
        <div className="card">
          {roomsQuery.isLoading ? (
            <div className="field-hint">Loading classroom inventory…</div>
          ) : (
            <DataTable
              data={roomsQuery.data ?? []}
              columns={roomColumns}
              searchPlaceholder="Search CR-01, building, venue type..."
              emptyTitle="No classrooms loaded"
              emptyDescription="Import a rooms CSV in the CSV Imports tab."
              csvFilename="classrooms-inventory.csv"
            />
          )}
        </div>
      )}

      {tab === "overrides" && (
        <div className="stack-md">
          <div className="card stack-md">
            <div className="card-header" style={{ marginBottom: 0 }}>
              <div>
                <h2 className="card-title">Create Room Override</h2>
                <p className="card-subtitle">
                  Block a classroom for an exam/seminar or free a cancelled slot for one date.
                </p>
              </div>
            </div>

            <div className="grid-4">
              <label className="field">
                <span className="field-label">Classroom ID *</span>
                <input
                  className="input mono"
                  value={form.classroomId}
                  onChange={(e) => setForm((p) => ({ ...p, classroomId: e.target.value.toUpperCase() }))}
                  placeholder="CR-03"
                />
              </label>

              <label className="field">
                <span className="field-label">Date *</span>
                <input
                  type="date"
                  className="input mono"
                  value={form.date}
                  onChange={(e) => setForm((p) => ({ ...p, date: e.target.value }))}
                />
              </label>

              <label className="field">
                <span className="field-label">Start Time *</span>
                <input
                  type="time"
                  className="input mono"
                  value={form.start}
                  onChange={(e) => setForm((p) => ({ ...p, start: e.target.value }))}
                />
              </label>

              <label className="field">
                <span className="field-label">End Time *</span>
                <input
                  type="time"
                  className="input mono"
                  value={form.end}
                  onChange={(e) => setForm((p) => ({ ...p, end: e.target.value }))}
                />
              </label>
            </div>

            <div className="grid-2">
              <label className="field">
                <span className="field-label">Override Kind</span>
                <select
                  className="select"
                  value={form.kind}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, kind: e.target.value as "blocked" | "freed" }))
                  }
                >
                  <option value="blocked">blocked (occupied / reserved)</option>
                  <option value="freed">freed (scheduled class cancelled)</option>
                </select>
              </label>

              <label className="field">
                <span className="field-label">Reason *</span>
                <input
                  className="input"
                  placeholder="e.g., Guest lecture by Alumni Cell"
                  value={form.reason}
                  onChange={(e) => setForm((p) => ({ ...p, reason: e.target.value }))}
                />
              </label>
            </div>

            <div className="row-gap" style={{ justifyContent: "flex-end" }}>
              <button
                type="button"
                className="btn btn-primary"
                disabled={
                  !form.classroomId.trim() ||
                  !form.date ||
                  form.reason.trim().length < 3 ||
                  createOverrideMutation.isPending
                }
                onClick={() =>
                  requireStepUp(`Create room override for ${form.classroomId}`, () => {
                    createOverrideMutation.mutate();
                  })
                }
              >
                <Plus size={15} /> Create Override
              </button>
            </div>
          </div>

          <div className="card">
            {overridesQuery.isLoading ? (
              <div className="field-hint">Loading overrides…</div>
            ) : (
              <DataTable
                data={overridesQuery.data ?? []}
                columns={overrideColumns}
                searchPlaceholder="Search room, date, reason..."
                emptyTitle="No room overrides"
                emptyDescription="One-off classroom blocks and cancellations will appear here."
                csvFilename="room-overrides.csv"
              />
            )}
          </div>
        </div>
      )}

      <TypedConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Room Override"
        description={`Deleting override #${deleteTarget?.id} for ${deleteTarget?.classroomId} on ${deleteTarget?.date} restores the default timetable schedule.`}
        targetName={deleteTarget?.classroomId ?? ""}
        confirmLabel="Delete Override"
        busy={deleteOverrideMutation.isPending}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (!deleteTarget) return;
          const target = deleteTarget;
          requireStepUp(`Delete room override #${target.id} (${target.classroomId})`, () => {
            deleteOverrideMutation.mutate(target.id);
          });
        }}
      />
    </div>
  );
}
