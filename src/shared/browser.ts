import type { BrowserType } from "./types.js";

/** Minimal browser API surface used by the extension. */
export interface BrowserBookmarksApi {
  getTree(): Promise<chrome.bookmarks.BookmarkTreeNode[]>;
  get(id: string): Promise<chrome.bookmarks.BookmarkTreeNode[]>;
  remove(id: string): Promise<void>;
  onCreated: {
    addListener(
      callback: (id: string, bookmark: chrome.bookmarks.BookmarkTreeNode) => void,
    ): void;
  };
}

export interface BrowserStorageAreaApi {
  get(keys?: string | string[] | Record<string, unknown> | null): Promise<Record<string, unknown>>;
  set(items: Record<string, unknown>): Promise<void>;
}

export interface BrowserStorageApi {
  local: BrowserStorageAreaApi;
  onChanged: {
    addListener(
      callback: (
        changes: Record<string, chrome.storage.StorageChange>,
        areaName: string,
      ) => void,
    ): void;
  };
}

export interface BrowserTabsApi {
  query(queryInfo: chrome.tabs.QueryInfo): Promise<chrome.tabs.Tab[]>;
}

export interface BrowserPermissionsApi {
  contains(permissions: chrome.permissions.Permissions): Promise<boolean>;
  request(permissions: chrome.permissions.Permissions): Promise<boolean>;
  remove(permissions: chrome.permissions.Permissions): Promise<boolean>;
}

export interface BrowserRuntimeApi {
  id: string;
  getURL(path: string): string;
  openOptionsPage(): Promise<void>;
  onInstalled: {
    addListener(callback: (details: chrome.runtime.InstalledDetails) => void): void;
  };
  onStartup: {
    addListener(callback: () => void): void;
  };
}

export interface BrowserAlarmsApi {
  create(name: string, alarmInfo: chrome.alarms.AlarmCreateInfo): void;
  clear(name?: string): Promise<boolean>;
  onAlarm: {
    addListener(callback: (alarm: chrome.alarms.Alarm) => void): void;
  };
}

export interface BrowserI18nApi {
  getMessage(messageName: string, substitutions?: string | string[]): string;
  getUILanguage(): string;
}

export interface BrowserActionApi {
  setIcon(details: { path: string | Record<number | string, string> }): Promise<void>;
}

export interface BrowserNamespace {
  bookmarks: BrowserBookmarksApi;
  storage: BrowserStorageApi;
  tabs: BrowserTabsApi;
  permissions: BrowserPermissionsApi;
  runtime: BrowserRuntimeApi;
  alarms: BrowserAlarmsApi;
  i18n: BrowserI18nApi;
  action: BrowserActionApi;
}

declare const browser: BrowserNamespace | undefined;

function resolveBrowserApi(): BrowserNamespace {
  if (typeof browser !== "undefined" && browser?.runtime?.id) {
    return browser;
  }
  if (typeof chrome !== "undefined" && chrome?.runtime?.id) {
    return chrome as unknown as BrowserNamespace;
  }
  throw new Error("No WebExtension API available");
}

let cachedApi: BrowserNamespace | null = null;

export function getBrowserApi(): BrowserNamespace {
  if (!cachedApi) {
    cachedApi = resolveBrowserApi();
  }
  return cachedApi;
}

/** Detect the hosting browser for API payloads. Stable values: chrome | edge | firefox. */
export function detectBrowserType(): BrowserType {
  const ua =
    typeof navigator !== "undefined" && navigator.userAgent
      ? navigator.userAgent
      : "";

  if (/firefox/i.test(ua)) {
    return "firefox";
  }
  if (/edg\//i.test(ua)) {
    return "edge";
  }
  return "chrome";
}

export function isBookmarkNode(node: chrome.bookmarks.BookmarkTreeNode): boolean {
  return typeof node.url === "string" && node.url.length > 0;
}

export function flattenBookmarks(
  nodes: chrome.bookmarks.BookmarkTreeNode[],
): Array<{ id: string; title: string; url: string }> {
  const result: Array<{ id: string; title: string; url: string }> = [];

  const walk = (list: chrome.bookmarks.BookmarkTreeNode[]): void => {
    for (const node of list) {
      if (isBookmarkNode(node) && node.url) {
        result.push({
          id: String(node.id),
          title: node.title || node.url,
          url: node.url,
        });
      }
      if (node.children?.length) {
        walk(node.children);
      }
    }
  };

  walk(nodes);
  return result;
}

export async function getActiveTab(): Promise<chrome.tabs.Tab | null> {
  const api = getBrowserApi();
  const tabs = await api.tabs.query({ active: true, currentWindow: true });
  return tabs[0] ?? null;
}

export async function openOptionsPage(): Promise<void> {
  await getBrowserApi().runtime.openOptionsPage();
}

export async function requestHostPermission(originPattern: string): Promise<boolean> {
  const api = getBrowserApi();
  const permissions = { origins: [originPattern] };
  const already = await api.permissions.contains(permissions);
  if (already) {
    return true;
  }
  return api.permissions.request(permissions);
}

export function originPatternFromUrl(startUrl: string): string | null {
  try {
    const url = new URL(startUrl);
    if (url.protocol !== "http:" && url.protocol !== "https:") {
      return null;
    }
    return `${url.protocol}//${url.host}/*`;
  } catch {
    return null;
  }
}

/** Test helper: inject a mock browser API. */
export function setBrowserApiForTests(api: BrowserNamespace | null): void {
  cachedApi = api;
}
