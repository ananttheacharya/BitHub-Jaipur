import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import type { ColumnDef } from "@tanstack/react-table";
import { ExternalLink, Film } from "lucide-react";
import { adminApi } from "../api";
import type { UnavailableVideo } from "../types/admin";
import { CsvImportPanel } from "../components/CsvImportPanel";
import { DataTable } from "../components/DataTable";
import { StatusBadge } from "../components/StatusBadge";

export function ContentVideosPage() {
  const unavailableQuery = useQuery({
    queryKey: ["admin", "unavailable-videos"],
    queryFn: () => adminApi.getUnavailableVideos(),
  });

  const columns = useMemo<ColumnDef<UnavailableVideo, unknown>[]>(
    () => [
      {
        accessorKey: "subjectCode",
        header: "Subject / Module",
        cell: ({ row }) => (
          <div>
            <span className="mono" style={{ fontWeight: 700 }}>
              {row.original.subjectCode || "—"}
            </span>
            {row.original.moduleNumber != null && (
              <span style={{ color: "var(--text-muted)", fontSize: 12 }}>
                {" "}
                · Mod {row.original.moduleNumber}
              </span>
            )}
            {row.original.topicTitle && (
              <div style={{ fontSize: 12, color: "var(--text-muted)" }}>
                {row.original.topicTitle}
              </div>
            )}
          </div>
        ),
      },
      {
        accessorKey: "youtubeId",
        header: "YouTube Video",
        cell: ({ row }) => (
          <div>
            <a
              href={`https://www.youtube.com/watch?v=${encodeURIComponent(row.original.youtubeId)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="mono"
              style={{ display: "inline-flex", alignItems: "center", gap: 4 }}
            >
              {row.original.youtubeId} <ExternalLink size={12} />
            </a>
            {row.original.title && (
              <div style={{ fontSize: 12, color: "var(--text-muted)" }}>{row.original.title}</div>
            )}
          </div>
        ),
      },
      {
        accessorKey: "channel",
        header: "Channel",
        cell: ({ row }) => row.original.channel || "—",
      },
      {
        accessorKey: "errorReason",
        header: "Status",
        cell: ({ row }) => (
          <StatusBadge tone="danger">
            {row.original.httpStatus ? `HTTP ${row.original.httpStatus}` : row.original.errorReason || "Unavailable"}
          </StatusBadge>
        ),
      },
      {
        accessorKey: "lastCheckedAt",
        header: "Last Checked",
        cell: ({ row }) => (
          <span style={{ fontSize: 12, whiteSpace: "nowrap" }}>
            {row.original.lastCheckedAt
              ? new Date(row.original.lastCheckedAt).toLocaleString()
              : "—"}
          </span>
        ),
      },
    ],
    [],
  );

  const videos = unavailableQuery.data ?? [];

  return (
    <div className="stack-md">
      <div className="page-header">
        <div>
          <h1 className="page-title">Content &amp; Videos</h1>
          <p className="page-subtitle">
            Import curated topic videos and curriculum manifests, and replace unavailable YouTube
            links detected by the weekly oEmbed link checker.
          </p>
        </div>
      </div>

      <CsvImportPanel
        allowedKinds={["videos", "content"]}
        defaultKind="videos"
        title="Content & Videos CSV Import"
        subtitle="Dry-run and apply curated lectures (Option 1 / Option 2 per topic) or curriculum content manifests."
      />

      <div className="card stack-sm">
        <div className="card-header" style={{ marginBottom: 0 }}>
          <div className="row-gap">
            <Film size={18} style={{ color: "var(--danger)" }} />
            <div>
              <h2 className="card-title">Unavailable Videos Queue ({videos.length})</h2>
              <p className="card-subtitle">
                Detected via weekly YouTube oEmbed check; replace via a fresh videos CSV import.
              </p>
            </div>
          </div>
        </div>

        {unavailableQuery.isLoading ? (
          <div className="field-hint">Checking unavailable videos queue…</div>
        ) : (
          <DataTable
            data={videos}
            columns={columns}
            searchPlaceholder="Search subject code, topic, YouTube ID, channel..."
            emptyTitle="All curated videos are healthy"
            emptyDescription="No broken or removed YouTube links were reported by the link checker."
            csvFilename="unavailable-videos.csv"
          />
        )}
      </div>
    </div>
  );
}
