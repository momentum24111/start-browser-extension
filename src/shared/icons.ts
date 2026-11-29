import { getBrowserApi } from "./browser.js";
import {
  deriveBasePopupStatus,
  shouldUseColorToolbarIcon,
  type PopupStatus,
} from "./status.js";
import type { ExtensionSettings } from "./types.js";

const COLOR_PATHS = {
  "16": "assets/icons/icon-16.png",
  "32": "assets/icons/icon-32.png",
  "48": "assets/icons/icon-48.png",
} as const;

const GRAY_PATHS = {
  "16": "assets/icons/icon-16-gray.png",
  "32": "assets/icons/icon-32-gray.png",
  "48": "assets/icons/icon-48-gray.png",
} as const;

export function toolbarIconPaths(useColor: boolean): Record<string, string> {
  return useColor ? { ...COLOR_PATHS } : { ...GRAY_PATHS };
}

export async function updateToolbarIconForStatus(status: PopupStatus): Promise<void> {
  const api = getBrowserApi();
  const paths = toolbarIconPaths(shouldUseColorToolbarIcon(status));
  await api.action.setIcon({ path: paths });
}

export async function updateToolbarIconFromSettings(
  settings: Pick<ExtensionSettings, "startUrl" | "apiToken" | "connectionStatus">,
): Promise<void> {
  await updateToolbarIconForStatus(deriveBasePopupStatus(settings));
}
