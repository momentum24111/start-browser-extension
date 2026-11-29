/** Shared domain types for the start browser extension. */

export type BrowserType = "chrome" | "edge" | "firefox";

export type ImportStatus = "imported" | "already_imported";
export type DirectAddStatus = "imported" | "already_exists";
export type BatchItemStatus = "imported" | "already_imported" | "failed";

export interface ExtensionSettings {
  startUrl: string;
  apiToken: string;
  automaticSync: boolean;
  deleteAfterImport: boolean;
  /** Seconds to wait before deleting a browser bookmark after confirmed import. */
  deleteDelaySeconds: number;
  installationId: string;
  lastSyncResult: SyncResult | null;
  pendingQueue: PendingQueueItem[];
  pendingDeletes: PendingDeleteItem[];
  /** Persisted last known connection outcome; null = not checked / invalidated. */
  connectionStatus: "connected" | "unavailable" | "unauthorized" | null;
}

export interface PendingDeleteItem {
  browserBookmarkId: string;
  deleteAt: string;
}

export interface SyncResult {
  timestamp: string;
  scanned: number;
  alreadyImported: number;
  imported: number;
  failed: number;
  durationMs: number;
}

export interface PendingQueueItem {
  type: "browser_bookmark";
  browserBookmarkId: string;
  title: string;
  url: string;
  createdAt: string;
  attempts: number;
  lastAttemptAt?: string;
}

export interface BrowserBookmark {
  browserBookmarkId: string;
  title: string;
  url: string;
}

export interface StatusResponse {
  success: boolean;
  application: string;
  apiVersion: number;
}

export interface ImportResponse {
  status: ImportStatus;
  bookmarkId: string;
}

export interface DirectAddResponse {
  status: DirectAddStatus;
  bookmarkId: string;
}

export interface BatchResultItem {
  browserBookmarkId: string;
  status: BatchItemStatus;
}

export interface SyncResponse {
  scanned: number;
  alreadyImported: number;
  imported: number;
  failed: number;
  durationMs?: number;
  results?: BatchResultItem[];
}

export interface ImportBookmarkPayload {
  installationId: string;
  browser: BrowserType;
  browserBookmarkId: string;
  title: string;
  url: string;
}

export interface SyncBookmarksPayload {
  installationId: string;
  browser: BrowserType;
  bookmarks: BrowserBookmark[];
}

export interface DirectAddPayload {
  installationId: string;
  title: string;
  url: string;
}

export type ApiErrorCode =
  | "not_configured"
  | "unreachable"
  | "auth_failed"
  | "invalid_response"
  | "network"
  | "timeout"
  | "http_error"
  | "unsupported_url"
  | "unknown";

export class ApiError extends Error {
  readonly code: ApiErrorCode;
  readonly status?: number;

  constructor(code: ApiErrorCode, message: string, status?: number) {
    super(message);
    this.name = "ApiError";
    this.code = code;
    this.status = status;
  }
}

export const DEFAULT_SETTINGS: Omit<ExtensionSettings, "installationId"> & {
  installationId: string;
} = {
  startUrl: "",
  apiToken: "",
  automaticSync: true,
  deleteAfterImport: false,
  deleteDelaySeconds: 2,
  installationId: "",
  lastSyncResult: null,
  pendingQueue: [],
  pendingDeletes: [],
  connectionStatus: null,
};

export const EXPECTED_API_VERSION = 1;
export const API_TIMEOUT_MS = 15_000;
export const QUEUE_RETRY_ALARM = "start-queue-retry";
export const QUEUE_RETRY_MINUTES = 5;
export const PENDING_DELETE_ALARM = "start-pending-deletes";
export const DELETE_DELAY_MIN = 0;
export const DELETE_DELAY_MAX = 30;
