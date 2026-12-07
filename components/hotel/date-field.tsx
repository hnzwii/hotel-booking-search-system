
import { useLanguage } from "@/components/hotel/language";
import { useEffect, useId, useRef, useState } from "react";
import { CalendarDays } from "lucide-react";
import { dateLabel } from "./types";

const dateFormat = "DD/MM/YYYY";

function formatDateDraft(raw: string) {
  const digits = raw.replace(/\D/g, "").slice(0, 8);
  return [digits.slice(0, 2), digits.slice(2, 4), digits.slice(4)]
    .filter(Boolean).join("/");
}

function parseDateDraft(draft: string) {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(draft);
  if (!match) return null;
  const [, day, month, year] = match;
  const iso = `${year}-${month}-${day}`;
  const date = new Date(`${iso}T00:00:00Z`);
  return year !== "0000" && !Number.isNaN(date.valueOf()) &&
    date.toISOString().slice(0, 10) === iso ? iso : null;
}

function dateError(text: string, min?: string, max?: string) {
  if (!text) return "";
  const iso = parseDateDraft(text);
  if (!iso) return `Enter a valid date as ${dateFormat}.`;
  if (min && iso < min) return `Choose ${dateLabel(min)} or later.`;
  if (max && iso > max) return `Choose ${dateLabel(max)} or earlier.`;
  return "";
}

export function DateField({
  label, value, onChange, min, max, required,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  min?: string;
  max?: string;
  required?: boolean;
}) {
  const { t } = useLanguage();
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const picker = useRef<HTMLInputElement>(null);
  const [draft, setDraft] = useState<{ base: string; text: string } | null>(null);
  const [showError, setShowError] = useState(false);
  const text = draft?.base === value ? draft.text : value ? dateLabel(value) : "";
  const error = t(dateError(text, min, max));
  useEffect(() => { input.current?.setCustomValidity(error); }, [error]);

  function update(raw: string) {
    const next = formatDateDraft(raw);
    const problem = dateError(next, min, max);
    input.current?.setCustomValidity(t(problem));
    const iso = parseDateDraft(next);
    if (!next || (iso && !problem)) {
      setDraft(null);
      onChange(iso ?? "");
    } else {
      setDraft({ base: value, text: next });
    }
  }

  return (
    <div className="date-field">
      <label htmlFor={id}>{t(label)}</label>
      <div className="date-field-control">
        <input
          id={id}
          ref={input}
          type="text"
          inputMode="numeric"
          autoComplete="off"
          placeholder={t(dateFormat)}
          value={text}
          required={required}
          aria-invalid={showError && error ? true : undefined}
          aria-describedby={showError && error ? `${id}-error` : undefined}
          onChange={(event) => update(event.target.value)}
          onFocus={() => setShowError(false)}
          onBlur={() => setShowError(true)}
        />
        <button
          type="button"
          className="date-picker-button"
          aria-label={t(`Open calendar for ${label}`)}
          onClick={() => {
            if (picker.current?.showPicker) picker.current.showPicker();
            else input.current?.focus();
          }}
        >
          <CalendarDays aria-hidden="true" size={17} />
        </button>
        <input
          className="native-date-picker"
          ref={picker}
          type="date"
          tabIndex={-1}
          aria-hidden="true"
          value={dateError(value ? dateLabel(value) : "", min, max) ? "" : value}
          min={min}
          max={max}
          onChange={(event) => update(dateLabel(event.target.value))}
        />
      </div>
      {showError && error && <small id={`${id}-error`} className="date-field-error">{t(error)}</small>}
    </div>
  );
}
