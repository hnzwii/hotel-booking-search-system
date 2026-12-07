
import { useLanguage } from "@/components/hotel/language";
import { emptyStayDates, type StayDates } from "@/lib/stays";
import { DateField } from "./date-field";

export function StayDateFilter({
  dates,
  onChange,
}: {
  dates: StayDates;
  onChange: (dates: StayDates) => void;
}) {
  const { t } = useLanguage();
  return (
    <fieldset className="stay-date-filter">
      <legend>{t("Stay dates")}</legend>
      <div className="stay-date-fields">
        <DateField label="From" value={dates.from} max={dates.to || undefined}
          onChange={(from) => onChange({ ...dates, from })} />
        <DateField label="To" value={dates.to} min={dates.from || undefined}
          onChange={(to) => onChange({ ...dates, to })} />
        {(dates.from || dates.to) && (
          <button
            type="button"
            className="text-button"
            onClick={() => onChange(emptyStayDates)}
          >{t("Clear stay dates")}</button>
        )}
      </div>
    </fieldset>
  );
}
