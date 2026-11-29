import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import {
  formatEnglishFallback,
  formatRelativeSyncTime,
  listEnglishMessageKeys,
} from "../src/shared/i18n.ts";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

function loadLocale(locale: string): Record<string, { message: string }> {
  return JSON.parse(
    readFileSync(join(root, "_locales", locale, "messages.json"), "utf8"),
  ) as Record<string, { message: string }>;
}

describe("i18n locale catalogs", () => {
  it("keeps en and de message keys in sync", () => {
    const en = loadLocale("en");
    const de = loadLocale("de");
    assert.deepEqual(Object.keys(en).sort(), Object.keys(de).sort());
  });

  it("provides English fallback for placeholders", () => {
    assert.equal(formatEnglishFallback("statScanned", "142"), "142 checked");
    assert.equal(formatEnglishFallback("todayAt", "13:42"), "Today, 13:42");
    assert.equal(
      formatEnglishFallback("dateAt", ["Sep 4, 2026", "13:42"]),
      "Sep 4, 2026, 13:42",
    );
  });

  it("formats today timestamps via localized message templates", () => {
    const now = new Date();
    const iso = now.toISOString();
    const formatted = formatRelativeSyncTime(iso, "en");
    assert.match(formatted, /^Today,/);
  });

  it("exposes the English catalog for fallback", () => {
    assert.ok(listEnglishMessageKeys().includes("extensionDescription"));
  });
});

describe("manifest localization markers", () => {
  it("uses __MSG__ placeholders in chromium and firefox manifests", () => {
    for (const file of ["chromium.json", "firefox.json"]) {
      const manifest = JSON.parse(
        readFileSync(join(root, "manifests", file), "utf8"),
      ) as Record<string, unknown>;
      assert.equal(manifest.name, "__MSG_extensionName__");
      assert.equal(manifest.description, "__MSG_extensionDescription__");
      assert.equal(manifest.default_locale, "en");
      const action = manifest.action as Record<string, unknown>;
      assert.equal(action.default_title, "__MSG_actionTitle__");
    }
  });
});
