import type { ExtensionSettings } from "./types.js";
import { DELETE_DELAY_MAX, DELETE_DELAY_MIN } from "./types.js";

/** Internal, language-neutral popup/connection status values. */
export type ConnectionStatus =
  | "connected"
  | "unavailable"
  | "unauthorized"
  | null;

export type PopupStatus =
  | "not_configured"
  | "connected"
  | "unavailable"
  | "unauthorized"
  | "checking"
  | "syncing"
  | "unknown";

export function isConfigured(settings: Pick<ExtensionSettings, "startUrl" | "apiToken">): boolean {
  return Boolean(settings.startUrl.trim() && settings.apiToken.trim());
}

export function deriveBasePopupStatus(
  settings: Pick<ExtensionSettings, "startUrl" | "apiToken" | "connectionStatus">,
): PopupStatus {
  if (!isConfigured(settings)) {
    return "not_configured";
  }
  switch (settings.connectionStatus) {
    case "connected":
      return "connected";
    case "unauthorized":
      return "unauthorized";
    case "unavailable":
      return "unavailable";
    default:
      return "unknown";
  }
}

export function withTransientPopupStatus(
  base: PopupStatus,
  transient: "checking" | "syncing" | null,
): PopupStatus {
  if (transient === "checking" || transient === "syncing") {
    return transient;
  }
  return base;
}

export function statusMessageKey(status: PopupStatus): string {
  switch (status) {
    case "not_configured":
      return "statusNotConfigured";
    case "connected":
      return "statusConnected";
    case "unavailable":
      return "statusUnavailable";
    case "unauthorized":
      return "statusUnauthorized";
    case "checking":
      return "statusChecking";
    case "syncing":
      return "statusSyncing";
    case "unknown":
      return "statusUnknown";
  }
}

export function statusTone(
  status: PopupStatus,
): "neutral" | "ok" | "bad" | "warn" | "busy" {
  switch (status) {
    case "connected":
      return "ok";
    case "unavailable":
    case "unauthorized":
      return "bad";
    case "not_configured":
    case "unknown":
      return "neutral";
    case "checking":
    case "syncing":
      return "busy";
  }
}

/** Map API/network errors onto persisted connection status. */
export function connectionStatusFromError(error: {
  code?: string;
}): Exclude<ConnectionStatus, "connected" | null> {
  if (error.code === "auth_failed") {
    return "unauthorized";
  }
  return "unavailable";
}

/**
 * When credentials change, a previous positive connection result must not linger.
 */
export function shouldInvalidateConnection(
  previous: Pick<ExtensionSettings, "startUrl" | "apiToken">,
  next: Pick<ExtensionSettings, "startUrl" | "apiToken">,
): boolean {
  return (
    previous.startUrl.trim() !== next.startUrl.trim() ||
    previous.apiToken.trim() !== next.apiToken.trim()
  );
}

export function popupViewForStatus(
  status: PopupStatus,
): "setup" | "offline" | "main" {
  switch (status) {
    case "not_configured":
      return "setup";
    case "unavailable":
    case "unauthorized":
      return "offline";
    case "connected":
    case "checking":
    case "syncing":
    case "unknown":
      return "main";
  }
}

/** Color toolbar icon only when fully connected. */
export function shouldUseColorToolbarIcon(status: PopupStatus): boolean {
  return status === "connected";
}

export function clampDeleteDelaySeconds(value: unknown): number | null {
  if (typeof value !== "number" || !Number.isInteger(value)) {
    return null;
  }
  if (value < DELETE_DELAY_MIN || value > DELETE_DELAY_MAX) {
    return null;
  }
  return value;
}
