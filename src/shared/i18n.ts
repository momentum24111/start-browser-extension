import { getBrowserApi } from "./browser.js";
import enMessages from "../../_locales/en/messages.json";

type MessageCatalog = Record<
  string,
  {
    message: string;
    placeholders?: Record<string, { content: string; example?: string }>;
  }
>;

const englishFallback = enMessages as MessageCatalog;

/** Resolve placeholders for English fallback when browser i18n is unavailable. */
export function formatEnglishFallback(
  key: string,
  substitutions?: string | string[],
): string {
  const entry = englishFallback[key];
  if (!entry) {
    return key;
  }

  const values =
    substitutions === undefined
      ? []
      : Array.isArray(substitutions)
        ? substitutions
        : [substitutions];

  let result = entry.message;
  if (entry.placeholders) {
    const names = Object.keys(entry.placeholders);
    for (let i = 0; i < names.length; i++) {
      const name = names[i];
      const token = new RegExp(`\\$${name}\\$`, "gi");
      result = result.replace(token, values[i] ?? "");
    }
  }

  result = result.replace(/\$(\d+)\$/g, (_, index: string) => values[Number(index) - 1] ?? "");
  return result;
}

/** Thin wrapper around chrome.i18n / browser.i18n with English fallback. */
export function t(key: string, substitutions?: string | string[]): string {
  try {
    const api = getBrowserApi();
    const message = api.i18n.getMessage(key, substitutions);
    if (message) {
      return message;
    }
  } catch {
    // Fall through when browser API is unavailable (tests / Node).
  }
  return formatEnglishFallback(key, substitutions);
}

export function getUiLocale(): string {
  try {
    return getBrowserApi().i18n.getUILanguage() || "en";
  } catch {
    return "en";
  }
}

export function applyDocumentLocale(titleKey = "popupTitle"): void {
  const locale = getUiLocale();
  document.documentElement.lang = locale;
  document.title = t(titleKey);
}

export function formatNumber(value: number, locale = getUiLocale()): string {
  return value.toLocaleString(locale);
}

export function formatRelativeSyncTime(
  timestamp: string,
  locale = getUiLocale(),
): string {
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) {
    return timestamp;
  }

  const now = new Date();
  const sameDay =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate();

  const time = new Intl.DateTimeFormat(locale, {
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);

  if (sameDay) {
    return t("todayAt", time);
  }

  const day = new Intl.DateTimeFormat(locale, {
    year: "numeric",
    month: "short",
    day: "numeric",
  }).format(date);

  return t("dateAt", [day, time]);
}

export function formatDuration(durationMs: number, locale = getUiLocale()): string {
  const seconds = durationMs / 1000;
  const formatted = seconds.toLocaleString(locale, {
    minimumFractionDigits: seconds < 10 ? 1 : 0,
    maximumFractionDigits: 1,
  });
  return t("durationSeconds", formatted);
}

/** Exported for tests. */
export function listEnglishMessageKeys(): string[] {
  return Object.keys(englishFallback);
}
