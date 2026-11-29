import assert from "node:assert/strict";
import { describe, it, beforeEach, afterEach } from "node:test";
import {
  clampDeleteDelaySeconds,
  connectionStatusFromError,
  deriveBasePopupStatus,
  isConfigured,
  popupViewForStatus,
  shouldInvalidateConnection,
  shouldUseColorToolbarIcon,
  statusMessageKey,
  statusTone,
  withTransientPopupStatus,
} from "../src/shared/status.ts";
import { formatEnglishFallback } from "../src/shared/i18n.ts";
import { toolbarIconPaths } from "../src/shared/icons.ts";
import { coerceDeleteDelaySeconds, coerceSettings, getDefaultSettingsForTests } from "../src/shared/storage.ts";
import { successfulBatchStatuses } from "../src/shared/sync.ts";
import { setBrowserApiForTests, type BrowserNamespace } from "../src/shared/browser.ts";
import {
  processDuePendingDeletes,
  scheduleConfirmedDeletes,
} from "../src/shared/deletes.ts";
import { DEFAULT_SETTINGS } from "../src/shared/types.ts";

describe("popup status logic", () => {
  it("marks missing URL as not configured", () => {
    assert.equal(isConfigured({ startUrl: "", apiToken: "token" }), false);
    assert.equal(
      deriveBasePopupStatus({
        startUrl: "",
        apiToken: "token",
        connectionStatus: "connected",
      }),
      "not_configured",
    );
  });

  it("marks missing token as not configured", () => {
    assert.equal(isConfigured({ startUrl: "https://start.example.com", apiToken: "" }), false);
  });

  it("returns connected when credentials exist and last check succeeded", () => {
    assert.equal(
      deriveBasePopupStatus({
        startUrl: "https://start.example.com",
        apiToken: "token",
        connectionStatus: "connected",
      }),
      "connected",
    );
  });

  it("returns unavailable when the last check failed", () => {
    assert.equal(
      deriveBasePopupStatus({
        startUrl: "https://start.example.com",
        apiToken: "token",
        connectionStatus: "unavailable",
      }),
      "unavailable",
    );
  });

  it("returns unauthorized for auth failures", () => {
    assert.equal(connectionStatusFromError({ code: "auth_failed" }), "unauthorized");
    assert.equal(connectionStatusFromError({ code: "network" }), "unavailable");
  });

  it("invalidates connection when URL or token changes", () => {
    const previous = {
      startUrl: "https://start.example.com",
      apiToken: "old",
    };
    assert.equal(
      shouldInvalidateConnection(previous, {
        startUrl: "https://start.example.com",
        apiToken: "new",
      }),
      true,
    );
  });

  it("maps status labels through i18n keys", () => {
    assert.equal(statusMessageKey("not_configured"), "statusNotConfigured");
    assert.equal(formatEnglishFallback("statusNotConfigured"), "Not configured");
    assert.equal(formatEnglishFallback("statusUnavailable"), "Unavailable");
  });

  it("uses setup view only for not configured and never a positive tone", () => {
    assert.equal(popupViewForStatus("not_configured"), "setup");
    assert.equal(popupViewForStatus("unavailable"), "offline");
    assert.equal(popupViewForStatus("connected"), "main");
    assert.equal(statusTone("not_configured"), "neutral");
    assert.notEqual(statusTone("not_configured"), "ok");
  });

  it("applies transient checking/syncing without losing the base state", () => {
    assert.equal(withTransientPopupStatus("connected", "checking"), "checking");
    assert.equal(withTransientPopupStatus("connected", null), "connected");
  });

  it("connected state does not use the offline view", () => {
    assert.notEqual(popupViewForStatus("connected"), "offline");
  });
});

describe("toolbar icons", () => {
  it("uses color icons only when connected", () => {
    assert.equal(shouldUseColorToolbarIcon("connected"), true);
    assert.equal(shouldUseColorToolbarIcon("not_configured"), false);
    assert.equal(shouldUseColorToolbarIcon("unavailable"), false);
    assert.equal(shouldUseColorToolbarIcon("unauthorized"), false);
  });

  it("maps connected to normal icon paths and others to gray paths", () => {
    assert.match(toolbarIconPaths(true)["16"], /icon-16\.png$/);
    assert.match(toolbarIconPaths(false)["16"], /icon-16-gray\.png$/);
  });
});

