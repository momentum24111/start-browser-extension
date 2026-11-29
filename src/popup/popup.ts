import { addCurrentPage, apiErrorToMessageKey, testConnection } from "../shared/api.js";
import { getActiveTab, openOptionsPage } from "../shared/browser.js";
import { updateToolbarIconFromSettings } from "../shared/icons.js";
import {
  applyDocumentLocale,
  formatDuration,
  formatNumber,
  formatRelativeSyncTime,
  t,
} from "../shared/i18n.js";
import { getSettings } from "../shared/storage.js";
import {
  deriveBasePopupStatus,
  popupViewForStatus,
  statusMessageKey,
  statusTone,
  withTransientPopupStatus,
  type PopupStatus,
} from "../shared/status.js";
import { refreshConnectionStatus, runManualSync } from "../shared/sync.js";
import type { SyncResult } from "../shared/types.js";
import { ApiError } from "../shared/types.js";
import { canSendUrlToStart } from "../shared/url.js";

const els = {
  statusBadge: document.getElementById("status-badge")!,
  statusLabel: document.getElementById("status-label")!,
  viewSetup: document.getElementById("view-setup")!,
  viewOffline: document.getElementById("view-offline")!,
  viewMain: document.getElementById("view-main")!,
  setupText: document.getElementById("setup-text")!,
  offlineText: document.getElementById("offline-text")!,
  btnOpenSettings: document.getElementById("btn-open-settings") as HTMLButtonElement,
  btnOpenSettingsLabel: document.getElementById("btn-open-settings-label")!,
  btnRetry: document.getElementById("btn-retry") as HTMLButtonElement,
  btnAddPage: document.getElementById("btn-add-page") as HTMLButtonElement,
  btnAddPageLabel: document.getElementById("btn-add-page-label")!,
  btnSync: document.getElementById("btn-sync") as HTMLButtonElement,
  btnSyncLabel: document.getElementById("btn-sync-label")!,
  btnSettings: document.getElementById("btn-settings") as HTMLButtonElement,
  btnSettingsLabel: document.getElementById("btn-settings-label")!,
  actionFeedback: document.getElementById("action-feedback")!,
  lastSync: document.getElementById("last-sync")!,
  lastSyncTitle: document.getElementById("last-sync-title")!,
  lastSyncStats: document.getElementById("last-sync-stats")!,
  lastSyncTime: document.getElementById("last-sync-time")!,
};

applyDocumentLocale("popupTitle");

let transient: "checking" | "syncing" | null = null;
let baseStatus: PopupStatus = "not_configured";

function currentStatus(): PopupStatus {
  return withTransientPopupStatus(baseStatus, transient);
}

function showView(view: "setup" | "offline" | "main"): void {
  els.viewSetup.hidden = view !== "setup";
  els.viewOffline.hidden = view !== "offline";
  els.viewMain.hidden = view !== "main";

  // Clear stale offline copy whenever that panel is not active.
  if (view !== "offline") {
    els.offlineText.textContent = "";
  }
}

function setPopupStatus(status: PopupStatus): void {
  baseStatus = status;
  const visible = currentStatus();
  const label = t(statusMessageKey(visible));
  const tone = statusTone(visible);

  els.statusLabel.textContent = label;
  els.statusBadge.classList.remove("tone-ok", "tone-bad", "tone-busy", "tone-neutral");
  els.statusBadge.classList.add(`tone-${tone}`);
  els.statusBadge.setAttribute("aria-label", t("statusAriaLabel", label));

  let viewStatus: PopupStatus = visible;
  if (visible === "checking") {
    if (
      baseStatus === "unavailable" ||
      baseStatus === "unauthorized" ||
      baseStatus === "not_configured"
    ) {
      viewStatus = baseStatus;
    } else {
      viewStatus = "connected";
    }
  }
  showView(popupViewForStatus(viewStatus));
}

