import { getBrowserApi } from "../shared/browser.js";
import {
  ensurePendingDeleteAlarm,
  processDuePendingDeletes,
} from "../shared/deletes.js";
import { updateToolbarIconFromSettings } from "../shared/icons.js";
import { ensureInstallationId, getSettings } from "../shared/storage.js";
import {
  processNewBookmark,
  processPendingQueue,
} from "../shared/sync.js";
import {
  PENDING_DELETE_ALARM,
  QUEUE_RETRY_ALARM,
  QUEUE_RETRY_MINUTES,
} from "../shared/types.js";

async function init(): Promise<void> {
  await ensureInstallationId();
  scheduleQueueRetry();
  const settings = await getSettings();
  await updateToolbarIconFromSettings(settings).catch(() => undefined);
  await processDuePendingDeletes().catch((error) => {
    console.error("Initial pending delete processing failed", {
      error: error instanceof Error ? error.message : String(error),
    });
  });
  await ensurePendingDeleteAlarm().catch(() => undefined);
  await processPendingQueue().catch((error) => {
    console.error("Initial queue processing failed", {
      error: error instanceof Error ? error.message : String(error),
    });
  });
}

function scheduleQueueRetry(): void {
  const api = getBrowserApi();
  api.alarms.create(QUEUE_RETRY_ALARM, {
    periodInMinutes: QUEUE_RETRY_MINUTES,
  });
}

function registerListeners(): void {
  const api = getBrowserApi();

  api.runtime.onInstalled.addListener(() => {
    void init();
  });

  api.runtime.onStartup.addListener(() => {
    void init();
  });

  api.bookmarks.onCreated.addListener((id, bookmark) => {
    void (async () => {
      const settings = await getSettings();
      if (!settings.automaticSync) {
        return;
      }
      await processNewBookmark({
        id,
        title: bookmark.title,
        url: bookmark.url,
      });
    })().catch((error) => {
      console.error("Bookmark created handler failed", {
        browserBookmarkId: id,
        error: error instanceof Error ? error.message : String(error),
      });
    });
  });

  api.alarms.onAlarm.addListener((alarm) => {
    if (alarm.name === QUEUE_RETRY_ALARM) {
      void processPendingQueue().catch((error) => {
        console.error("Queue retry failed", {
          error: error instanceof Error ? error.message : String(error),
        });
      });
      return;
    }
    if (alarm.name === PENDING_DELETE_ALARM) {
      void processDuePendingDeletes().catch((error) => {
        console.error("Pending delete alarm failed", {
          error: error instanceof Error ? error.message : String(error),
        });
      });
    }
  });

  api.storage.onChanged.addListener((changes, area) => {
    if (area !== "local") {
      return;
    }
    if (changes.connectionStatus || changes.startUrl || changes.apiToken) {
      void getSettings()
        .then((settings) => updateToolbarIconFromSettings(settings))
        .catch(() => undefined);
    }
  });
}

registerListeners();
void init();
