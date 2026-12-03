"use client";

import { useSyncExternalStore } from "react";
import { kk, ru } from "./translations";

/**
 * Interface languages. English is the source text: every key is the
 * English sentence itself, so a string without a translation still shows
 * in English instead of breaking the page.
 */
export const languages = [
  { code: "en", label: "EN", name: "English", locale: "en-GB" },
  { code: "ru", label: "RU", name: "Русский", locale: "ru-KZ" },
  { code: "kk", label: "KZ", name: "Қазақша", locale: "kk-KZ" },
] as const;

export type Language = (typeof languages)[number]["code"];

const dictionaries: Record<Language, Record<string, string>> = {
  en: {},
  ru,
  kk,
};

const storageKey = "bis-language";
let current: Language = "en";
const listeners = new Set<() => void>();

function isLanguage(value: unknown): value is Language {
  return languages.some((language) => language.code === value);
}

/** Translate an English UI string. `{name}` placeholders are filled from vars. */
export function t(
  text: string,
  vars?: Record<string, string | number | null | undefined>,
) {
  const translated = dictionaries[current][text] ?? text;
  if (!vars) return translated;
  return translated.replace(/\{(\w+)\}/g, (match, name: string) =>
    vars[name] === undefined || vars[name] === null
      ? match
      : String(vars[name]),
  );
}

/**
 * Translate a count phrase. English picks `one` or `other`; a translation of
 * `other` may hold several forms split by "|" in Intl.PluralRules order
 * (Russian: one|few|many). `{count}` is filled in.
 */
export function tc(
  count: number,
  one: string,
  other: string,
  vars?: Record<string, string | number | null | undefined>,
) {
  const all = { count, ...vars };
  const translated = dictionaries[current][other];
  if (!translated) return t(count === 1 ? one : other, all);
  const forms = translated.split("|");
  const rule = new Intl.PluralRules(getLocale()).select(count);
  const index =
    forms.length === 3
      ? { one: 0, few: 1, many: 2, other: 2, two: 1, zero: 2 }[rule]
      : forms.length === 2
        ? rule === "one"
          ? 0
          : 1
        : 0;
  return forms[index].replace(/\{(\w+)\}/g, (match, name: string) =>
    all[name as keyof typeof all] === undefined ||
    all[name as keyof typeof all] === null
      ? match
      : String(all[name as keyof typeof all]),
  );
}

export function getLanguage() {
  return current;
}

/** Intl locale for text dates in the current language. */
export function getLocale() {
  return languages.find((language) => language.code === current)!.locale;
}

/**
 * Locale for money and numeric dates. Kazakh uses ru-KZ: it formats numbers
 * the same way (25 000,00 ₸) and is available in every browser.
 */
export function getNumberLocale() {
  return current === "kk" ? "ru-KZ" : getLocale();
}

const kazakhMonths = [
  "қаң.",
  "ақп.",
  "нау.",
  "сәу.",
  "мам.",
  "мау.",
  "шіл.",
  "там.",
  "қыр.",
  "қаз.",
  "қар.",
  "жел.",
];

/**
 * Format a date in the current language. Some browsers ship without Kazakh
 * calendar data and print "M12 10"; then the Kazakh month names above are used.
 */
export function formatDate(date: Date, options: Intl.DateTimeFormatOptions) {
  const text = new Intl.DateTimeFormat(getLocale(), options).format(date);
  if (current !== "kk" || !/M\d/.test(text)) return text;
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-GB", {
      timeZone: options.timeZone,
      year: "numeric",
      month: "numeric",
      day: "numeric",
    })
      .formatToParts(date)
      .map((part) => [part.type, part.value]),
  );
  const day = `${Number(parts.day)} ${kazakhMonths[Number(parts.month) - 1]}`;
  return options.year || options.dateStyle ? `${parts.year} ж. ${day}` : day;
}

export function setLanguage(language: Language) {
  if (!isLanguage(language) || language === current) return;
  current = language;
  try {
    localStorage.setItem(storageKey, language);
  } catch {}
  if (typeof document !== "undefined") document.documentElement.lang = language;
  listeners.forEach((listener) => listener());
}

/**
 * Pick the saved language, or the browser language if it is Russian or
 * Kazakh. Runs after hydration so the server and the first client render
 * both use English.
 */
export function restoreLanguage() {
  let saved: string | null = null;
  try {
    saved = localStorage.getItem(storageKey);
  } catch {}
  const browser =
    typeof navigator === "undefined"
      ? ""
      : navigator.language.slice(0, 2).toLowerCase();
  const next = isLanguage(saved) ? saved : isLanguage(browser) ? browser : "en";
  if (next !== current) setLanguage(next);
  else if (typeof document !== "undefined")
    document.documentElement.lang = next;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Re-render the calling component (and its children) when the language changes. */
export function useLanguage() {
  return useSyncExternalStore(subscribe, getLanguage, () => "en" as Language);
}
