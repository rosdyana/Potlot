import { storage } from '#imports';
import type { ProviderId } from './keys';

export interface HistoryEntry {
  id: string;
  timestamp: number;
  providerId: ProviderId;
  modelId: string;
  actionType: 'quick-action' | 'chat';
  actionName?: string;
  inputExcerpt: string;
  output: string;
}

const MAX_HISTORY_ENTRIES = 100;

export const potlotHistory = storage.defineItem<HistoryEntry[]>(
  'local:potlot.history',
  { fallback: [] }
);

export async function getHistory(): Promise<HistoryEntry[]> {
  return potlotHistory.getValue();
}

export async function addHistoryEntry(
  entry: Omit<HistoryEntry, 'id' | 'timestamp'>
): Promise<HistoryEntry> {
  const history = await potlotHistory.getValue();
  const newEntry: HistoryEntry = {
    ...entry,
    id: crypto.randomUUID(),
    timestamp: Date.now(),
  };

  const updated = [newEntry, ...history].slice(0, MAX_HISTORY_ENTRIES);
  await potlotHistory.setValue(updated);
  return newEntry;
}

export async function clearHistory(): Promise<void> {
  await potlotHistory.setValue([]);
}

export async function deleteHistoryEntry(id: string): Promise<void> {
  const history = await potlotHistory.getValue();
  await potlotHistory.setValue(history.filter((e) => e.id !== id));
}
