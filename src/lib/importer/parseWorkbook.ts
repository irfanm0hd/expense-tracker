/**
 * Importer for free-form monthly expense workbooks.
 *
 * The sheets this was built for are not tables: every month is a hand-laid-out
 * block whose rows and side panels move around from month to month. So nothing
 * here relies on fixed cell addresses. Instead we look for *labels* ("Expenses",
 * "Total living expense", "Reason / Amount / Nature", "Investment",
 * "received salary", "Account" ...) and read the values next to them.
 *
 * The parser works on a plain grid of cell values so it can be unit tested
 * without any Excel library; see `readXlsx.ts` for the file → grid step.
 */
import { mapAssetClass, mapExpenseCategory } from '../categories';
import type { BalanceSnapshot, Entry, EntryKind, Holding, Liability } from '../types';

export type Cell = string | number | Date | null;
export interface Grid {
  name: string;
  /** rows[r][c], 0-based */
  rows: Cell[][];
}

export interface MonthReport {
  sheet: string;
  month: string; // YYYY-MM
  livingTotalComputed: number;
  livingTotalInSheet: number | null;
  counts: Record<EntryKind, number>;
  warnings: string[];
}

export interface ImportResult {
  entries: Entry[];
  balances: BalanceSnapshot[];
  holdings: Holding[];
  liabilities: Liability[];
  months: MonthReport[];
  skippedSheets: { sheet: string; reason: string }[];
}

// ---------------------------------------------------------------- helpers

const MONTHS: Record<string, number> = {
  jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12,
};

/** "Aug-2024", "NOVember-2024", "Sept-2025", "OCtober 2026", "Novemeber-2026" → "YYYY-MM". */
export function monthFromSheetName(name: string): string | null {
  const m = name.trim().match(/^([a-z]+)[\s\-_.]*'?(\d{4}|\d{2})$/i);
  if (!m) return null;
  const mon = MONTHS[m[1].slice(0, 3).toLowerCase()];
  if (!mon) return null;
  const year = m[2].length === 2 ? 2000 + Number(m[2]) : Number(m[2]);
  return `${year}-${String(mon).padStart(2, '0')}`;
}

const text = (v: Cell): string => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim() : '');
const num = (v: Cell): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const round2 = (n: number) => Math.round(n * 100) / 100;

function colName(c: number): string {
  let s = '';
  for (let n = c + 1; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + ((n - 1) % 26)) + s;
  return s;
}
const ref = (sheet: string, r: number, c: number) => `${sheet}!${colName(c)}${r + 1}`;

class G {
  constructor(readonly g: Grid) {}
  get name() {
    return this.g.name;
  }
  get height() {
    return this.g.rows.length;
  }
  width(r: number) {
    return this.g.rows[r]?.length ?? 0;
  }
  at(r: number, c: number): Cell {
    return this.g.rows[r]?.[c] ?? null;
  }
  t(r: number, c: number) {
    return text(this.at(r, c));
  }
  n(r: number, c: number) {
    return num(this.at(r, c));
  }
  /** All cells whose text matches. */
  find(re: RegExp, minCol = 0): [number, number][] {
    const out: [number, number][] = [];
    for (let r = 0; r < this.height; r++)
      for (let c = minCol; c < this.width(r); c++) if (re.test(this.t(r, c))) out.push([r, c]);
    return out;
  }
  /** First number in the same row, within `span` columns to the right. */
  numRight(r: number, c: number, span = 3): [number, number] | null {
    for (let k = c + 1; k <= c + span; k++) {
      const v = this.n(r, k);
      if (v !== null) return [v, k];
      if (this.t(r, k) && k > c + 1) break;
    }
    return null;
  }
}

const emptyCounts = (): Record<EntryKind, number> => ({
  expense: 0, income: 0, investment: 0, savings: 0, emi: 0, lending: 0, borrowing: 0, other: 0,
});

// ---------------------------------------------------------------- monthly sheet

const BLOCK_STOP = /^(total|sum|repeat|investments?|borrowings?|lendings?|one ?time payments?|home ?renovation|expenses|account|reason)\b/i;

function classifyFixed(label: string): EntryKind {
  const l = label.toLowerCase();
  if (/chit|chity|kury|kuri|rd\b|recurring|ppf|savings/.test(l)) return 'savings';
  if (/loan|emi|bill|lap\b|repay/.test(l)) return 'emi';
  return 'other';
}

