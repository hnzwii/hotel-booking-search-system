"use client";
import { useLanguage } from "@/components/hotel/language";

import { useEffect, useState } from "react";
import { api } from "./types";
import type { TableTarget } from "./data-table";

type Group = "bookings" | "guests" | "inventory";
type Hit = { id: string; label: string; detail: string };
type Results = Record<Group, Hit[]>;
const groups = { guests: "Guests", bookings: "Bookings", inventory: "Physical rooms" } as const;

export function RecordSearch({ onSelect }: {
  onSelect: (group: Group, target: TableTarget) => void;
}) {
  const { t } = useLanguage();
  const [query, setQuery] = useState("");
  const [response, setResponse] = useState<{term: string; results?: Results; error?: string}>();
  const term = query.trim();
  useEffect(() => {
    if (!term) return;
    let active = true;
    const timer = setTimeout(async () => {
      try {
        const results = await api<Results>(`records/search?q=${encodeURIComponent(term)}`);
        if (active) setResponse({ term, results });
      } catch (err) {
        if (active) setResponse({term, error: err instanceof Error ? err.message : "Request failed"});
      }
    }, 180);
    return () => { active = false; clearTimeout(timer); };
  }, [term]);
  const current = response?.term === term ? response : undefined;
  return <section className="panel record-search">
    <label>{t("Search hotel records")}<input type="search" value={query} maxLength={100}
      placeholder={t("Guest name, booking ID or room number")} onChange={e => setQuery(e.target.value)} /></label>
    {term && <div aria-live="polite">
      {!current && <p>{t("Searching…")}</p>}
      {current?.error && <p role="alert">{t(current.error)}</p>}
      {current?.results && (Object.keys(groups) as Group[]).map(group => <section key={group}>
        <h2>{t(groups[group])}</h2>
        {current.results![group].length === 0 && <p className="muted">{t("No matches")}</p>}
        {current.results![group].map(hit => <button className="record-hit" key={hit.id}
          onClick={() => onSelect(group, {id:hit.id, query:hit.label})}>
          <strong>{hit.label}</strong><span>{group === "inventory" ? t(hit.detail) : hit.detail}</span>
        </button>)}
      </section>)}
    </div>}
  </section>;
}
