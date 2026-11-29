import type { PendingQueueItem } from "./types.js";

/** Upsert a queue item; prevents duplicate entries for the same browserBookmarkId. */
export function upsertQueueItem(
  queue: PendingQueueItem[],
  item: Omit<PendingQueueItem, "attempts" | "createdAt"> &
    Partial<Pick<PendingQueueItem, "attempts" | "createdAt">>,
): PendingQueueItem[] {
  const existingIndex = queue.findIndex(
    (entry) => entry.browserBookmarkId === item.browserBookmarkId,
  );

  if (existingIndex === -1) {
    return [
      ...queue,
      {
        type: "browser_bookmark",
        browserBookmarkId: item.browserBookmarkId,
        title: item.title,
        url: item.url,
        createdAt: item.createdAt ?? new Date().toISOString(),
        attempts: item.attempts ?? 1,
        lastAttemptAt: item.lastAttemptAt,
      },
    ];
  }

  const existing = queue[existingIndex];
  const next = [...queue];
  next[existingIndex] = {
    ...existing,
    title: item.title,
    url: item.url,
    attempts: item.attempts ?? existing.attempts + 1,
    lastAttemptAt: item.lastAttemptAt ?? new Date().toISOString(),
  };
  return next;
}

export function removeQueueItem(
  queue: PendingQueueItem[],
  browserBookmarkId: string,
): PendingQueueItem[] {
  return queue.filter((item) => item.browserBookmarkId !== browserBookmarkId);
}

export function hasQueueItem(
  queue: PendingQueueItem[],
  browserBookmarkId: string,
): boolean {
  return queue.some((item) => item.browserBookmarkId === browserBookmarkId);
}