function natureToKind(nature: string, label: string): EntryKind {
  const n = nature.toLowerCase();
  if (/saving/.test(n)) return 'savings';
  if (/emi|loan/.test(n)) return 'emi';
  if (/invest/.test(n)) return 'investment';
  if (/lend/.test(n)) return 'lending';
  if (/borrow/.test(n)) return 'borrowing';
  if (!n) return classifyFixed(label);
  return 'other';
}

export function parseMonthlySheet(grid: Grid): { entries: Entry[]; balances: BalanceSnapshot[]; report: MonthReport } | null {
  const month = monthFromSheetName(grid.name);
  if (!month) return null;
  const s = new G(grid);
  const sheet = grid.name;
  const date = `${month}-01`;
  const entries: Entry[] = [];
  const balances: BalanceSnapshot[] = [];
  const warnings: string[] = [];
  const counts = emptyCounts();
  const seenIds = new Set<string>();

  const add = (e: Omit<Entry, 'id' | 'date' | 'source'>, r: number, c: number) => {
    const id = `imp:${ref(sheet, r, c)}`;
    if (seenIds.has(id)) return;
    seenIds.add(id);
    entries.push({ id, date, source: 'import', ...e, amount: round2(e.amount) });
    counts[e.kind]++;
  };

  // ---- 1. Living expenses: the A–D block under an "Expenses" header
  let headerRow = -1;
  for (let r = 0; r < Math.min(s.height, 15); r++) if (/^expenses?$/i.test(s.t(r, 0))) { headerRow = r; break; }
  let livingComputed = 0;
  let livingInSheet: number | null = null;
  if (headerRow < 0) {
    warnings.push('No "Expenses" header found in column A; living expenses not imported.');
  } else {
    const perDayFormat = /per ?day/i.test(s.t(headerRow, 2));
    let group = '';
    let endRow = s.height;
    for (let r = headerRow + 1; r < s.height; r++) {
      const a = s.t(r, 0);
      if (/^total/i.test(a)) {
        endRow = r;
        break;
      }
    }
    for (let r = headerRow + 1; r < endRow; r++) {
      const a = s.t(r, 0);
      if (a) group = a;
      const amount = s.n(r, 3);
      if (amount === null || amount === 0) continue;
      const b = s.t(r, 1);
      const cText = s.t(r, 2);
      let item = b || cText || group || 'Unlabelled';
      let note: string | undefined = b && cText ? cText : undefined;
      if (perDayFormat && b) {
        // Old layout: the month amount sits on the group's first row and the rows
        // below carry only per-day figures. Then the amount is the whole group.
        let k = r + 1;
        let groupTotal = false;
        while (k < endRow && !s.t(k, 0) && s.n(k, 3) === null && (s.t(k, 1) || s.n(k, 2) !== null)) {
          groupTotal = true;
          k++;
        }
        if (groupTotal) {
          note = `Whole "${group}" group (${item} and others)`;
          item = group;
        }
      }
      add(
        {
          kind: 'expense',
          category: mapExpenseCategory(group, item === group ? '' : item),
          label: item,
          amount,
          note,
          sourceRef: ref(sheet, r, 3),
          sourceCategory: group || undefined,
        },
        r,
        3,
      );
      livingComputed += amount;
    }
    if (endRow < s.height) {
      // Prefer the explicit "Total living expense" row; old sheets just say "Total".
      livingInSheet = s.n(endRow, 3);
    }
  }

  // ---- 2. Fixed / committed payments
  const reasonHeaders = s.find(/^reason$/i).filter(([r, c]) => /amount/i.test(s.t(r, c + 1)));
  if (reasonHeaders.length) {
    // New layout (Mar-2026 on): Reason | Amount | Nature | Remarks
    const [hr, hc] = reasonHeaders[0];
    let blanks = 0;
    for (let r = hr + 1; r < s.height && blanks < 3; r++) {
      const label = s.t(r, hc);
      if (/^total/i.test(label)) break;
      if (!label) { blanks++; continue; }
      blanks = 0;
      const amount = s.n(r, hc + 1);
      if (!amount) continue;
      const nature = s.t(r, hc + 2).replace(/['’]/g, '');
      const kind = natureToKind(nature, label);
      if (kind === 'borrowing') continue; // borrowings are left out, see the old-layout note below
      const remark = s.t(r, hc + 3);
      add(
        {
          kind,
          category: kind === 'investment' ? mapAssetClass(`${label} ${remark}`) : nature || kindLabel(kind),
          label,
          amount,
          note: remark || undefined,
          sourceRef: ref(sheet, r, hc + 1),
        },
        r,
        hc + 1,
      );
    }
  } else {
    // Old layout: side blocks headed "Repeat", "Investment", "Borrowings", "Lendings".
    const readBlock = (re: RegExp, kindOf: (label: string) => EntryKind, category: (label: string) => string) => {
      for (const [hr, hc] of s.find(re, 4)) {
        if (s.n(hr, hc + 1) !== null) continue; // a "lendings 49854" summary line, not a block
        let blanks = 0;
        for (let r = hr + 1; r < s.height && blanks < 3; r++) {
          const label = s.t(r, hc);
          if (!label) {
            if (s.n(r, hc + 1) !== null) blanks = 0; else blanks++;
            continue;
          }
          if (BLOCK_STOP.test(label)) break;
          blanks = 0;
          const amount = s.n(r, hc + 1);
          if (!amount) continue;
          const kind = kindOf(label);
          add({ kind, category: category(label), label, amount, sourceRef: ref(sheet, r, hc + 1) }, r, hc + 1);
        }
      }
    };
    readBlock(/^repeat$/i, classifyFixed, (l) => kindLabel(classifyFixed(l)));
    readBlock(/^investments?$/i, () => 'investment', mapAssetClass);
    // "Borrowings" side blocks are deliberately not imported: in these sheets they mix
    // money borrowed and money lent, and the owner asked to leave them out.
    readBlock(/^lendings?$/i, () => 'lending', () => 'Lent');
    if (!s.find(/^repeat$/i, 4).length && !s.find(/^investments?$/i, 4).length)
      warnings.push('No fixed-payment or investment block found.');
  }

  // ---- 3. Income: "received salary" (any spelling) plus the lines just above it
  const salaryCells = s.find(/sal+e?r+[iy]e?|salary/i, 4);
  if (salaryCells.length) {
    const [sr, sc] = salaryCells[0];
    const sal = s.numRight(sr, sc);
    let itemised = 0;
    if (sal && sal[0]) {
      add({ kind: 'income', category: 'Salary', label: 'Salary', amount: sal[0], sourceRef: ref(sheet, sr, sal[1]) }, sr, sal[1]);
      itemised += sal[0];
    }
    // lines above the salary row in the same column (reimbursements, bonus, paybacks)
    let blanks = 0;
    for (let r = sr - 1; r >= 0 && blanks < 2; r--) {
      const label = s.t(r, sc);
      const v = s.n(r, sc + 1);
      if (!label) { blanks++; continue; }
      if (BLOCK_STOP.test(label) && !/reimb|reamb|remb/i.test(label)) break;
      blanks = 0;
      if (!v) continue;
      const cat = /bonus/i.test(label) ? 'Bonus' : /reimb|reamb|remb/i.test(label) ? 'Reimbursement' : 'Paid back to me';
      add({ kind: 'income', category: cat, label, amount: v, sourceRef: ref(sheet, r, sc + 1) }, r, sc + 1);
      itemised += v;
    }
    // reconcile with the "total" just below, if there is one
    for (let r = sr + 1; r <= sr + 2; r++) {
      if (/^(total|sum)$/i.test(s.t(r, sc))) {
        const tot = s.numRight(r, sc);
        if (tot && tot[0] - itemised > 1) {
          add(
            { kind: 'income', category: 'Other receipts', label: 'Other money received', amount: tot[0] - itemised,
              note: 'Difference between the income total and the itemised lines', sourceRef: ref(sheet, r, tot[1]) },
            r,
            tot[1],
          );
        }
        break;
      }
    }
  } else {
    warnings.push('No salary line found.');
  }

  // ---- 4. Account balances: "Account | Amount | Date"
  for (const [hr, hc] of s.find(/^account$/i, 4)) {
    if (!/amount/i.test(s.t(hr, hc + 1))) continue;
    for (let r = hr + 1; r < s.height; r++) {
      const label = s.t(r, hc);
      if (!label || /updated/i.test(label)) break;
      const amount = s.n(r, hc + 1);
      if (amount === null) continue;
      const d = s.at(r, hc + 2);
      balances.push({
        id: `imp:${ref(sheet, r, hc + 1)}`,
        date: d instanceof Date ? d.toISOString().slice(0, 10) : date,
        account: label.replace(/\s*balance$/i, ''),
        amount: round2(amount),
        source: 'import',
      });
    }
  }

  if (livingInSheet !== null && Math.abs(livingInSheet - livingComputed) > 1) {
    warnings.push(
      `Sum of imported living expenses (${Math.round(livingComputed)}) differs from the sheet's total row (${Math.round(livingInSheet)}). ` +
        'The total row may include extra items or a stale formula.',
    );
  }

  return {
    entries,
    balances,
    report: {
      sheet,
      month,
      livingTotalComputed: round2(livingComputed),
      livingTotalInSheet: livingInSheet === null ? null : round2(livingInSheet),
      counts,
      warnings,
    },
  };
}

export function kindLabel(kind: EntryKind): string {
  return {
    expense: 'Expense', income: 'Income', investment: 'Investment', savings: 'Savings',
    emi: 'EMI / loan', lending: 'Lent', borrowing: 'Borrowed', other: 'Other',
  }[kind];
}

// ---------------------------------------------------------------- summary sheet

/** "Summary sheet": assets by type, borrowings (liabilities), lendings (receivables). */
export function parseSummarySheet(grid: Grid, today: string): { holdings: Holding[]; liabilities: Liability[] } {
  const s = new G(grid);
  const holdings: Holding[] = [];
  const liabilities: Liability[] = [];
  const readList = (re: RegExp, onRow: (label: string, v: number, r: number, c: number) => void) => {
    const hit = s.find(re)[0];
    if (!hit) return;
    const [hr, hc] = hit;
    for (let r = hr + 1; r < s.height; r++) {
      const label = s.t(r, hc);
      if (/^total/i.test(label)) break;
      const v = s.n(r, hc + 1);
      if (label && v) onRow(label, round2(v), r, hc + 1);
    }
  };
  readList(/^investments?$/i, (label, v, r, c) =>
    holdings.push({ id: `imp:${ref(grid.name, r, c)}`, name: label, assetClass: summaryAssetClass(label), invested: v, currentValue: v, updated: today }),
  );
  readList(/^lendings?$/i, (label, v, r, c) =>
    holdings.push({ id: `imp:${ref(grid.name, r, c)}`, name: `Lent to ${label}`, assetClass: 'Money lent', invested: v, currentValue: v, updated: today }),
  );
  readList(/^borrowings?$/i, (label, v, r, c) =>
    liabilities.push({ id: `imp:${ref(grid.name, r, c)}`, name: label, amount: v, updated: today }),
  );
  return { holdings, liabilities };
}

function summaryAssetClass(label: string): string {
  const l = label.toLowerCase();
  if (/epf|ppf|pf\b|nps/.test(l)) return 'Retirement (EPF/PPF)';
  if (/deposit/.test(l)) return 'Deposits';
  if (/cash|emergency/.test(l)) return 'Cash';
  return mapAssetClass(label);
}

// ---------------------------------------------------------------- workbook

export function parseWorkbook(grids: Grid[], today = new Date().toISOString().slice(0, 10)): ImportResult {
  const result: ImportResult = { entries: [], balances: [], holdings: [], liabilities: [], months: [], skippedSheets: [] };
  for (const g of grids) {
    if (/summary/i.test(g.name)) {
      const { holdings, liabilities } = parseSummarySheet(g, today);
      result.holdings.push(...holdings);
      result.liabilities.push(...liabilities);
      continue;
    }
    const parsed = parseMonthlySheet(g);
    if (!parsed) {
      result.skippedSheets.push({ sheet: g.name, reason: 'Not a monthly sheet (name is not a month and year)' });
      continue;
    }
    result.entries.push(...parsed.entries);
    result.balances.push(...parsed.balances);
    result.months.push(parsed.report);
  }
  result.months.sort((a, b) => a.month.localeCompare(b.month));
  return result;
}
