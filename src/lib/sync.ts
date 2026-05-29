import NetInfo from '@react-native-community/netinfo';
import { pendingStorage, progressStorage, tokenStorage } from './storage';
import { progressApi } from './api';
import type { WordProgress } from '../types';

// ─── Merge conflict rule: take the newer updated_at ──────────────────────────

function mergeRecord(local: WordProgress, remote: WordProgress): WordProgress {
  return local.updated_at >= remote.updated_at ? local : remote;
}

// ─── Upload pending records ───────────────────────────────────────────────────

export async function uploadPending(): Promise<boolean> {
  // Don't upload if not logged in (guest mode)
  const token = await tokenStorage.get();
  if (!token) return false;

  const pending = await pendingStorage.getAll();
  if (pending.length === 0) return true;

  const res = await progressApi.sync(pending);
  if (res.ok) {
    await pendingStorage.clear();
    return true;
  }
  return false;
}

// ─── Sync all local data after login/register (guest → user upgrade) ──────────

export async function syncAfterLogin(_token: string): Promise<void> {
  // Step 1: Upload all locally accumulated pending records
  await uploadPending();
  // Step 2: Pull server records and merge with local
  await fullSync();
}

// ─── Full sync (new device or next-day open) ─────────────────────────────────

export async function fullSync(): Promise<void> {
  // Step 1: Upload local pending first
  await uploadPending();

  // Step 2: Pull all records from server
  const res = await progressApi.getAll();
  if (!res.ok) return;

  const remoteRecords = res.data.records;

  // Step 3-4: Merge with local, take newer updated_at
  const localMap = await progressStorage.getAll();
  for (const remote of remoteRecords) {
    const local = localMap[remote.word_id];
    localMap[remote.word_id] = local ? mergeRecord(local, remote) : remote;
  }

  // Step 5: Write back
  await progressStorage.setAll(localMap);
}

// ─── Save progress after rating + queue for sync ─────────────────────────────

export async function saveAndQueueProgress(record: WordProgress): Promise<void> {
  // Always write to local first
  await progressStorage.upsert(record);
  // Queue for sync
  await pendingStorage.add(record);

  // Eagerly trigger sync in background if currently online
  const online = await isOnline();
  if (online) {
    uploadPending().catch(() => {});
  }
}

// ─── Network-aware sync trigger ───────────────────────────────────────────────

let syncUnsubscribe: (() => void) | null = null;

export function startNetworkSyncListener(): void {
  if (syncUnsubscribe) return;

  let wasConnected: boolean | null = null;

  syncUnsubscribe = NetInfo.addEventListener(async (state) => {
    const isConnected = state.isConnected ?? false;

    // Trigger sync when network goes from disconnected → connected
    if (wasConnected === false && isConnected) {
      const hasPending = await pendingStorage.hasData();
      if (hasPending) {
        uploadPending().catch(() => {}); // Silent — no error toast
      }
    }

    wasConnected = isConnected;
  });
}

export function stopNetworkSyncListener(): void {
  syncUnsubscribe?.();
  syncUnsubscribe = null;
}

// ─── Check connectivity ───────────────────────────────────────────────────────

export async function isOnline(): Promise<boolean> {
  // On web, NetInfo is unreliable — use the browser's native navigator.onLine
  if (typeof navigator !== 'undefined' && typeof window !== 'undefined') {
    return navigator.onLine;
  }
  // On native, use NetInfo
  const state = await NetInfo.fetch();
  return state.isConnected ?? false;
}
