import { useSyncExternalStore } from 'react';
import type { AppData, BalanceSnapshot, Entry, Holding, Liability } from './types';
import type { ImportResult } from './importer/parseWorkbook';

/**
 * All data lives in this browser's localStorage. Nothing is sent anywhere.
 * Use Settings → Export backup to move data between devices.
 */
const KEY = 'money-tracker:v1';

const empty = (): AppData => ({ version: 1, currency: 'INR', entries: [], balances: [], holdings: [], liabilities: [] });

function load(): AppData {
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(KEY) : null;
    if (!raw) return empty();
    const parsed = JSON.parse(raw) as AppData;
    return { ...empty(), ...parsed };
  } catch {
    return empty();
  }
}

let state: AppData = load();
const listeners = new Set<() => void>();

function set(next: AppData) {
  state = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch (e) {
    console.error('Could not save data', e);
  }
  listeners.forEach((l) => l());
}

export function useData(): AppData {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => state,
  );
}

export const newId = () => (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`);

export const actions = {
  upsertEntry(e: Entry) {
    const i = state.entries.findIndex((x) => x.id === e.id);
    const entries = [...state.entries];
    if (i >= 0) entries[i] = e;
    else entries.push(e);
    set({ ...state, entries });
  },
  deleteEntry(id: string) {
    set({ ...state, entries: state.entries.filter((e) => e.id !== id) });
  },
  upsertHolding(h: Holding) {
    const others = state.holdings.filter((x) => x.id !== h.id);
    set({ ...state, holdings: [...others, h] });
  },
  deleteHolding(id: string) {
    set({ ...state, holdings: state.holdings.filter((h) => h.id !== id) });
  },
  upsertLiability(l: Liability) {
    const others = state.liabilities.filter((x) => x.id !== l.id);
    set({ ...state, liabilities: [...others, l] });
  },
  deleteLiability(id: string) {
    set({ ...state, liabilities: state.liabilities.filter((h) => h.id !== id) });
  },
  addBalance(b: BalanceSnapshot) {
    set({ ...state, balances: [...state.balances, b] });
  },
  /**
   * Apply an import. Previously imported rows are replaced (so re-importing an
   * updated workbook doesn't duplicate anything); manual entries are kept.
   */
  applyImport(res: ImportResult, opts: { holdings: boolean }) {
    const keep = <T extends { id: string }>(xs: T[]) => xs.filter((x) => !x.id.startsWith('imp:'));
    set({
      ...state,
      entries: [...keep(state.entries), ...res.entries],
      balances: [...keep(state.balances), ...res.balances],
      holdings: opts.holdings ? [...keep(state.holdings), ...res.holdings] : state.holdings,
      liabilities: opts.holdings ? [...keep(state.liabilities), ...res.liabilities] : state.liabilities,
    });
  },
  replaceAll(data: AppData) {
    set({ ...empty(), ...data });
  },
  clearAll() {
    set(empty());
  },
};

export function exportJson(): string {
  return JSON.stringify(state, null, 2);
}
