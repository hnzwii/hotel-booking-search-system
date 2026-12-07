"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";

import { translateMessage } from "./translate";

export type Language = "en" | "ru" | "kk";

const localeByLanguage: Record<Language, string> = {
  en: "en-GB",
  ru: "ru-KZ",
  kk: "kk-KZ",
};

type I18nContextValue = {
  language: Language;
  locale: string;
  setLanguage: (language: Language) => void;
  t: <T>(message: T, values?: Record<string, string | number>) => T extends string ? string : T;
};

const I18nContext = createContext<I18nContextValue | null>(null);
const storageKey = "hotel-booking-language";

function isLanguage(value: string | null): value is Language {
  return value === "en" || value === "ru" || value === "kk";
}

export function I18nProvider({ children }: { children: ReactNode }) {
  const [language, setLanguage] = useState<Language>("en");
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    const saved = window.localStorage.getItem(storageKey) ?? window.localStorage.getItem("hotel-language");
    if (isLanguage(saved)) setLanguage(saved);
    setHydrated(true);
  }, []);

  useEffect(() => {
    document.documentElement.lang = language;
    document.title = translateMessage(language, "Hotel Booking System");
    if (hydrated) window.localStorage.setItem(storageKey, language);
  }, [hydrated, language]);

  const t = useCallback(
    <T,>(message: T, values?: Record<string, string | number>) =>
      (typeof message === "string" ? translateMessage(language, message, values) : message) as T extends string ? string : T,
    [language],
  );

  return (
    <I18nContext.Provider
      value={{ language, locale: localeByLanguage[language], setLanguage, t }}
    >
      {children}
    </I18nContext.Provider>
  );
}

export function useI18n() {
  const context = useContext(I18nContext);
  if (!context) throw new Error("useI18n must be used within I18nProvider");
  return context;
}

export function LanguageSwitcher() {
  const { language, setLanguage, t } = useI18n();
  const options: { id: Language; label: string }[] = [
    { id: "en", label: "EN" },
    { id: "ru", label: "РУС" },
    { id: "kk", label: "ҚАЗ" },
  ];

  return (
    <div
      className="language-switcher"
      role="group"
      aria-label={t("Choose language")}
    >
      {options.map((option) => (
        <button
          key={option.id}
          lang={option.id}
          type="button"
          className={language === option.id ? "active" : ""}
          aria-pressed={language === option.id}
          onClick={() => setLanguage(option.id)}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
