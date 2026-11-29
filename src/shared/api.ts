import { getSettings, setConnectionStatus } from "./storage.js";
import {
  ApiError,
  EXPECTED_API_VERSION,
  API_TIMEOUT_MS,
  type DirectAddPayload,
  type DirectAddResponse,
  type ImportBookmarkPayload,
  type ImportResponse,
  type StatusResponse,
  type SyncBookmarksPayload,
  type SyncResponse,
} from "./types.js";
import { joinUrl, normalizeBaseUrl } from "./url.js";
import { connectionStatusFromError } from "./status.js";
import { detectBrowserType } from "./browser.js";

export type FetchLike = (
  input: string,
  init?: RequestInit,
) => Promise<Response>;

let fetchImpl: FetchLike = globalThis.fetch.bind(globalThis);

export function setFetchForTests(fn: FetchLike): void {
  fetchImpl = fn;
}

export function resetFetchForTests(): void {
  fetchImpl = globalThis.fetch.bind(globalThis);
}

function sanitizeErrorMessage(message: string): string {
  // Never echo tokens if they somehow appear in error text.
  return message.replace(/Bearer\s+\S+/gi, "Bearer [redacted]");
}

async function readJson(response: Response): Promise<unknown> {
  const text = await response.text();
  if (!text) {
    return null;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw new ApiError("invalid_response", "Server response was not valid JSON");
  }
}

function mapHttpError(status: number): ApiError {
  if (status === 401 || status === 403) {
    return new ApiError("auth_failed", "API token is invalid", status);
  }
  if (status >= 500) {
    return new ApiError("unreachable", "start is unreachable", status);
  }
  return new ApiError("http_error", `HTTP error ${status}`, status);
}

async function requestJson<T>(
  path: string,
  init: RequestInit,
  validate: (data: unknown) => data is T,
): Promise<T> {
  const settings = await getSettings();
  const base = normalizeBaseUrl(settings.startUrl);
  const token = settings.apiToken.trim();

  if (!base || !token) {
    throw new ApiError("not_configured", "Extension is not configured");
  }

  const url = joinUrl(base, path);
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), API_TIMEOUT_MS);

  try {
    const response = await fetchImpl(url, {
      ...init,
      signal: controller.signal,
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/json",
        ...(init.body ? { "Content-Type": "application/json" } : {}),
        ...(init.headers ?? {}),
      },
    });

    if (!response.ok) {
      throw mapHttpError(response.status);
    }

    const data = await readJson(response);
    if (!validate(data)) {
      throw new ApiError("invalid_response", "Server response could not be processed");
    }
    return data;
  } catch (error) {
    if (error instanceof ApiError) {
      throw error;
    }
    if (error instanceof DOMException && error.name === "AbortError") {
      throw new ApiError("timeout", "Request timed out");
    }
    if (error instanceof TypeError) {
      throw new ApiError("network", sanitizeErrorMessage(error.message || "Network error"));
    }
    throw new ApiError(
      "unknown",
      sanitizeErrorMessage(error instanceof Error ? error.message : "Unknown error"),
    );
  } finally {
    clearTimeout(timeout);
  }
}

function isStatusResponse(data: unknown): data is StatusResponse {
  if (!data || typeof data !== "object") {
    return false;
  }
  const v = data as Record<string, unknown>;
  return (
    v.success === true &&
    v.application === "start" &&
    typeof v.apiVersion === "number"
  );
}

function isImportResponse(data: unknown): data is ImportResponse {
  if (!data || typeof data !== "object") {
    return false;
  }
  const v = data as Record<string, unknown>;
  return (
    (v.status === "imported" || v.status === "already_imported") &&
    typeof v.bookmarkId === "string"
  );
}

function isDirectAddResponse(data: unknown): data is DirectAddResponse {
  if (!data || typeof data !== "object") {
    return false;
  }
  const v = data as Record<string, unknown>;
  return (
    (v.status === "imported" || v.status === "already_exists") &&
    typeof v.bookmarkId === "string"
  );
}

