import assert from "node:assert/strict";
import { describe, it, beforeEach, afterEach } from "node:test";
import {
  canSendUrlToStart,
  isInternalBrowserUrl,
  joinUrl,
  normalizeBaseUrl,
} from "../src/shared/url.ts";
import { upsertQueueItem, removeQueueItem, hasQueueItem } from "../src/shared/queue.ts";
import {
  isSuccessfulImportStatus,
  setFetchForTests,
  resetFetchForTests,
  testConnection,
  importBookmark,
} from "../src/shared/api.ts";
import {
  createInstallationId,
  coerceSettings,
  getDefaultSettingsForTests,
  isValidUuid,
} from "../src/shared/storage.ts";
import { successfulBatchStatuses } from "../src/shared/sync.ts";
import { ApiError, DEFAULT_SETTINGS } from "../src/shared/types.ts";
import { setBrowserApiForTests } from "../src/shared/browser.ts";

describe("URL normalization", () => {
  it("adds https and strips trailing slash", () => {
    assert.equal(normalizeBaseUrl("start.example.com/"), "https://start.example.com");
    assert.equal(normalizeBaseUrl("https://start.example.com/"), "https://start.example.com");
    assert.equal(
      normalizeBaseUrl("https://start.example.com/app/"),
      "https://start.example.com/app",
    );
  });

  it("joins paths without duplicate slashes", () => {
    assert.equal(
      joinUrl("https://start.example.com/", "/api/browser-extension/status"),
      "https://start.example.com/api/browser-extension/status",
    );
    assert.equal(
      joinUrl("https://start.example.com", "api/browser-extension/status"),
      "https://start.example.com/api/browser-extension/status",
    );
  });

  it("detects internal browser URLs", () => {
    assert.equal(isInternalBrowserUrl("chrome://settings"), true);
    assert.equal(isInternalBrowserUrl("edge://extensions"), true);
    assert.equal(isInternalBrowserUrl("about:config"), true);
    assert.equal(isInternalBrowserUrl("https://example.com"), false);
    assert.equal(canSendUrlToStart("https://example.com"), true);
    assert.equal(canSendUrlToStart("chrome://newtab"), false);
  });
});

describe("installationId", () => {
  it("creates a UUID-like id", () => {
    const id = createInstallationId();
    assert.equal(isValidUuid(id), true);
  });
});

describe("storage defaults", () => {
  it("applies defaults for missing values", () => {
    const settings = coerceSettings({});
    assert.equal(settings.automaticSync, DEFAULT_SETTINGS.automaticSync);
    assert.equal(settings.deleteAfterImport, DEFAULT_SETTINGS.deleteAfterImport);
    assert.deepEqual(settings.pendingQueue, []);
    assert.equal(settings.lastSyncResult, null);
    assert.equal(getDefaultSettingsForTests().automaticSync, true);
  });

  it("keeps a valid installationId", () => {
    const id = "68e216b0-c31a-47dd-9211-a148ba58e892";
    const settings = coerceSettings({ installationId: id });
    assert.equal(settings.installationId, id);
  });
});

describe("queue deduplication", () => {
  it("does not create duplicate queue entries", () => {
    const first = upsertQueueItem([], {
      type: "browser_bookmark",
      browserBookmarkId: "203",
      title: "Example",
      url: "https://example.com",
    });
    const second = upsertQueueItem(first, {
      type: "browser_bookmark",
      browserBookmarkId: "203",
      title: "Example updated",
      url: "https://example.com/new",
    });
    assert.equal(second.length, 1);
    assert.equal(second[0].title, "Example updated");
    assert.equal(second[0].attempts, 2);
    assert.equal(hasQueueItem(second, "203"), true);
    assert.equal(removeQueueItem(second, "203").length, 0);
  });
});

describe("successful import detection", () => {
  it("accepts imported and already_imported", () => {
    assert.equal(isSuccessfulImportStatus("imported"), true);
    assert.equal(isSuccessfulImportStatus("already_imported"), true);
    assert.equal(isSuccessfulImportStatus("failed"), false);
    assert.equal(isSuccessfulImportStatus("already_exists"), false);
  });
});

describe("batch result delete safety", () => {
  it("only returns individually confirmed bookmark ids", () => {
    const ids = successfulBatchStatuses([
      { browserBookmarkId: "203", status: "already_imported" },
      { browserBookmarkId: "204", status: "imported" },
      { browserBookmarkId: "205", status: "failed" },
    ]);
    assert.deepEqual(ids, ["203", "204"]);
  });

  it("returns empty list when results are missing", () => {
    assert.deepEqual(successfulBatchStatuses(undefined), []);
  });
});

describe("API error handling", () => {
  const storage = new Map<string, unknown>();

  beforeEach(() => {
    storage.clear();
    storage.set("startUrl", "https://start.example.com");
    storage.set("apiToken", "test-token");
    storage.set("installationId", "68e216b0-c31a-47dd-9211-a148ba58e892");
    storage.set("automaticSync", true);
    storage.set("deleteAfterImport", false);
    storage.set("deleteDelaySeconds", 2);
    storage.set("pendingQueue", []);
    storage.set("pendingDeletes", []);
    storage.set("lastSyncResult", null);
    storage.set("connectionStatus", null);

    setBrowserApiForTests({
      bookmarks: {
        getTree: async () => [],
        get: async () => [],
        remove: async () => undefined,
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
    });
  });

  afterEach(() => {
    resetFetchForTests();
    setBrowserApiForTests(null);
  });

  it("maps 401 to auth_failed", async () => {
    setFetchForTests(async () => new Response("{}", { status: 401 }));
    await assert.rejects(() => testConnection(), (error: unknown) => {
      assert.ok(error instanceof ApiError);
      assert.equal((error as ApiError).code, "auth_failed");
      return true;
    });
  });

  it("maps invalid JSON to invalid_response", async () => {
    setFetchForTests(async () => new Response("not-json", { status: 200 }));
    await assert.rejects(() => testConnection(), (error: unknown) => {
      assert.ok(error instanceof ApiError);
      assert.equal((error as ApiError).code, "invalid_response");
      return true;
    });
  });

  it("accepts a valid status payload", async () => {
    setFetchForTests(async () =>
      new Response(
        JSON.stringify({ success: true, application: "start", apiVersion: 1 }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );
    const result = await testConnection();
    assert.equal(result.application, "start");
  });

  it("accepts import and already_imported responses", async () => {
    setFetchForTests(async () =>
      new Response(JSON.stringify({ status: "already_imported", bookmarkId: "abc" }), {
        status: 200,
      }),
    );
    const result = await importBookmark({
      browserBookmarkId: "203",
      title: "Example",
      url: "https://example.com",
    });
    assert.equal(result.status, "already_imported");
  });

  it("exposes ApiError without leaking implementation details to UI callers", () => {
    const error = new ApiError("network", "Network error");
    assert.equal(error.code, "network");
    assert.equal(error.name, "ApiError");
  });
});
