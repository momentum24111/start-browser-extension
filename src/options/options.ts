import { apiErrorToMessageKey, testConnection } from "../shared/api.js";
import { originPatternFromUrl, requestHostPermission } from "../shared/browser.js";
import { updateToolbarIconFromSettings } from "../shared/icons.js";
import { applyDocumentLocale, t } from "../shared/i18n.js";
import { clampDeleteDelaySeconds } from "../shared/status.js";
import { getSettings, updateSettings } from "../shared/storage.js";
import { DEFAULT_SETTINGS, DELETE_DELAY_MAX, DELETE_DELAY_MIN } from "../shared/types.js";
import { normalizeBaseUrl } from "../shared/url.js";

const els = {
  subtitle: document.getElementById("subtitle")!,
  connectionTitle: document.getElementById("connection-title")!,
  syncTitle: document.getElementById("sync-title")!,
  labelStartUrl: document.getElementById("label-start-url")!,
  labelApiToken: document.getElementById("label-api-token")!,
  labelAutomaticSync: document.getElementById("label-automatic-sync")!,
  labelDeleteBehavior: document.getElementById("label-delete-behavior")!,
  labelKeep: document.getElementById("label-keep")!,
  labelDelete: document.getElementById("label-delete")!,
  deleteHint: document.getElementById("delete-hint")!,
  deleteDelayField: document.getElementById("delete-delay-field")!,
  labelDeleteDelay: document.getElementById("label-delete-delay")!,
  deleteDelay: document.getElementById("delete-delay") as HTMLInputElement,
  deleteDelayHint: document.getElementById("delete-delay-hint")!,
  startUrl: document.getElementById("start-url") as HTMLInputElement,
  apiToken: document.getElementById("api-token") as HTMLInputElement,
  toggleToken: document.getElementById("toggle-token") as HTMLButtonElement,
  btnTest: document.getElementById("btn-test") as HTMLButtonElement,
  connectionStatus: document.getElementById("connection-status")!,
  automaticSync: document.getElementById("automatic-sync") as HTMLInputElement,
  keepBookmarks: document.getElementById("keep-bookmarks") as HTMLInputElement,
  deleteBookmarks: document.getElementById("delete-bookmarks") as HTMLInputElement,
  btnSave: document.getElementById("btn-save") as HTMLButtonElement,
  saveStatus: document.getElementById("save-status")!,
  installationId: document.getElementById("installation-id")!,
};

function applyLabels(): void {
  applyDocumentLocale("optionsTitle");
  els.subtitle.textContent = t("optionsSubtitle");
  els.connectionTitle.textContent = t("connectionSection");
  els.syncTitle.textContent = t("syncSection");
  els.labelStartUrl.textContent = t("startUrlLabel");
  els.labelApiToken.textContent = t("apiTokenLabel");
  els.labelAutomaticSync.textContent = t("automaticSyncLabel");
  els.labelDeleteBehavior.textContent = t("deleteBehaviorLabel");
  els.labelKeep.textContent = t("keepBookmarks");
  els.labelDelete.textContent = t("deleteBookmarks");
  els.deleteHint.textContent = t("deleteHint");
  els.labelDeleteDelay.textContent = t("deleteDelayLabel");
  els.deleteDelayHint.textContent = t("deleteDelayHint");
  els.toggleToken.textContent = t("showToken");
  els.btnTest.textContent = t("testConnection");
  els.btnSave.textContent = t("saveSettings");
  els.startUrl.placeholder = t("startUrlPlaceholder");
  els.deleteDelay.min = String(DELETE_DELAY_MIN);
  els.deleteDelay.max = String(DELETE_DELAY_MAX);
}

function setConnectionMessage(message: string, kind: "ok" | "error" | ""): void {
  els.connectionStatus.textContent = message;
  els.connectionStatus.classList.toggle("ok", kind === "ok");
  els.connectionStatus.classList.toggle("error", kind === "error");
}

function setSaveStatus(message: string, kind: "ok" | "error" | ""): void {
  els.saveStatus.textContent = message;
  els.saveStatus.classList.toggle("ok", kind === "ok");
  els.saveStatus.classList.toggle("error", kind === "error");
}

function updateDeleteFields(): void {
  const deleting = els.deleteBookmarks.checked;
  els.deleteHint.hidden = !deleting;
  els.deleteDelayField.hidden = !deleting;
}

