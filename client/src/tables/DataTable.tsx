import React from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "../utils/format";
import { Select } from "../components/ui/primitives";

export interface Column<T> {
  key: string;
  header: string;
  render?: (row: T) => React.ReactNode;
  sortValue?: (row: T) => string | number;
  align?: "left" | "right" | "center";
  className?: string;
  headerClassName?: string;
  width?: string;
}

export function DataTable<T>({
  columns,
  data,
  rowKey,
  onRowClick,
  pageSize = 10,
  empty,
  mobileCard,
  compact,
  footNote,
}: {
  columns: Column<T>[];
  data: T[];
  rowKey: (row: T) => string;
  onRowClick?: (row: T) => void;
  pageSize?: number;
  empty?: React.ReactNode;
  mobileCard?: (row: T) => React.ReactNode;
  compact?: boolean;
  footNote?: React.ReactNode;
}) {
  const [sort, setSort] = React.useState<{ key: string; dir: "asc" | "desc" } | null>(null);
  const [page, setPage] = React.useState(0);
  const [perPage, setPerPage] = React.useState(pageSize);

  React.useEffect(() => setPage(0), [data.length, perPage]);

  const sorted = React.useMemo(() => {
    if (!sort) return data;
    const col = columns.find((c) => c.key === sort.key);
    if (!col?.sortValue) return data;
    const copy = [...data];
    copy.sort((a, b) => {
      const va = col.sortValue!(a);
      const vb = col.sortValue!(b);
      if (typeof va === "number" && typeof vb === "number") return sort.dir === "asc" ? va - vb : vb - va;
      return sort.dir === "asc"
        ? String(va).localeCompare(String(vb))
        : String(vb).localeCompare(String(va));
    });
    return copy;
  }, [data, sort, columns]);

  const pages = Math.max(1, Math.ceil(sorted.length / perPage));
  const current = Math.min(page, pages - 1);
  const slice = sorted.slice(current * perPage, current * perPage + perPage);

  const toggleSort = (col: Column<T>) => {
    if (!col.sortValue) return;
    setSort((prev) =>
      prev && prev.key === col.key ? { key: col.key, dir: prev.dir === "asc" ? "desc" : "asc" } : { key: col.key, dir: "asc" }
    );
  };

  if (!data.length) {
    return <div className="px-4 py-10">{empty ?? <p className="text-center text-[13px] text-ink2">No records match the current filters.</p>}</div>;
  }

  return (
    <div>
      {/* Desktop table */}
      <div className="hidden overflow-x-auto md:block">
        <table className="w-full border-collapse text-left">
          <thead>
            <tr className="border-b border-line bg-surface2">
              {columns.map((c) => (
                <th
                  key={c.key}
                  onClick={() => toggleSort(c)}
                  style={{ width: c.width }}
                  className={cn(
                    "whitespace-nowrap px-3 py-2 text-[11px] font-semibold uppercase tracking-[0.04em] text-ink2 select-none",
                    c.sortValue && "cursor-pointer hover:text-ink",
                    c.align === "right" && "text-right",
                    c.align === "center" && "text-center",
                    c.headerClassName
                  )}
                >
                  <span className="inline-flex items-center gap-1">
                    {c.header}
                    {sort?.key === c.key && (
                      <span className="text-[9px] text-brand">{sort.dir === "asc" ? "▲" : "▼"}</span>
                    )}
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {slice.map((row) => (
              <tr
                key={rowKey(row)}
                onClick={() => onRowClick?.(row)}
                className={cn(
                  "group border-b border-line/70 transition-colors last:border-0",
                  onRowClick && "cursor-pointer hover:bg-[color-mix(in_srgb,var(--blue)_4%,transparent)]"
                )}
              >
                {columns.map((c) => (
                  <td
                    key={c.key}
                    className={cn(
                      "px-3 text-[12.5px] text-ink",
                      compact ? "py-1.5" : "py-2.5",
                      c.align === "right" && "text-right",
                      c.align === "center" && "text-center",
                      c.className
                    )}
                  >
                    {c.render ? c.render(row) : String((row as Record<string, unknown>)[c.key] ?? "—")}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile cards */}
      <div className="space-y-2 p-3 md:hidden">
        {slice.map((row) => (
          <div
            key={rowKey(row)}
            onClick={() => onRowClick?.(row)}
            className={cn(
              "rounded-xl border border-line bg-surface p-3",
              onRowClick && "cursor-pointer active:bg-surface2"
            )}
          >
            {mobileCard ? mobileCard(row) : (
              <div className="space-y-1.5">
                {columns.slice(0, 4).map((c) => (
                  <div key={c.key} className="flex items-start justify-between gap-3">
                    <span className="text-[11px] uppercase tracking-wide text-ink3">{c.header}</span>
                    <span className="text-right text-[12.5px] text-ink">{c.render ? c.render(row) : "—"}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>

      <div className="flex flex-col gap-2 border-t border-line px-3 py-2.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2 text-[11.5px] text-ink2">
          <span className="num">
            {sorted.length === 0 ? 0 : current * perPage + 1}–{Math.min(sorted.length, (current + 1) * perPage)} of {sorted.length}
          </span>
          <span className="hidden text-ink3 sm:inline">·</span>
          <div className="hidden items-center gap-1.5 sm:flex">
            <span className="text-ink3">Rows</span>
            <Select
              value={perPage}
              onChange={(e) => setPerPage(Number(e.target.value))}
              className="h-7 w-[68px] pl-2 pr-6 text-[11.5px]"
            >
              {[8, 10, 15, 25, 50].map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </Select>
          </div>
          {footNote && <span className="hidden text-ink3 lg:inline">· {footNote}</span>}
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={() => setPage(Math.max(0, current - 1))}
            disabled={current === 0}
            className="flex h-7 w-7 items-center justify-center rounded-md border border-line text-ink2 transition-colors hover:bg-surface2 disabled:opacity-40"
            aria-label="Previous page"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
          </button>
          <span className="num px-1 text-[11.5px] text-ink2">
            {current + 1} / {pages}
          </span>
          <button
            onClick={() => setPage(Math.min(pages - 1, current + 1))}
            disabled={current >= pages - 1}
            className="flex h-7 w-7 items-center justify-center rounded-md border border-line text-ink2 transition-colors hover:bg-surface2 disabled:opacity-40"
            aria-label="Next page"
          >
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
