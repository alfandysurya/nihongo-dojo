// Background sync: push outbox -> push_rows(), pull seq > cursor - 500, merge(), generations.
export type SyncStatus = 'off' | 'synced' | 'syncing' | 'offline' | 'signin';
/** Starts listeners (open, visibility hidden, online, every 5 min). Idempotent. */
export function startSync(): void { throw new Error('TODO') }
export async function syncNow(): Promise<void> { throw new Error('TODO') }
export function useSyncStatus(): { status: SyncStatus; lastSyncedAt: number | null } { throw new Error('TODO') }
