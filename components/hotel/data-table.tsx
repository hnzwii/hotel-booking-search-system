"use client";

import { useState, type ReactNode } from "react";

type CellValue = string | number | null | undefined;
type TableProps<T> = {
  label: string;
  rows: T[];
  searchLabel?: string;
  searchValues: (row: T) => CellValue[];
  filters?: Record<string, (row: T) => string>;
  header: ReactNode;
  children: (row: T) => ReactNode;
  emptyMessage?: string;
  className?: string;
};

const collator = new Intl.Collator("en", { numeric: true });

export function DataTable<T>({
  label,
  rows,
  searchLabel = "Search",
  searchValues,
  filters = {},
  header,
  children,
  emptyMessage = "No records yet.",
  className = "",
}: TableProps<T>) {
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<Record<string, string>>({});
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const fields = Object.entries(filters);
  const term = query.trim().toLowerCase();
  const matches = rows.filter((row) => {
    if (
      !fields.every(
        ([name, value]) => !selected[name] || selected[name] === value(row),
      )
    )
      return false;
    return (
      !term ||
      [...searchValues(row), ...fields.map(([, value]) => value(row))].some(
        (value) =>
          String(value ?? "")
            .toLowerCase()
            .includes(term),
      )
    );
  });
  const pageCount = Math.max(1, Math.ceil(matches.length / pageSize));
  const currentPage = Math.min(page, pageCount);
  const start = (currentPage - 1) * pageSize;
  const hasFilters = Boolean(query || Object.values(selected).some(Boolean));
  function clearFilters() {
    setQuery("");
    setSelected({});
    setPage(1);
  }

  return (
    <section aria-label={label} className="data-table">
      <div className="table-controls">
        <label>
          {searchLabel}
          <input
            type="search"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setPage(1);
            }}
          />
        </label>
        {fields.map(([name, value]) => {
          const options = new Set(rows.map(value));
          if (selected[name]) options.add(selected[name]);
          return (
            <label key={name}>
              {name}
              <select
                value={selected[name] || ""}
                onChange={(event) => {
                  setSelected({ ...selected, [name]: event.target.value });
                  setPage(1);
                }}
              >
                <option value="">All</option>
                {[...options]
                  .filter(Boolean)
                  .sort(collator.compare)
                  .map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
              </select>
            </label>
          );
        })}
        {hasFilters && (
          <button type="button" className="text-button" onClick={clearFilters}>
            Clear filters
          </button>
        )}
      </div>
      <div className={`table-wrap ${className}`}>
        <table aria-label={label}>
          <thead>{header}</thead>
          <tbody>{matches.slice(start, start + pageSize).map(children)}</tbody>
        </table>
        {!matches.length && (
          <p className="table-empty" role="status">
            {rows.length ? "No matching records." : emptyMessage}
          </p>
        )}
      </div>
      <div className="table-pagination">
        <label>
          Rows per page
          <select
            value={pageSize}
            onChange={(event) => {
              setPageSize(Number(event.target.value));
              setPage(1);
            }}
          >
            {[5, 10, 25, 50].map((size) => (
              <option key={size} value={size}>
                {size}
              </option>
            ))}
          </select>
        </label>
        <span aria-live="polite">
          Page {currentPage} of {pageCount} · {matches.length}{" "}
          {matches.length === 1 ? "record" : "records"}
        </span>
        <button
          type="button"
          className="button small secondary"
          disabled={currentPage === 1}
          onClick={() => setPage(currentPage - 1)}
        >
          Previous
        </button>
        <button
          type="button"
          className="button small secondary"
          disabled={currentPage === pageCount}
          onClick={() => setPage(currentPage + 1)}
        >
          Next
        </button>
      </div>
    </section>
  );
}
