import type { Language } from "./i18n";
import ru from "./ru.json";
import kk from "./kk.json";

const dictionaries: Record<"ru" | "kk", Record<string, string>> = { ru, kk };
function lookup(language: "ru" | "kk", value: string): string {
  const dictionary = dictionaries[language];
  const key = value.trim();
  if (!key) return value;
  const exact = Object.hasOwn(dictionary, key) ? dictionary[key] : undefined;
  if (typeof exact === "string") return value.replace(key, () => exact);
  const patterns: [RegExp, (part: string, extra: string) => string][] = [
    [/^(\d+) guests?$/, n => n + (n === "1" ? " гость" : ["2","3","4"].includes(n) ? " гостя" : " гостей")],
    [/^Open calendar for (.+)$/, label => "Открыть календарь: " + lookup(language, label)],
    [/^Enter a valid date as (.+)\.$/, () => "Введите дату в формате ДД/ММ/ГГГГ."],
    [/^Choose (.+) or later\.$/, date => "Выберите дату не ранее " + date],
    [/^Choose (.+) or earlier\.$/, date => "Выберите дату не позднее " + date],
    [/^(\d+)% of rooms occupied$/, percent => "Занято номеров: " + percent + "%"],
    [/^No (.+) rooms are available for these dates$/, type => "На эти даты нет свободных номеров категории «" + lookup(language, type) + "»"],
    [/^(.+) for up to (\d+) guests\.$/, (type, n) => lookup(language, type) + ", до " + n + " гостей."],
    [/^(.+) — photo (\d+)$/, (type, n) => lookup(language, type) + " — фото " + n],
    [/^(\d+) m²$/, n => n + " м²"],
    [/^· (Rooms?) (.+)$/, (label, list) => " · " + lookup(language, label) + " " + list],
    [/^· (\d+) guests?$/, n => " · Гостей: " + n],
  ];
  for (const [pattern, format] of patterns) {
    const match = key.match(pattern);
    if (match) return format(match[1], match[2]);
  }
  const spaced = key.match(/^(.+) · (.+)$/);
  if (spaced) return lookup(language, spaced[1]) + " · " + lookup(language, spaced[2]);
  const ref = key.match(/^(.*?)(: | · | )(BK-[\w-]+)$/);
  if (ref) return lookup(language, ref[1]) + ref[2] + ref[3];
  return value;
}

export function translateMessage(language: Language, message: string, values?: Record<string, string | number>): string {
  const translated = language === "en" ? message : lookup(language, message);
  return values ? translated.replace(/\{(\w+)\}/g, (placeholder, key: string) =>
    Object.hasOwn(values, key) ? String(values[key]) : placeholder
  ) : translated;
}
