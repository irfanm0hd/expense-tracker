import type { Entry, EntryKind } from './types';
import { monthKey } from './format';

export interface MonthRow {
  month: string;
  expense: number;
  income: number;
  investment: number;
  savings: number;
  emi: number;
  lending: number;
  borrowing: number;
  other: number;
}

const zero = (month: string): MonthRow => ({ month, expense: 0, income: 0, investment: 0, savings: 0, emi: 0, lending: 0, borrowing: 0, other: 0 });

/** Totals per month per kind, with every month between first and last filled in. */
export function byMonth(entries: Entry[]): MonthRow[] {
  const map = new Map<string, MonthRow>();
  for (const e of entries) {
    const k = monthKey(e.date);
    const row = map.get(k) ?? zero(k);
    row[e.kind as EntryKind] += e.amount;
    map.set(k, row);
  }
  const keys = [...map.keys()].sort();
  if (!keys.length) return [];
  const out: MonthRow[] = [];
  let [y, m] = keys[0].split('-').map(Number);
  const last = keys[keys.length - 1];
  for (;;) {
    const k = `${y}-${String(m).padStart(2, '0')}`;
    out.push(map.get(k) ?? zero(k));
    if (k >= last) break;
    m++;
    if (m > 12) { m = 1; y++; }
  }
  return out;
}

export function sumBy<T>(xs: T[], key: (x: T) => string, val: (x: T) => number): { key: string; value: number }[] {
  const map = new Map<string, number>();
  for (const x of xs) map.set(key(x), (map.get(key(x)) ?? 0) + val(x));
  return [...map.entries()].map(([k, v]) => ({ key: k, value: v })).sort((a, b) => b.value - a.value);
}

export function inRange(e: Entry, from: string, to: string) {
  const k = monthKey(e.date);
  return k >= from && k <= to;
}