function setTransient(next: "checking" | "syncing" | null): void {
  transient = next;
  setPopupStatus(baseStatus);
}

function setFeedback(message: string, kind: "ok" | "error" | "info"): void {
  els.actionFeedback.hidden = !message;
  els.actionFeedback.textContent = message;
  els.actionFeedback.classList.toggle("ok", kind === "ok");
  els.actionFeedback.classList.toggle("error", kind === "error");
}

function renderLastSync(result: SyncResult | null): void {
  if (!result) {
    els.lastSync.hidden = true;
    return;
  }

  els.lastSync.hidden = false;
  els.lastSyncTitle.textContent = t("lastSyncTitle");
  els.lastSyncStats.replaceChildren();

  const lines: string[] = [t("statScanned", formatNumber(result.scanned))];
  if (result.alreadyImported > 0) {
    lines.push(t("statAlreadyImported", formatNumber(result.alreadyImported)));
  }
  if (result.imported > 0) {
    lines.push(t("statImported", formatNumber(result.imported)));
  }
  if (result.failed > 0) {
    lines.push(t("statFailed", formatNumber(result.failed)));
  }

  for (const line of lines) {
    const li = document.createElement("li");
    li.textContent = line;
    els.lastSyncStats.appendChild(li);
  }

  els.lastSyncTime.textContent = formatRelativeSyncTime(result.timestamp);
}

function applyStaticLabels(): void {
  els.setupText.textContent = t("setupText");
  els.btnOpenSettingsLabel.textContent = t("openSettings");
  els.btnRetry.textContent = t("retryConnection");
  els.btnAddPageLabel.textContent = t("addCurrentPage");
  els.btnSyncLabel.textContent = t("syncNow");
  els.btnSettingsLabel.textContent = t("settings");
}

function offlineMessageForStatus(status: PopupStatus, error?: unknown): string {
  if (status === "unauthorized") {
    return t("errorAuthFailed");
  }
  if (error) {
    return t(apiErrorToMessageKey(error));
  }
  return t("offlineText");
}

async function render(): Promise<void> {
  applyStaticLabels();
  setFeedback("", "info");
  const settings = await getSettings();
  const derived = deriveBasePopupStatus(settings);
  setPopupStatus(derived);
  await updateToolbarIconFromSettings(settings).catch(() => undefined);

  if (derived === "not_configured") {
    return;
  }

  renderLastSync(settings.lastSyncResult);

  if (derived === "unavailable" || derived === "unauthorized") {
    els.offlineText.textContent = offlineMessageForStatus(derived);
  }

  setTransient("checking");
  const connected = await refreshConnectionStatus();
  const refreshed = await getSettings();
  const next = deriveBasePopupStatus(refreshed);
  setTransient(null);
  setPopupStatus(next);
  await updateToolbarIconFromSettings(refreshed).catch(() => undefined);

  if (connected || next === "connected") {
    els.offlineText.textContent = "";
    setFeedback("", "info");
    return;
  }

  if (next === "unavailable" || next === "unauthorized") {
    els.offlineText.textContent = offlineMessageForStatus(next);
  }
}

function describeSyncResult(result: SyncResult): string {
  const parts = [
    t("syncDone"),
    t("syncScanned", formatNumber(result.scanned)),
  ];

  if (result.imported === 0 && result.failed === 0) {
    parts.push(t("syncAlreadyAll", formatNumber(result.alreadyImported)));
    parts.push(t("syncNoNew"));
  } else {
    if (result.alreadyImported > 0) {
      parts.push(t("syncAlready", formatNumber(result.alreadyImported)));
    }
    if (result.imported > 0) {
      parts.push(t("syncImported", formatNumber(result.imported)));
    }
    if (result.failed > 0) {
      parts.push(t("syncFailed", formatNumber(result.failed)));
    }
  }

  parts.push(formatDuration(result.durationMs));
  return parts.join("\n");
}

