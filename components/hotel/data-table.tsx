"use client";
import { useI18n } from "@/components/hotel/i18n";


import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

type CellValue = string | number | null | undefined;
export type TableTarget = { id: string; query: string };
type Sort = { column: string; direction: "ascending" | "descending" };
type TableProps<T> = {
  label: string;
  rows: T[];
  searchLabel?: string;
  searchValues: (row: T) => CellValue[];
  filters?: Record<string, (row: T) => string>;
  filterOptions?: Record<string, readonly string[]>;
  filterLabels?: Record<string, (value: string) => string>;
  header: ReactNode;
  children: (row: T, highlighted: boolean) => ReactNode;
  sortValues?: Record<string, (row: T) => CellValue>;
  defaultCompare?: (a: T, b: T) => number;
  defaultOrderLabel?: string;
  rowId?: (row: T) => string;
  focus?: TableTarget;
  highlightId?: string;
  emptyMessage?: string;
  className?: string;
};

const TableSort = createContext<{
  active: Sort | null;
  toggle: (column: string) => void;
} | null>(null);

export function SortableHeader({
  column,
  children,
}: {
  column: string;
  children?: ReactNode;
}) {
  const { t } = useI18n();
  const sort = useContext(TableSort);
  const direction =
    sort?.active?.column === column ? sort.active.direction : undefined;
  return (
    <th scope="col" aria-sort={direction}>
      <button
        type="button"
        className="table-sort"
        onClick={() => sort?.toggle(column)}
      >
        {t(children ?? column)}
        <span aria-hidden="true">
          {t(direction === "ascending"
            ? "↑"
            : direction === "descending"
              ? "↓"
              : "↕")}
        </span>
      </button>
    </th>
  );
}

export function DataTable<T>({
  label,
  rows,
  searchLabel = "Search",
  searchValues,
  filters = {},
  filterOptions,
  filterLabels,
  sortValues,
  defaultCompare,
  defaultOrderLabel,
  rowId,
  focus,
  highlightId,
  header,
  children,
  emptyMessage = "No records yet.",
  className = "",
}: TableProps<T>) {
  const { t, locale } = useI18n();
  const collator = useMemo(() => new Intl.Collator(locale, { numeric: true }), [locale]);
  const [query, setQuery] = useState(focus?.query ?? "");
  const [exactId, setExactId] = useState(focus?.id);
  const [selected, setSelected] = useState<Record<string, string>>({});
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [sort, setSort] = useState<Sort | null>(null);
  const section = useRef<HTMLElement>(null);
  const fields = Object.entries(filters);
  const term = query.trim().toLowerCase();
  const matches = rows.filter((row) => {
    if (exactId !== undefined && rowId?.(row) !== exactId) return false;
    if (
      !fields.every(
        ([name, value]) => !selected[name] || selected[name] === value(row),
      )
    )
      return false;
    return (
      exactId !== undefined ||
      !term ||
      [...searchValues(row), ...fields.map(([, value]) => value(row))].some(
        (value) =>
          (String(value ?? "") + " " + String(t(value) ?? ""))
            .toLowerCase()
            .includes(term),
      )
    );
  });
  const sortValue = sort && sortValues?.[sort.column];
  if (sort && sortValue) {
    const direction = sort.direction === "ascending" ? 1 : -1;
    matches.sort((a, b) => {
      const left = sortValue(a),
        right = sortValue(b);
      if (left == null)
        return right == null ? (defaultCompare?.(a, b) ?? 0) : 1;
      if (right == null) return -1;
      const order =
        typeof left === "number" && typeof right === "number"
          ? left - right
          : collator.compare(String(t(left)), String(t(right)));
      return direction * order || defaultCompare?.(a, b) || 0;
    });
  } else if (defaultCompare) {
    matches.sort(defaultCompare);
  }
  const pageCount = Math.max(1, Math.ceil(matches.length / pageSize));
  const currentPage = Math.min(page, pageCount);
  const start = (currentPage - 1) * pageSize;
  const visibleRows = matches.slice(start, start + pageSize);
  const hasFilters = Boolean(query || Object.values(selected).some(Boolean));
  const highlighted = exactId ?? highlightId;
  const visibleHighlight =
    highlighted !== undefined &&
    visibleRows.some((row) => rowId?.(row) === highlighted);
  useEffect(() => {
    if (visibleHighlight)
      section.current
        ?.querySelector("tr[data-highlighted]")
        ?.scrollIntoView({ block: "nearest" });
  }, [highlighted, visibleHighlight]);

  function toggleSort(column: string) {
    setSort((current) => ({
      column,
      direction:
        current?.column === column && current.direction === "ascending"
          ? "descending"
          : "ascending",
    }));
    setPage(1);
  }

  function clearFilters() {
    setQuery("");
    setExactId(undefined);
    setSelected({});
    setPage(1);
  }

  return (
    <section ref={section} aria-label={t(label)} className="data-table">
      <div className="table-controls">
        <label>
          {t(searchLabel)}
          <input
            type="search"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setExactId(undefined);
              setPage(1);
            }}
          />
        </label>
        {fields.map(([name, value]) => {
          const options = new Set(rows.map(value));
          if (selected[name]) options.add(selected[name]);
          return (
            <label key={name}>
              {t(name)}
              <select
                value={selected[name] || ""}
                onChange={(event) => {
                  setSelected({ ...selected, [name]: event.target.value });
                  setPage(1);
                }}
              >
                <option value="">{t("All")}</option>
                {(
                  filterOptions?.[name] ??
                  [...options].filter(Boolean).sort((a, b) => collator.compare(t(a), t(b)))
                ).map((option) => (
                  <option key={option} value={option}>
                    {t(filterLabels?.[name]?.(option) ?? option)}
                  </option>
                ))}
              </select>
            </label>
          );
        })}
        {hasFilters && (
          <button type="button" className="text-button" onClick={clearFilters}>{t("Clear filters")}</button>
        )}
      </div>
      {defaultOrderLabel && (
        <p className="muted table-order" aria-live="polite">
          {t(sort ? `${sort.column} · ${sort.direction}` : defaultOrderLabel)}
        </p>
      )}
      <div className={`table-wrap ${className}`}>
        <table aria-label={t(label)}>
          <thead>
            <TableSort.Provider value={{ active: sort, toggle: toggleSort }}>
              {header}
            </TableSort.Provider>
          </thead>
          <tbody>
            {visibleRows.map((row) =>
              children(
                row,
                highlighted !== undefined && rowId?.(row) === highlighted,
              ),
            )}
          </tbody>
        </table>
        {!matches.length && (
          <p className="table-empty" role="status">
            {t(rows.length ? "No matching records." : emptyMessage)}
          </p>
        )}
      </div>
      <div className="table-pagination">
        <label>{t("Rows per page")}<select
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
        <span aria-live="polite">{t("Page ")}{currentPage}{t(" of ")}{pageCount} · {matches.length}{" "}
          {t(matches.length === 1 ? "record" : "records")}
        </span>
        <button
          type="button"
          className="button small secondary"
          disabled={currentPage === 1}
          onClick={() => setPage(currentPage - 1)}
        >{t("Previous")}</button>
        <button
          type="button"
          className="button small secondary"
          disabled={currentPage === pageCount}
          onClick={() => setPage(currentPage + 1)}
        >{t("Next")}</button>
      </div>
    </section>
  );
}