function isSyncResponse(data: unknown): data is SyncResponse {
  if (!data || typeof data !== "object") {
    return false;
  }
  const v = data as Record<string, unknown>;
  if (
    typeof v.scanned !== "number" ||
    typeof v.alreadyImported !== "number" ||
    typeof v.imported !== "number" ||
    typeof v.failed !== "number"
  ) {
    return false;
  }
  if (v.durationMs !== undefined && typeof v.durationMs !== "number") {
    return false;
  }
  if (v.results !== undefined) {
    if (!Array.isArray(v.results)) {
      return false;
    }
    for (const item of v.results) {
      if (!item || typeof item !== "object") {
        return false;
      }
      const r = item as Record<string, unknown>;
      if (
        typeof r.browserBookmarkId !== "string" ||
        (r.status !== "imported" &&
          r.status !== "already_imported" &&
          r.status !== "failed")
      ) {
        return false;
      }
    }
  }
  return true;
}

export function isSuccessfulImportStatus(status: string): boolean {
  return status === "imported" || status === "already_imported";
}

export async function testConnection(): Promise<StatusResponse> {
  try {
    const data = await requestJson("/api/browser-extension/status", { method: "GET" }, isStatusResponse);
    if (data.apiVersion !== EXPECTED_API_VERSION) {
      await setConnectionStatus("unavailable");
      throw new ApiError(
        "invalid_response",
        `Unsupported API version: ${data.apiVersion}`,
      );
    }
    await setConnectionStatus("connected");
    return data;
  } catch (error) {
    if (error instanceof ApiError) {
      await setConnectionStatus(connectionStatusFromError(error));
    } else {
      await setConnectionStatus("unavailable");
    }
    throw error;
  }
}

export async function importBookmark(
  payload: Omit<ImportBookmarkPayload, "installationId" | "browser"> & {
    installationId?: string;
    browser?: ImportBookmarkPayload["browser"];
  },
): Promise<ImportResponse> {
  const settings = await getSettings();
  const body: ImportBookmarkPayload = {
    installationId: payload.installationId ?? settings.installationId,
    browser: payload.browser ?? detectBrowserType(),
    browserBookmarkId: payload.browserBookmarkId,
    title: payload.title,
    url: payload.url,
  };

  return requestJson(
    "/api/browser-extension/bookmarks",
    { method: "POST", body: JSON.stringify(body) },
    isImportResponse,
  );
}

export async function syncBookmarks(
  bookmarks: SyncBookmarksPayload["bookmarks"],
): Promise<SyncResponse> {
  const settings = await getSettings();
  const body: SyncBookmarksPayload = {
    installationId: settings.installationId,
    browser: detectBrowserType(),
    bookmarks,
  };

  return requestJson(
    "/api/browser-extension/bookmarks/sync",
    { method: "POST", body: JSON.stringify(body) },
    isSyncResponse,
  );
}

export async function addCurrentPage(
  payload: Omit<DirectAddPayload, "installationId"> & { installationId?: string },
): Promise<DirectAddResponse> {
  const settings = await getSettings();
  const body: DirectAddPayload = {
    installationId: payload.installationId ?? settings.installationId,
    title: payload.title,
    url: payload.url,
  };

  return requestJson(
    "/api/browser-extension/bookmarks/direct",
    { method: "POST", body: JSON.stringify(body) },
    isDirectAddResponse,
  );
}

export function apiErrorToMessageKey(error: unknown): string {
  if (error instanceof ApiError) {
    switch (error.code) {
      case "not_configured":
        return "errorNotConfigured";
      case "unreachable":
        return "errorUnreachable";
      case "auth_failed":
        return "errorAuthFailed";
      case "invalid_response":
        return "errorInvalidResponse";
      case "network":
        return "errorNetwork";
      case "timeout":
        return "errorTimeout";
      case "unsupported_url":
        return "errorUnsupportedUrl";
      default:
        return "errorUnknown";
    }
  }
  return "errorUnknown";
}