els.btnOpenSettings.addEventListener("click", () => {
  void openOptionsPage();
});
els.btnSettings.addEventListener("click", () => {
  void openOptionsPage();
});

els.btnRetry.addEventListener("click", () => {
  void (async () => {
    els.btnRetry.disabled = true;
    els.btnRetry.textContent = t("checkingConnection");
    setTransient("checking");
    try {
      await testConnection();
      els.offlineText.textContent = "";
      await render();
    } catch (error) {
      const settings = await getSettings();
      const next = deriveBasePopupStatus(settings);
      setTransient(null);
      setPopupStatus(next);
      els.offlineText.textContent = offlineMessageForStatus(next, error);
      await updateToolbarIconFromSettings(settings).catch(() => undefined);
    } finally {
      els.btnRetry.disabled = false;
      els.btnRetry.textContent = t("retryConnection");
    }
  })();
});

els.btnSync.addEventListener("click", () => {
  void (async () => {
    els.btnSync.disabled = true;
    els.btnAddPage.disabled = true;
    els.btnSyncLabel.textContent = t("syncing");
    setFeedback("", "info");
    setTransient("syncing");
    try {
      const result = await runManualSync();
      setFeedback(describeSyncResult(result), result.failed > 0 ? "error" : "ok");
      renderLastSync(result);
      setTransient(null);
      setPopupStatus("connected");
      els.offlineText.textContent = "";
      const settings = await getSettings();
      await updateToolbarIconFromSettings(settings).catch(() => undefined);
    } catch (error) {
      setFeedback(t(apiErrorToMessageKey(error)), "error");
      const settings = await getSettings();
      setTransient(null);
      if (error instanceof ApiError && error.code === "not_configured") {
        setPopupStatus("not_configured");
      } else {
        const next = deriveBasePopupStatus(settings);
        setPopupStatus(next);
        if (popupViewForStatus(next) === "offline") {
          els.offlineText.textContent = offlineMessageForStatus(next, error);
        }
      }
      await updateToolbarIconFromSettings(settings).catch(() => undefined);
    } finally {
      els.btnSync.disabled = false;
      els.btnAddPage.disabled = false;
      els.btnSyncLabel.textContent = t("syncNow");
    }
  })();
});

els.btnAddPage.addEventListener("click", () => {
  void (async () => {
    els.btnAddPage.disabled = true;
    els.btnSync.disabled = true;
    els.btnAddPageLabel.textContent = t("addingPage");
    setFeedback("", "info");
    try {
      const tab = await getActiveTab();
      const url = tab?.url ?? "";
      const title = tab?.title || url;

      if (!canSendUrlToStart(url)) {
        throw new ApiError("unsupported_url", "Unsupported URL");
      }

      const result = await addCurrentPage({ title, url });
      setFeedback(
        result.status === "already_exists" ? t("pageAlreadyExists") : t("pageAdded"),
        "ok",
      );
      setPopupStatus("connected");
      els.offlineText.textContent = "";
      const settings = await getSettings();
      await updateToolbarIconFromSettings(settings).catch(() => undefined);
    } catch (error) {
      setFeedback(t(apiErrorToMessageKey(error)), "error");
      if (error instanceof ApiError && error.code === "auth_failed") {
        setPopupStatus("unauthorized");
      } else if (
        error instanceof ApiError &&
        (error.code === "unreachable" ||
          error.code === "network" ||
          error.code === "timeout")
      ) {
        setPopupStatus("unavailable");
      }
      const settings = await getSettings();
      await updateToolbarIconFromSettings(settings).catch(() => undefined);
    } finally {
      els.btnAddPage.disabled = false;
      els.btnSync.disabled = false;
      els.btnAddPageLabel.textContent = t("addCurrentPage");
    }
  })();
});

void render().catch((error) => {
  console.error("Popup render failed", {
    error: error instanceof Error ? error.message : String(error),
  });
});
