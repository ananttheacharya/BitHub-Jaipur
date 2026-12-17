import { Fragment, useMemo, useState, type ReactNode } from "react";
import {
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnDef,
  type SortingState,
} from "@tanstack/react-table";
import { ArrowDown, ArrowUp, ArrowUpDown, Download, Search } from "lucide-react";
import { exportRowsToCsv } from "../api";

export interface DataTableProps<T extends object> {
  data: T[];
  columns: ColumnDef<T, unknown>[];
  searchPlaceholder?: string;
  emptyTitle?: string;
  emptyDescription?: string;
  pageSize?: number;
  csvFilename?: string;
  onCsvExport?: (rows: T[]) => void;
  toolbarExtra?: ReactNode;
  renderExpandedRow?: (row: T) => ReactNode;
  getRowId?: (row: T, index: number) => string;
  expandedRowId?: string | null;
}

export function DataTable<T extends object>({
  data,
  columns,
  searchPlaceholder = "Filter rows...",
  emptyTitle = "No records found",
  emptyDescription = "Adjust your filters or check back later.",
  pageSize = 15,
  csvFilename,
  onCsvExport,
  toolbarExtra,
  renderExpandedRow,
  getRowId,
  expandedRowId,
}: DataTableProps<T>) {
  const [sorting, setSorting] = useState<SortingState>([]);
  const [globalFilter, setGlobalFilter] = useState("");

  const table = useReactTable({
    data,
    columns,
    state: { sorting, globalFilter },
    onSortingChange: setSorting,
    onGlobalFilterChange: setGlobalFilter,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    initialState: { pagination: { pageSize } },
  });

  const filteredRows = useMemo(
    () => table.getFilteredRowModel().rows.map((r) => r.original),
    [table, data, globalFilter],
  );

  const handleExport = () => {
    if (onCsvExport) {
      onCsvExport(filteredRows);
      return;
    }
    if (csvFilename) {
      exportRowsToCsv(csvFilename, filteredRows as Record<string, unknown>[]);
    }
  };

  return (
    <div>
      <div className="table-toolbar">
        <div className="row-gap" style={{ flex: 1, minWidth: 220 }}>
          <div style={{ position: "relative", flex: "1 1 240px", maxWidth: 340 }}>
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
              style={{ paddingLeft: 32 }}
              placeholder={searchPlaceholder}
              value={globalFilter}
              onChange={(e) => setGlobalFilter(e.target.value)}
            />
          </div>
          {toolbarExtra}
        </div>

        <div className="row-gap">
          <span style={{ fontSize: 12, color: "var(--text-muted)" }}>
            Total: <strong style={{ color: "var(--text-strong)" }}>{filteredRows.length}</strong>
            {filteredRows.length !== data.length ? ` of ${data.length}` : ""}
          </span>
          {(csvFilename || onCsvExport) && filteredRows.length > 0 && (
            <button type="button" className="btn btn-sm" onClick={handleExport}>
              <Download size={14} /> Export CSV
            </button>
          )}
        </div>
      </div>

      <div className="table-wrap">
        {table.getRowModel().rows.length === 0 ? (
          <div className="empty-state">
            <div className="empty-state-title">{emptyTitle}</div>
            <div style={{ fontSize: 13 }}>{emptyDescription}</div>
          </div>
        ) : (
          <table className="data-table">
            <thead>
              {table.getHeaderGroups().map((hg) => (
                <tr key={hg.id}>
                  {hg.headers.map((header) => {
                    const canSort = header.column.getCanSort();
                    const sortDir = header.column.getIsSorted();
                    return (
                      <th
                        key={header.id}
                        className={canSort ? "sortable" : undefined}
                        onClick={canSort ? header.column.getToggleSortingHandler() : undefined}
                      >
                        <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                          {flexRender(header.column.columnDef.header, header.getContext())}
                          {canSort &&
                            (sortDir === "asc" ? (
                              <ArrowUp size={12} />
                            ) : sortDir === "desc" ? (
                              <ArrowDown size={12} />
                            ) : (
                              <ArrowUpDown size={12} style={{ opacity: 0.4 }} />
                            ))}
                        </span>
                      </th>
                    );
                  })}
                </tr>
              ))}
            </thead>
            <tbody>
              {table.getRowModel().rows.map((row, idx) => {
                const rowKey = getRowId ? getRowId(row.original, idx) : row.id;
                const isExpanded =
                  renderExpandedRow !== undefined &&
                  expandedRowId !== undefined &&
                  expandedRowId === rowKey;
                return (
                  <Fragment key={rowKey}>
                    <tr>
                      {row.getVisibleCells().map((cell) => (
                        <td key={cell.id}>
                          {flexRender(cell.column.columnDef.cell, cell.getContext())}
                        </td>
                      ))}
                    </tr>
                    {isExpanded && (
                      <tr>
                        <td colSpan={columns.length} style={{ background: "var(--bg-subtle)" }}>
                          {renderExpandedRow(row.original)}
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {table.getPageCount() > 1 && (
        <div className="table-pagination">
          <span>
            Page {table.getState().pagination.pageIndex + 1} of {table.getPageCount()}
          </span>
          <div className="row-gap">
            <button
              type="button"
              className="btn btn-sm"
              disabled={!table.getCanPreviousPage()}
              onClick={() => table.previousPage()}
            >
              Previous
            </button>
            <button
              type="button"
              className="btn btn-sm"
              disabled={!table.getCanNextPage()}
              onClick={() => table.nextPage()}
            >
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
