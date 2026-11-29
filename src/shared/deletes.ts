import { getBrowserApi } from "./browser.js";
import {
  getPendingDeletes,
  getSettings,
  setPendingDeletes,
} from "./storage.js";
import type { PendingDeleteItem } from "./types.js";
import { PENDING_DELETE_ALARM } from "./types.js";

/** Schedule confirmed browser bookmark deletions after optional delay. */
export async function scheduleConfirmedDeletes(
  browserBookmarkIds: string[],
  deleteAfterImport: boolean,
  deleteDelaySeconds: number,
): Promise<void> {
  if (!deleteAfterImport || browserBookmarkIds.length === 0) {
    return;
  }

  const uniqueIds = [...new Set(browserBookmarkIds.map(String))];
  if (deleteDelaySeconds <= 0) {
    await removeBookmarksNow(uniqueIds);
    return;
  }

  const deleteAt = new Date(Date.now() + deleteDelaySeconds * 1000).toISOString();
  let pending = await getPendingDeletes();
  for (const id of uniqueIds) {
    pending = pending.filter((item) => item.browserBookmarkId !== id);
    pending.push({ browserBookmarkId: id, deleteAt });
  }
  await setPendingDeletes(pending);
  scheduleLocalTimeout(deleteDelaySeconds * 1000);
  await ensurePendingDeleteAlarm();
}

async function removeBookmarksNow(browserBookmarkIds: string[]): Promise<void> {
  const api = getBrowserApi();
  for (const id of browserBookmarkIds) {
    try {
      await api.bookmarks.remove(id);
    } catch (error) {
      console.error("Failed to remove browser bookmark after import", {
        browserBookmarkId: id,
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }
}

function scheduleLocalTimeout(delayMs: number): void {
  // Keep SW alive briefly for short delays; persisted pendingDeletes + alarm are the backup.
  setTimeout(() => {
    void (async () => {
      try {
        getBrowserApi();
      } catch {
        return;
      }
      await processDuePendingDeletes();
    })().catch((error) => {
      console.error("Pending delete timeout processing failed", {
        error: error instanceof Error ? error.message : String(error),
      });
    });
  }, Math.max(0, delayMs));
}

export async function ensurePendingDeleteAlarm(): Promise<void> {
  const pending = await getPendingDeletes();
  const api = getBrowserApi();
  if (pending.length === 0) {
    await api.alarms.clear(PENDING_DELETE_ALARM);
    return;
  }

  const soonest = pending
    .map((item) => new Date(item.deleteAt).getTime())
    .filter((t) => !Number.isNaN(t))
    .sort((a, b) => a - b)[0];

  if (!soonest) {
    return;
  }

  // Chrome may clamp short alarms; still useful as a backup for overdue items.
  api.alarms.create(PENDING_DELETE_ALARM, {
    when: Math.max(Date.now() + 1000, soonest),
  });
}

export async function processDuePendingDeletes(now = Date.now()): Promise<string[]> {
  const pending = await getPendingDeletes();
  if (pending.length === 0) {
    return [];
  }

  const due: PendingDeleteItem[] = [];
  const remaining: PendingDeleteItem[] = [];
  for (const item of pending) {
    const at = new Date(item.deleteAt).getTime();
    if (!Number.isNaN(at) && at <= now) {
      due.push(item);
    } else {
      remaining.push(item);
    }
  }

  if (due.length > 0) {
    await removeBookmarksNow(due.map((item) => item.browserBookmarkId));
  }
  await setPendingDeletes(remaining);
  await ensurePendingDeleteAlarm();
  return due.map((item) => item.browserBookmarkId);
}

export async function syncPendingDeleteScheduleFromSettings(): Promise<void> {
  const settings = await getSettings();
  if (!settings.deleteAfterImport && settings.pendingDeletes.length > 0) {
    await setPendingDeletes([]);
    await getBrowserApi().alarms.clear(PENDING_DELETE_ALARM);
    return;
  }
  await processDuePendingDeletes();
}
