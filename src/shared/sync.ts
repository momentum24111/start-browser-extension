import {
  importBookmark,
  isSuccessfulImportStatus,
  syncBookmarks,
  testConnection,
} from "./api.js";
import {
  flattenBookmarks,
  getBrowserApi,
  isBookmarkNode,
} from "./browser.js";
import { scheduleConfirmedDeletes } from "./deletes.js";
import { withSyncLock } from "./lock.js";
import { removeQueueItem, upsertQueueItem } from "./queue.js";
import {
  getPendingQueue,
  getSettings,
  setConnectionStatus,
  setLastSyncResult,
  setPendingQueue,
} from "./storage.js";
import { connectionStatusFromError } from "./status.js";
import type {
  BatchResultItem,
  BrowserBookmark,
  PendingQueueItem,
  SyncResult,
} from "./types.js";
import { ApiError } from "./types.js";
import { canSendUrlToStart } from "./url.js";

export function successfulBatchStatuses(
  results: BatchResultItem[] | undefined,
): string[] {
  if (!results) {
    return [];
  }
  return results
    .filter((item) => isSuccessfulImportStatus(item.status))
    .map((item) => item.browserBookmarkId);
}

export async function processNewBookmark(node: {
  id: string;
  title?: string;
  url?: string;
}): Promise<"imported" | "queued" | "skipped"> {
  if (!node.url || !isBookmarkNode(node as chrome.bookmarks.BookmarkTreeNode)) {
    return "skipped";
  }
  if (!canSendUrlToStart(node.url)) {
    return "skipped";
  }

  const settings = await getSettings();
  if (!settings.automaticSync) {
    return "skipped";
  }
  if (!settings.startUrl || !settings.apiToken) {
    return "skipped";
  }

  return withSyncLock(async () => {
    const bookmark: BrowserBookmark = {
      browserBookmarkId: String(node.id),
      title: node.title || node.url!,
      url: node.url!,
    };

    try {
      const result = await importBookmark(bookmark);
      if (isSuccessfulImportStatus(result.status)) {
        await scheduleConfirmedDeletes(
          [bookmark.browserBookmarkId],
          settings.deleteAfterImport,
          settings.deleteDelaySeconds,
        );
        const queue = await getPendingQueue();
        await setPendingQueue(removeQueueItem(queue, bookmark.browserBookmarkId));
        await setConnectionStatus("connected");
        return "imported";
      }
      await enqueueFailed(bookmark);
      return "queued";
    } catch (error) {
      console.error("Automatic bookmark import failed", {
        browserBookmarkId: bookmark.browserBookmarkId,
        code: error instanceof ApiError ? error.code : "unknown",
      });
      await enqueueFailed(bookmark);
      if (error instanceof ApiError) {
        await setConnectionStatus(connectionStatusFromError(error));
      } else {
        await setConnectionStatus("unavailable");
      }
      return "queued";
    }
  });
}

async function enqueueFailed(bookmark: BrowserBookmark): Promise<void> {
  const queue = await getPendingQueue();
  const next = upsertQueueItem(queue, {
    type: "browser_bookmark",
    browserBookmarkId: bookmark.browserBookmarkId,
    title: bookmark.title,
    url: bookmark.url,
    lastAttemptAt: new Date().toISOString(),
  });
  await setPendingQueue(next);
}

export async function processPendingQueue(): Promise<void> {
  const settings = await getSettings();
  if (!settings.startUrl || !settings.apiToken) {
    return;
  }

  await withSyncLock(async () => {
    const queue = await getPendingQueue();
    if (queue.length === 0) {
      return;
    }

    const remaining: PendingQueueItem[] = [];

    for (const item of queue) {
      try {
        const result = await importBookmark({
          browserBookmarkId: item.browserBookmarkId,
          title: item.title,
          url: item.url,
        });
        if (isSuccessfulImportStatus(result.status)) {
          await scheduleConfirmedDeletes(
            [item.browserBookmarkId],
            settings.deleteAfterImport,
            settings.deleteDelaySeconds,
          );
          await setConnectionStatus("connected");
          continue;
        }
        remaining.push({
          ...item,
          attempts: item.attempts + 1,
          lastAttemptAt: new Date().toISOString(),
        });
      } catch {
        remaining.push({
          ...item,
          attempts: item.attempts + 1,
          lastAttemptAt: new Date().toISOString(),
        });
      }
    }

    await setPendingQueue(remaining);
  });
}

export async function runManualSync(): Promise<SyncResult> {
  return withSyncLock(async () => {
    const settings = await getSettings();
    if (!settings.startUrl || !settings.apiToken) {
      throw new ApiError("not_configured", "Extension is not configured");
    }

    const started = Date.now();
    const api = getBrowserApi();
    const tree = await api.bookmarks.getTree();
    const flat = flattenBookmarks(tree).filter((b) => canSendUrlToStart(b.url));
    const bookmarks: BrowserBookmark[] = flat.map((b) => ({
      browserBookmarkId: b.id,
      title: b.title,
      url: b.url,
    }));

    const response = await syncBookmarks(bookmarks);
    const clientDuration = Date.now() - started;
    const durationMs =
      typeof response.durationMs === "number" ? response.durationMs : clientDuration;

    const result: SyncResult = {
      timestamp: new Date().toISOString(),
      scanned: response.scanned,
      alreadyImported: response.alreadyImported,
      imported: response.imported,
      failed: response.failed,
      durationMs,
    };

    await setLastSyncResult(result);
    await setConnectionStatus("connected");

    const confirmedIds = successfulBatchStatuses(response.results);
    if (confirmedIds.length > 0) {
      let queue = await getPendingQueue();
      for (const id of confirmedIds) {
        queue = removeQueueItem(queue, id);
      }
      await setPendingQueue(queue);
      await scheduleConfirmedDeletes(
        confirmedIds,
        settings.deleteAfterImport,
        settings.deleteDelaySeconds,
      );
    }

    return result;
  });
}

export async function refreshConnectionStatus(): Promise<boolean> {
  try {
    await testConnection();
    return true;
  } catch {
    return false;
  }
}
