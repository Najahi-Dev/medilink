import { Fragment } from "react";
import Link from "next/link";
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "cn";
import { buttonVariants } from "@/components/ui/button";
import { formatCount } from "@/lib/format";
import type { SortState } from "@/lib/url-state";

// Admin data table (SA-0). No hooks, so it renders in Server Components: sorting and paging are
// links that change the URL, and the page re-fetches from the backend.
//  • md and up: a real <table> with sortable headers (aria-sort) and a row-actions column.
//  • phones:    each row becomes a card (UI rules §3.2) — never page-level horizontal scroll.

export type Column<T> = {
  key: string;
  header: string;
  cell: (row: T) => React.ReactNode;
  /** Backend field to sort by; makes the header a sort link. */
  sortKey?: string;
  align?: "left" | "right";
  /** Card title on phones (one column should set this). */
  primary?: boolean;
  /** Leave out of the phone card (e.g. duplicated in the title). */
  hideOnMobile?: boolean;
  className?: string;
};

export function DataTable<T>({
  caption,
  columns,
  rows,
  rowKey,
  sort,
  sortHref,
  actions,
  empty,
}: {
  /** Accessible table name (visually hidden). */
  caption: string;
  columns: Column<T>[];
  rows: T[];
  rowKey: (row: T) => string;
  sort?: SortState;
  /** Link for sorting by `sortKey` in `order`. */
  sortHref?: (sortKey: string, order: "asc" | "desc") => string;
  actions?: (row: T) => React.ReactNode;
  empty: React.ReactNode;
}) {
  if (!rows.length) return <>{empty}</>;
  const primary = columns.find((column) => column.primary) ?? columns[0];
  const rest = columns.filter((column) => column !== primary && !column.hideOnMobile);

  return (
    <>
      {/* Phones: cards */}
      <ul className="space-y-3 md:hidden" aria-label={caption}>
        {rows.map((row) => (
          <li key={rowKey(row)} className="rounded-xl border bg-card p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0 text-base font-semibold break-words">{primary.cell(row)}</div>
              {actions && <div className="-mt-1 -mr-1 shrink-0">{actions(row)}</div>}
            </div>
            {rest.length > 0 && (
              <dl className="mt-3 grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-2 text-sm">
                {rest.map((column) => (
                  <Fragment key={column.key}>
                    <dt className="text-muted-foreground">{column.header}</dt>
                    <dd className="min-w-0 text-right break-words">{column.cell(row)}</dd>
                  </Fragment>
                ))}
              </dl>
            )}
          </li>
        ))}
      </ul>

      {/* md+: table */}
      <div className="hidden overflow-x-auto rounded-xl border bg-card md:block">
        <table className="w-full text-left text-sm">
          <caption className="sr-only">{caption}</caption>
          <thead className="bg-surface-subtle text-muted-foreground">
            <tr>
              {columns.map((column) => {
                const active = sort && column.sortKey === sort.by;
                const ariaSort = active ? (sort.order === "asc" ? "ascending" : "descending") : column.sortKey ? "none" : undefined;
                const nextOrder = active && sort.order === "asc" ? "desc" : "asc";
                const Icon = !active ? ArrowUpDown : sort.order === "asc" ? ArrowUp : ArrowDown;
                return (
                  <th
                    key={column.key}
                    scope="col"
                    aria-sort={ariaSort}
                    className={cn("px-4 py-3 font-medium whitespace-nowrap", column.align === "right" && "text-right", column.className)}
                  >
                    {column.sortKey && sortHref ? (
                      <Link
                        href={sortHref(column.sortKey, nextOrder)}
                        scroll={false}
                        className="-mx-2 inline-flex min-h-10 items-center gap-1.5 rounded-md px-2 hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
                      >
                        {column.header}
                        <Icon className={cn("size-3.5", !active && "opacity-50")} aria-hidden />
                      </Link>
                    ) : (
                      column.header
                    )}
                  </th>
                );
              })}
              {actions && (
                <th scope="col" className="px-4 py-3 text-right font-medium">
                  <span className="sr-only">Actions</span>
                </th>
              )}
            </tr>
          </thead>
          <tbody className="divide-y">
            {rows.map((row) => (
              <tr key={rowKey(row)} className="hover:bg-surface-subtle/60">
                {columns.map((column, index) => {
                  const Cell = index === 0 ? "th" : "td";
                  return (
                    <Cell
                      key={column.key}
                      {...(index === 0 ? { scope: "row" } : {})}
                      className={cn("px-4 py-3 align-middle", index === 0 && "font-medium", column.align === "right" && "text-right", column.className)}
                    >
                      {column.cell(row)}
                    </Cell>
                  );
                })}
                {actions && <td className="px-2 py-1.5 text-right">{actions(row)}</td>}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

/** "Showing 21–40 of 132" + previous / next page links. */
export function Pagination({
  page,
  pages,
  total,
  limit,
  pageHref,
}: {
  page: number;
  pages: number;
  total: number;
  limit: number;
  pageHref: (page: number) => string;
}) {
  if (total === 0) return null;
  const from = (page - 1) * limit + 1;
  const to = Math.min(total, page * limit);
  const linkClass = buttonVariants({ variant: "outline" });
  const disabledClass = cn(linkClass, "pointer-events-none opacity-50");
  return (
    <nav aria-label="Pagination" className="flex flex-wrap items-center justify-between gap-3">
      <p className="tabular text-sm text-muted-foreground" aria-live="polite">
        Showing {formatCount(from)}–{formatCount(to)} of {formatCount(total)}
      </p>
      <div className="flex items-center gap-2">
        {page > 1 ? (
          <Link href={pageHref(page - 1)} scroll={false} className={linkClass}>
            <ChevronLeft aria-hidden />
            Previous
          </Link>
        ) : (
          <span aria-disabled className={disabledClass}>
            <ChevronLeft aria-hidden />
            Previous
          </span>
        )}
        <span className="tabular px-1 text-sm text-muted-foreground">
          Page {page} of {Math.max(pages, 1)}
        </span>
        {page < pages ? (
          <Link href={pageHref(page + 1)} scroll={false} className={linkClass}>
            Next
            <ChevronRight aria-hidden />
          </Link>
        ) : (
          <span aria-disabled className={disabledClass}>
            Next
            <ChevronRight aria-hidden />
          </span>
        )}
      </div>
    </nav>
  );
}
