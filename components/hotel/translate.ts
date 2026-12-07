import type { Language } from "./i18n";
import ru from "./ru.json";
import kk from "./kk.json";

const dictionaries: Record<"ru" | "kk", Record<string, string>> = { ru, kk };
type Values = Record<string, string | number>;

function interpolate(message: string, values: Values) {
  return message.replace(/\{(\w+)\}/g, (placeholder, key: string) =>
    Object.hasOwn(values, key) ? String(values[key]) : placeholder,
  );
}

const patterns: [RegExp, string][] = [
  [/^Open calendar for (?<label>.+)$/, "Open calendar for {label}"],
  [/^Enter a valid date as (?<format>.+)\.$/, "Enter a valid date as {format}."],
  [/^Choose (?<date>.+) or later\.$/, "Choose {date} or later."],
  [/^Choose (?<date>.+) or earlier\.$/, "Choose {date} or earlier."],
  [/^(?<percent>\d+)% of rooms occupied$/, "{percent}% of rooms occupied"],
  [/^No (?<roomType>.+) rooms are available for these dates$/, "No {roomType} rooms are available for these dates"],
  [/^(?<roomType>.+) for up to (?<count>\d+) guests\.$/, "{roomType} for up to {count} guests."],
  [/^(?<roomType>.+) — photo (?<number>\d+)$/, "{roomType} — photo {number}"],
  [/^(?<size>\d+) m²$/, "{size} m²"],
  [/^· (?<label>Rooms?) (?<list>.+)$/, "· {label} {list}"],
  [/^· (?<count>\d+) guests?$/, "· {count} guests"],
];

function lookup(language: "ru" | "kk", key: string): string {
  const dictionary = dictionaries[language];
  if (Object.hasOwn(dictionary, key)) return dictionary[key];
  const guestCount = /^(\d+) guests?$/.exec(key);
  if (guestCount) {
    const count = guestCount[1];
    const category = new Intl.PluralRules(language).select(Number(count));
    const unit = language === "kk" ? "қонақ" : category === "one" ? "гость" : category === "few" ? "гостя" : "гостей";
    return `${count} ${unit}`;
  }
  for (const [pattern, template] of patterns) {
    const fields = key.match(pattern)?.groups;
    if (fields) {
      for (const field of ["roomType", "label", "format"]) {
        if (fields[field]) fields[field] = lookup(language, fields[field]);
      }
      return interpolate(dictionary[template], fields);
    }
  }
  const parts = key.split(" · ");
  if (parts.length > 1) return parts.map(part => lookup(language, part)).join(" · ");
  const reference = key.match(/^(.*?)(: | )(BK-[\w-]+)$/);
  if (reference) return lookup(language, reference[1]) + reference[2] + reference[3];
  return key;
}

export function translateMessage(language: Language, message: string, values?: Values): string {
  const translated = language === "en" ? message : message.replace(/\S(?:[\s\S]*\S)?/, key => lookup(language, key));
  return values ? interpolate(translated, values) : translated;
}
