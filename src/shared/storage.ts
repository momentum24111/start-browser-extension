import {
  DEFAULT_SETTINGS,
  DELETE_DELAY_MAX,
  DELETE_DELAY_MIN,
  type ExtensionSettings,
  type PendingDeleteItem,
  type PendingQueueItem,
  type SyncResult,
} from "./types.js";
import { getBrowserApi } from "./browser.js";
import type { ConnectionStatus } from "./status.js";
import { shouldInvalidateConnection } from "./status.js";
import { updateToolbarIconFromSettings } from "./icons.js";

const STORAGE_KEYS = [
  "startUrl",
  "apiToken",
  "automaticSync",
  "deleteAfterImport",
  "deleteDelaySeconds",
  "installationId",
  "lastSyncResult",
  "pendingQueue",
  "pendingDeletes",
  "connectionStatus",
  "connectionOk",
] as const;

function createInstallationId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

function isValidUuid(value: unknown): value is string {
  return (
    typeof value === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      value,
    )
  );
}

function coerceConnectionStatus(raw: Record<string, unknown>): ConnectionStatus {
  if (
    raw.connectionStatus === "connected" ||
    raw.connectionStatus === "unavailable" ||
    raw.connectionStatus === "unauthorized" ||
    raw.connectionStatus === null
  ) {
    return raw.connectionStatus;
  }
  if (raw.connectionOk === true) {
    return "connected";
  }
  if (raw.connectionOk === false) {
    return "unavailable";
  }
  return null;
}

function coerceDeleteDelaySeconds(value: unknown): number {
  if (typeof value === "number" && Number.isInteger(value)) {
    if (value >= DELETE_DELAY_MIN && value <= DELETE_DELAY_MAX) {
      return value;
    }
  }
  return DEFAULT_SETTINGS.deleteDelaySeconds;
}

function isPendingDeleteItem(value: unknown): value is PendingDeleteItem {
  if (!value || typeof value !== "object") {
    return false;
  }
  const v = value as Record<string, unknown>;
  return typeof v.browserBookmarkId === "string" && typeof v.deleteAt === "string";
}

function coerceSettings(raw: Record<string, unknown>): ExtensionSettings {
  return {
    startUrl: typeof raw.startUrl === "string" ? raw.startUrl : DEFAULT_SETTINGS.startUrl,
    apiToken: typeof raw.apiToken === "string" ? raw.apiToken : DEFAULT_SETTINGS.apiToken,
    automaticSync:
      typeof raw.automaticSync === "boolean"
        ? raw.automaticSync
        : DEFAULT_SETTINGS.automaticSync,
    deleteAfterImport:
      typeof raw.deleteAfterImport === "boolean"
        ? raw.deleteAfterImport
        : DEFAULT_SETTINGS.deleteAfterImport,
    deleteDelaySeconds: coerceDeleteDelaySeconds(raw.deleteDelaySeconds),
    installationId: isValidUuid(raw.installationId) ? raw.installationId : "",
    lastSyncResult: isSyncResult(raw.lastSyncResult) ? raw.lastSyncResult : null,
    pendingQueue: Array.isArray(raw.pendingQueue)
      ? raw.pendingQueue.filter(isPendingQueueItem)
      : [],
    pendingDeletes: Array.isArray(raw.pendingDeletes)
      ? raw.pendingDeletes.filter(isPendingDeleteItem)
      : [],
    connectionStatus: coerceConnectionStatus(raw),
  };
}

function isSyncResult(value: unknown): value is SyncResult {
  if (!value || typeof value !== "object") {
    return false;
  }
  const v = value as Record<string, unknown>;
  return (
    typeof v.timestamp === "string" &&
    typeof v.scanned === "number" &&
    typeof v.alreadyImported === "number" &&
    typeof v.imported === "number" &&
    typeof v.failed === "number" &&
    typeof v.durationMs === "number"
  );
}

function isPendingQueueItem(value: unknown): value is PendingQueueItem {
  if (!value || typeof value !== "object") {
    return false;
  }
  const v = value as Record<string, unknown>;
  return (
    v.type === "browser_bookmark" &&
    typeof v.browserBookmarkId === "string" &&
    typeof v.title === "string" &&
    typeof v.url === "string" &&
    typeof v.createdAt === "string" &&
    typeof v.attempts === "number"
  );
}

export async function getSettings(): Promise<ExtensionSettings> {
  const api = getBrowserApi();
  const raw = await api.storage.local.get([...STORAGE_KEYS]);
  const settings = coerceSettings(raw);

  if (!settings.installationId) {
    settings.installationId = createInstallationId();
    await api.storage.local.set({ installationId: settings.installationId });
  }

  return settings;
}

export async function ensureInstallationId(): Promise<string> {
  const settings = await getSettings();
  return settings.installationId;
}

export async function updateSettings(
  partial: Partial<
    Pick<
      ExtensionSettings,
      | "startUrl"
      | "apiToken"
      | "automaticSync"
      | "deleteAfterImport"
      | "deleteDelaySeconds"
      | "lastSyncResult"
      | "pendingQueue"
      | "pendingDeletes"
      | "connectionStatus"
    >
  >,
): Promise<ExtensionSettings> {
  const api = getBrowserApi();
  const current = await getSettings();
  const next: typeof partial = { ...partial };

  if (
    (partial.startUrl !== undefined || partial.apiToken !== undefined) &&
    shouldInvalidateConnection(current, {
      startUrl: partial.startUrl ?? current.startUrl,
      apiToken: partial.apiToken ?? current.apiToken,
    }) &&
    partial.connectionStatus === undefined
  ) {
    next.connectionStatus = null;
  }

  await api.storage.local.set(next as Record<string, unknown>);
  const settings = await getSettings();
  await updateToolbarIconFromSettings(settings).catch(() => {
    // Icon updates are best-effort outside extension contexts.
  });
  return settings;
}

export async function setLastSyncResult(result: SyncResult): Promise<void> {
  await updateSettings({ lastSyncResult: result });
}

export async function setConnectionStatus(status: ConnectionStatus): Promise<void> {
  await updateSettings({ connectionStatus: status });
}

export async function getPendingQueue(): Promise<PendingQueueItem[]> {
  const settings = await getSettings();
  return settings.pendingQueue;
}

export async function setPendingQueue(queue: PendingQueueItem[]): Promise<void> {
  await updateSettings({ pendingQueue: queue });
}

export async function getPendingDeletes(): Promise<PendingDeleteItem[]> {
  const settings = await getSettings();
  return settings.pendingDeletes;
}

export async function setPendingDeletes(items: PendingDeleteItem[]): Promise<void> {
  await updateSettings({ pendingDeletes: items });
}

export function getDefaultSettingsForTests(): typeof DEFAULT_SETTINGS {
  return { ...DEFAULT_SETTINGS, pendingQueue: [], pendingDeletes: [] };
}

export { createInstallationId, coerceSettings, isValidUuid, coerceDeleteDelaySeconds };
