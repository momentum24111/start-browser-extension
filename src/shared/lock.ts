/** Simple async mutex to avoid overlapping sync/import work. */

let locked = false;
const waiters: Array<() => void> = [];

export async function withSyncLock<T>(fn: () => Promise<T>): Promise<T> {
  await acquire();
  try {
    return await fn();
  } finally {
    release();
  }
}

function acquire(): Promise<void> {
  if (!locked) {
    locked = true;
    return Promise.resolve();
  }
  return new Promise((resolve) => {
    waiters.push(resolve);
  });
}

function release(): void {
  const next = waiters.shift();
  if (next) {
    next();
  } else {
    locked = false;
  }
}

export function resetSyncLockForTests(): void {
  locked = false;
  waiters.length = 0;
}