async function load(): Promise<void> {
  applyLabels();
  const settings = await getSettings();
  els.startUrl.value = settings.startUrl;
  els.apiToken.value = settings.apiToken;
  els.automaticSync.checked = settings.automaticSync;
  els.keepBookmarks.checked = !settings.deleteAfterImport;
  els.deleteBookmarks.checked = settings.deleteAfterImport;
  els.deleteDelay.value = String(settings.deleteDelaySeconds);
  els.installationId.textContent = t("installationIdLabel", settings.installationId);
  updateDeleteFields();
  await updateToolbarIconFromSettings(settings).catch(() => undefined);

  if (settings.connectionStatus === "connected") {
    setConnectionMessage(t("connected"), "ok");
  } else if (settings.connectionStatus === "unauthorized") {
    setConnectionMessage(t("errorAuthFailed"), "error");
  } else if (settings.connectionStatus === "unavailable") {
    setConnectionMessage(t("connectionFailed"), "error");
  }
}

els.toggleToken.addEventListener("click", () => {
  const showing = els.apiToken.type === "text";
  els.apiToken.type = showing ? "password" : "text";
  els.toggleToken.textContent = showing ? t("showToken") : t("hideToken");
});

els.keepBookmarks.addEventListener("change", updateDeleteFields);
els.deleteBookmarks.addEventListener("change", updateDeleteFields);

els.btnSave.addEventListener("click", () => {
  void (async () => {
    els.btnSave.disabled = true;
    setSaveStatus("", "");
    try {
      const startUrl = normalizeBaseUrl(els.startUrl.value);
      const apiToken = els.apiToken.value.trim();
      const pattern = originPatternFromUrl(startUrl);
      const delayRaw = Number(els.deleteDelay.value);
      const deleteDelaySeconds = clampDeleteDelaySeconds(delayRaw);

      if (els.deleteBookmarks.checked && deleteDelaySeconds === null) {
        setSaveStatus(t("deleteDelayInvalid"), "error");
        return;
      }

      if (startUrl && pattern) {
        const granted = await requestHostPermission(pattern);
        if (!granted) {
          setSaveStatus(t("hostPermissionDenied"), "error");
          return;
        }
      }

      const settings = await updateSettings({
        startUrl,
        apiToken,
        automaticSync: els.automaticSync.checked,
        deleteAfterImport: els.deleteBookmarks.checked,
        deleteDelaySeconds:
          deleteDelaySeconds ?? DEFAULT_SETTINGS.deleteDelaySeconds,
      });

      els.startUrl.value = startUrl;
      els.deleteDelay.value = String(settings.deleteDelaySeconds);
      setSaveStatus(t("settingsSaved"), "ok");
    } catch (error) {
      console.error("Saving settings failed", {
        error: error instanceof Error ? error.message : String(error),
      });
      setSaveStatus(t("errorUnknown"), "error");
    } finally {
      els.btnSave.disabled = false;
    }
  })();
});

els.btnTest.addEventListener("click", () => {
  void (async () => {
    els.btnTest.disabled = true;
    els.btnTest.textContent = t("checkingConnection");
    setConnectionMessage("", "");
    try {
      const startUrl = normalizeBaseUrl(els.startUrl.value);
      const apiToken = els.apiToken.value.trim();
      const pattern = originPatternFromUrl(startUrl);

      await updateSettings({ startUrl, apiToken });
      if (startUrl && pattern) {
        const granted = await requestHostPermission(pattern);
        if (!granted) {
          setConnectionMessage(t("hostPermissionDenied"), "error");
          return;
        }
      }

      await testConnection();
      setConnectionMessage(t("connected"), "ok");
      const settings = await getSettings();
      await updateToolbarIconFromSettings(settings).catch(() => undefined);
    } catch (error) {
      setConnectionMessage(t(apiErrorToMessageKey(error)), "error");
      const settings = await getSettings();
      await updateToolbarIconFromSettings(settings).catch(() => undefined);
    } finally {
      els.btnTest.disabled = false;
      els.btnTest.textContent = t("testConnection");
    }
  })();
});

void load().catch((error) => {
  console.error("Options load failed", {
    error: error instanceof Error ? error.message : String(error),
  });
});
