import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import type { ColumnDef } from "@tanstack/react-table";
import { Upload } from "lucide-react";
import { adminApi } from "../api";
import type { AdminFacultyMember } from "../types/admin";
import { DataTable } from "../components/DataTable";
import { StatusBadge } from "../components/StatusBadge";
import { CsvImportPanel } from "../components/CsvImportPanel";

export function FacultyPage() {
  const [filter, setFilter] = useState<"all" | "verified" | "unverified" | "consented">("all");
  const [showImport, setShowImport] = useState(false);

  const facultyQuery = useQuery({
    queryKey: ["admin", "faculty"],
    queryFn: () => adminApi.getFaculty(),
  });

  const rows = useMemo(() => {
    const all = facultyQuery.data ?? [];
    if (filter === "verified") return all.filter((f) => f.isVerified);
    if (filter === "unverified") return all.filter((f) => !f.isVerified);
    if (filter === "consented") return all.filter((f) => f.consentStatus === "granted");
    return all;
  }, [facultyQuery.data, filter]);

  const columns = useMemo<ColumnDef<AdminFacultyMember, unknown>[]>(
    () => [
      {
        accessorKey: "facultyCode",
        header: "Initials",
        cell: ({ row }) => (
          <span className="mono" style={{ fontWeight: 700 }}>
            {row.original.facultyCode}
          </span>
        ),
      },
      {
        accessorKey: "fullName",
        header: "Full Name",
        cell: ({ row }) =>
          row.original.fullName ? (
            <strong>{row.original.fullName}</strong>
          ) : (
            <span style={{ color: "var(--text-muted)" }}>Unclaimed timetable code</span>
          ),
      },
      {
        accessorKey: "department",
        header: "Department",
        cell: ({ row }) => row.original.department || "—",
      },
      {
        accessorKey: "email",
        header: "Email",
        cell: ({ row }) => (
          <span className="mono" style={{ fontSize: 12 }}>
            {row.original.email || "—"}
          </span>
        ),
      },
      {
        accessorKey: "isVerified",
        header: "Verification",
        cell: ({ row }) => (
          <StatusBadge tone={row.original.isVerified ? "success" : "warning"}>
            {row.original.isVerified ? "Verified" : "Unverified"}
          </StatusBadge>
        ),
      },
      {
        accessorKey: "consentStatus",
        header: "Finder Consent",
        cell: ({ row }) => <StatusBadge status={row.original.consentStatus} />,
      },
      {
        accessorKey: "visibility",
        header: "Visibility",
        cell: ({ row }) => (
          <span className="mono" style={{ fontSize: 12 }}>
            {row.original.visibility ?? "hidden"}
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
          <h1 className="page-title">Faculty Directory</h1>
          <p className="page-subtitle">
            Timetable faculty initials, verification status, and opt-in consent for the Faculty
            Finder. Non-consented faculty never appear to students.
          </p>
        </div>

        <div className="page-actions">
          <div className="pill-group">
            {(["all", "verified", "unverified", "consented"] as const).map((f) => (
              <button
                key={f}
                type="button"
                className={`pill${filter === f ? " active" : ""}`}
                onClick={() => setFilter(f)}
              >
                {f.charAt(0).toUpperCase() + f.slice(1)}
              </button>
            ))}
          </div>

          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setShowImport((v) => !v)}
          >
            <Upload size={15} /> {showImport ? "Hide CSV Import" : "Import Faculty CSV"}
          </button>
        </div>
      </div>

      {showImport && (
        <CsvImportPanel
          allowedKinds={["faculty"]}
          defaultKind="faculty"
          title="Import Official Faculty Directory CSV"
          subtitle="Expected columns: faculty_code, full_name, email, department. Dry-run diff runs before applying."
        />
      )}

      <div className="card">
        {facultyQuery.isLoading ? (
          <div className="field-hint">Loading faculty directory…</div>
        ) : (
          <DataTable
            data={rows}
            columns={columns}
            searchPlaceholder="Search initials, name, department, email..."
            emptyTitle="No faculty records"
            emptyDescription="Import a timetable or faculty directory CSV to populate codes."
            csvFilename="faculty-directory.csv"
          />
        )}
      </div>
    </div>
  );
}
