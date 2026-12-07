"use client";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import messages from "./ru.json";

const dictionary: Record<string, string> = messages;
function russian(value: string): string {
  const key = value.trim();
  if (!key) return value;
  const exact = Object.hasOwn(dictionary, key) ? dictionary[key] : undefined;
  if (typeof exact === "string") return value.replace(key, () => exact);
  const patterns: [RegExp, (part: string, extra: string) => string][] = [
    [/^(\d+) guests?$/, n => n + (n === "1" ? " гость" : ["2","3","4"].includes(n) ? " гостя" : " гостей")],
    [/^Open calendar for (.+)$/, label => "Открыть календарь: " + russian(label)],
    [/^Enter a valid date as (.+)\.$/, () => "Введите дату в формате ДД/ММ/ГГГГ."],
    [/^Choose (.+) or later\.$/, date => "Выберите дату не ранее " + date],
    [/^Choose (.+) or earlier\.$/, date => "Выберите дату не позднее " + date],
    [/^(\d+)% of rooms occupied$/, percent => "Занято номеров: " + percent + "%"],
    [/^No (.+) rooms are available for these dates$/, type => "На эти даты нет свободных номеров категории «" + russian(type) + "»"],
    [/^(.+) for up to (\d+) guests\.$/, (type, n) => russian(type) + ", до " + n + " гостей."],
    [/^(.+) — photo (\d+)$/, (type, n) => russian(type) + " — фото " + n],
    [/^(\d+) m²$/, n => n + " м²"],
    [/^· (Rooms?) (.+)$/, (label, list) => " · " + russian(label) + " " + list],
    [/^· (\d+) guests?$/, n => " · Гостей: " + n],
  ];
  for (const [pattern, format] of patterns) {
    const match = key.match(pattern);
    if (match) return format(match[1], match[2]);
  }
  const spaced = key.match(/^(.+) · (.+)$/);
  if (spaced) return russian(spaced[1]) + " · " + russian(spaced[2]);
  const ref = key.match(/^(.*?)(: | · | )(BK-[\w-]+)$/);
  if (ref) return russian(ref[1]) + ref[2] + ref[3];
  return value;
}
type Language = "en" | "ru";
type Translator = <T>(value: T) => T;
const identity: Translator = value => value;
const translate: Translator = value => typeof value === "string" ? russian(value) as typeof value : value;
const LanguageContext = createContext({language: "en" as Language, change: (_language: Language) => {}, t: identity});
export const useLanguage = () => useContext(LanguageContext);

export function LanguageProvider({children}: {children: ReactNode}) {
  const [language, setLanguage] = useState<Language>("en");
  useEffect(() => { if (localStorage.getItem("hotel-language") === "ru") setLanguage("ru"); }, []);
  useEffect(() => {
    document.documentElement.lang = language;
    document.title = language === "ru" ? "Бронирование отеля" : "Hotel Booking System";
  }, [language]);
  function change(next: Language) { localStorage.setItem("hotel-language", next); setLanguage(next); }
  return <LanguageContext.Provider value={{language, change, t: language === "en" ? identity : translate}}>{children}</LanguageContext.Provider>;
}
export function LanguagePicker() {
  const { language, change } = useLanguage();
  return <select className="language-picker" value={language} aria-label={language === "ru" ? "Язык" : "Language"}
    onChange={event => change(event.target.value as Language)}>
    <option value="en" lang="en">English</option><option value="ru" lang="ru">Русский</option>
  </select>;
}