describe("delete delay settings", () => {
  it("defaults deleteDelaySeconds to 2", () => {
    assert.equal(getDefaultSettingsForTests().deleteDelaySeconds, 2);
    assert.equal(coerceSettings({}).deleteDelaySeconds, 2);
    assert.equal(coerceDeleteDelaySeconds(undefined), 2);
  });

  it("accepts only integers from 0 to 30", () => {
    assert.equal(clampDeleteDelaySeconds(0), 0);
    assert.equal(clampDeleteDelaySeconds(2), 2);
    assert.equal(clampDeleteDelaySeconds(30), 30);
    assert.equal(clampDeleteDelaySeconds(-1), null);
    assert.equal(clampDeleteDelaySeconds(31), null);
    assert.equal(clampDeleteDelaySeconds(2.5), null);
    assert.equal(clampDeleteDelaySeconds("2"), null);
  });
});

describe("confirmed deletes", () => {
  const storage = new Map<string, unknown>();
  let removed: string[] = [];

  function mockApi(): BrowserNamespace {
    return {
      bookmarks: {
        getTree: async () => [],
        get: async () => [],
        remove: async (id) => {
          removed.push(id);
        },
        onCreated: { addListener: () => undefined },
      },
      storage: {
        local: {
          get: async (keys) => {
            if (!keys) return Object.fromEntries(storage);
            const list = Array.isArray(keys) ? keys : [keys as string];
            const out: Record<string, unknown> = {};
            for (const key of list) {
              if (storage.has(key as string)) out[key as string] = storage.get(key as string);
            }
            return out;
          },
          set: async (items) => {
            for (const [k, v] of Object.entries(items)) storage.set(k, v);
          },
        },
        onChanged: { addListener: () => undefined },
      },
      tabs: { query: async () => [] },
      permissions: {
        contains: async () => true,
        request: async () => true,
        remove: async () => true,
      },
      runtime: {
        id: "test",
        getURL: (p) => p,
        openOptionsPage: async () => undefined,
        onInstalled: { addListener: () => undefined },
        onStartup: { addListener: () => undefined },
      },
      alarms: {
        create: () => undefined,
        clear: async () => true,
        onAlarm: { addListener: () => undefined },
      },
      i18n: {
        getMessage: (k) => k,
        getUILanguage: () => "en",
      },
      action: {
        setIcon: async () => undefined,
      },
    };
  }

  beforeEach(() => {
    storage.clear();
    removed = [];
    storage.set("startUrl", "https://start.example.com");
    storage.set("apiToken", "token");
    storage.set("installationId", "68e216b0-c31a-47dd-9211-a148ba58e892");
    storage.set("automaticSync", true);
    storage.set("deleteAfterImport", true);
    storage.set("deleteDelaySeconds", 2);
    storage.set("pendingQueue", []);
    storage.set("pendingDeletes", []);
    storage.set("lastSyncResult", null);
    storage.set("connectionStatus", null);
    setBrowserApiForTests(mockApi());
  });

  afterEach(() => {
    setBrowserApiForTests(null);
  });

  it("does not delete when deleteAfterImport is false", async () => {
    await scheduleConfirmedDeletes(["203"], false, 0);
    assert.deepEqual(removed, []);
  });

  it("deletes immediately when delay is 0 after confirmed import", async () => {
    await scheduleConfirmedDeletes(["203"], true, 0);
    assert.deepEqual(removed, ["203"]);
  });

  it("stores pending deletes and processes them when due", async () => {
    await scheduleConfirmedDeletes(["204"], true, 2);
    assert.deepEqual(removed, []);
    const pending = storage.get("pendingDeletes") as Array<{ browserBookmarkId: string; deleteAt: string }>;
    assert.equal(pending.length, 1);
    assert.equal(pending[0].browserBookmarkId, "204");

    await processDuePendingDeletes(Date.now() + 5_000);
    assert.deepEqual(removed, ["204"]);
  });

  it("batch delete only includes individually successful results", () => {
    assert.deepEqual(
      successfulBatchStatuses([
        { browserBookmarkId: "1", status: "imported" },
        { browserBookmarkId: "2", status: "failed" },
        { browserBookmarkId: "3", status: "already_imported" },
      ]),
      ["1", "3"],
    );
    assert.deepEqual(successfulBatchStatuses(undefined), []);
  });
});

describe("defaults include delete delay", () => {
  it("keeps default deleteAfterImport false and delay 2", () => {
    assert.equal(DEFAULT_SETTINGS.deleteAfterImport, false);
    assert.equal(DEFAULT_SETTINGS.deleteDelaySeconds, 2);
  });
});
