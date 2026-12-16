import { describe, expect, it } from 'vitest';
import { monthFromSheetName, parseMonthlySheet, parseSummarySheet, parseWorkbook, type Cell, type Grid } from './parseWorkbook';
import { mapExpenseCategory } from '../categories';

/** Build a grid from { "A1": value } cell maps, so tests read like the spreadsheet. */
function grid(name: string, cells: Record<string, Cell>): Grid {
  const rows: Cell[][] = [];
  for (const [addr, v] of Object.entries(cells)) {
    const m = addr.match(/^([A-Z]+)(\d+)$/)!;
    const c = [...m[1]].reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0) - 1;
    const r = Number(m[2]) - 1;
    (rows[r] ??= [])[c] = v;
  }
  for (let i = 0; i < rows.length; i++) rows[i] = Array.from(rows[i] ?? [], (x) => x ?? null);
  return { name, rows };
}

describe('monthFromSheetName', () => {
  it.each([
    ['Aug-2024', '2024-08'],
    ['sep-2024', '2024-09'],
    ['NOVember-2024', '2024-11'],
    ['Sept-2025', '2025-09'],
    ['OCtober 2026', '2026-10'],
    ['Novemeber-2026', '2026-11'],
    ['December 2026', '2026-12'],
  ])('%s → %s', (name, month) => expect(monthFromSheetName(name)).toBe(month));

  it('rejects non-month sheets', () => {
    expect(monthFromSheetName('Summary sheet')).toBeNull();
    expect(monthFromSheetName(' equity investment P&L')).toBeNull();
  });
});

describe('mapExpenseCategory', () => {
  it.each([
    ['ROOM rent', '', 'Rent'],
    ['food', 'lunch', 'Lunch at work'],
    ['food', 'juice', 'Refreshments'],
    ['food', 'chicken', 'Groceries'],
    ['Transportation', 'petrol', 'Transportation'],
    ['ENTERTAINMENT', 'netflix', 'Subscription services'],
    ['homeies', 'father', 'Family support'],
    ['home visit', 'petrol', 'Transportation'],
    ['Health & well being', 'GYM', 'Health and wellness'],
    ['Dress and garments', 'laundry', 'Laundry'],
    ['movie', '', 'Entertainment'],
    ['something odd', '', 'Miscellaneous'],
  ])('%s / %s → %s', (g, i, cat) => expect(mapExpenseCategory(g, i)).toBe(cat));
});

describe('parseMonthlySheet: new layout', () => {
  const sheet = grid('March-2026', {
    A1: 'Expenses', B1: 'mode', C1: 'remark', D1: 'Amount per month',
    A2: 'ROOM rent', D2: 12000,
    A3: 'Transportation', B3: 'petrol', D3: 2500,
    G3: 'Reason', H3: 'Amount', I3: 'Nature', J3: 'Remarks',
    B4: 'train', D4: 300, G4: 'Chit fund', H4: 5000, I4: 'Savings',
    A5: 'food', B5: 'lunch', D5: 1000, G5: 'Home Loan', H5: 8000, I5: 'EMI',
    B6: 'egg', G6: 'Mutual fund', I6: 'Investment',
    C7: 'office chai', D7: 30, G7: 'Stock', H7: 6000, I7: 'Investment', J7: 'XYZ Ltd',
    G8: 'Friend A', H8: 7000, I8: "LENDING'",
    G9: 'Total', H9: 25449,
    A10: 'Total living expense per month', D10: 15830,
    A11: 'Total expenses', D11: 99999,
    H20: 'Reambursment', I20: 1413,
    H21: 'Friend B',
    H22: 'received sallery', I22: 90000,
    H23: 'total', I23: 91413,
    H26: 'Account', I26: 'Amount', J26: 'Date',
    H27: 'Bank A', I27: 141, J27: new Date('2026-03-23T00:00:00Z'),
    H28: 'Bank B Balance', I28: 40000,
  });
  const res = parseMonthlySheet(sheet)!;
  const by = (kind: string) => res.entries.filter((e) => e.kind === kind);

  it('reads living expenses down to the total row and matches it', () => {
    expect(by('expense').map((e) => [e.label, e.amount])).toEqual([
      ['ROOM rent', 12000], ['petrol', 2500], ['train', 300], ['lunch', 1000], ['office chai', 30],
    ]);
    expect(res.report.livingTotalComputed).toBe(15830);
    expect(res.report.livingTotalInSheet).toBe(15830);
    expect(res.report.warnings).toEqual([]);
  });

  it('keeps the group label and maps to standard categories', () => {
    const chai = by('expense').find((e) => e.label === 'office chai')!;
    expect(chai.sourceCategory).toBe('food');
    expect(chai.category).toBe('Refreshments');
    expect(chai.sourceRef).toBe('March-2026!D7');
  });

  it('reads the Reason/Amount/Nature block using the Nature column', () => {
    expect(by('savings').map((e) => e.label)).toEqual(['Chit fund']);
    expect(by('emi').map((e) => e.label)).toEqual(['Home Loan']);
    expect(by('investment').map((e) => [e.label, e.category, e.note])).toEqual([['Stock', 'Stocks', 'XYZ Ltd']]);
    expect(by('lending').map((e) => e.amount)).toEqual([7000]);
  });

  it('reads salary and the income lines above it', () => {
    expect(by('income').map((e) => [e.category, e.amount])).toEqual([
      ['Salary', 90000],
      ['Reimbursement', 1413],
    ]);
  });

  it('reads bank balances', () => {
    expect(res.balances.map((b) => [b.account, b.amount, b.date])).toEqual([
      ['Bank A', 141, '2026-03-23'],
      ['Bank B', 40000, '2026-03-01'],
    ]);
  });
});

describe('parseMonthlySheet: old layout', () => {
  const sheet = grid('Aug-2024', {
    A2: 'Expenses', B2: 'mode', C2: 'amount per day', D2: 'Amount per month',
    A3: 'ROOM rent', D3: 12000,
    A4: 'food', B4: 'BF', C4: 35, D4: 7000,
    B5: 'Lunch', C5: 126,
    B6: 'groceries', C6: 4552,
    A7: 'hospital', B7: 'clinic', D7: 717,
    A8: 'Total', D8: 19717,
    G2: 'Repeat', I2: 'Investment', K2: 'Borrowings',
    G3: 'Chit fund', H3: 1000, I3: 'Mutual fund', J3: 5000,
    G4: 'HOME LOAN', H4: 8000, I4: 'Stock', J4: 7000, K4: 'Friend C', L4: 5000,
    I5: 'GOLD',
    K9: 'Sallery recived ', M9: 50000,
  });
  const res = parseMonthlySheet(sheet)!;

  it('treats a per-day group amount as the whole group', () => {
    const food = res.entries.find((e) => e.sourceRef === 'Aug-2024!D4')!;
    expect(food.label).toBe('food');
    expect(food.note).toMatch(/Whole "food" group/);
    expect(res.report.livingTotalComputed).toBe(19717);
  });

  it('reads Repeat / Investment / Borrowings side blocks', () => {
    const pick = (k: string) => res.entries.filter((e) => e.kind === k).map((e) => [e.label, e.amount]);
    expect(pick('savings')).toEqual([['Chit fund', 1000]]);
    expect(pick('emi')).toEqual([['HOME LOAN', 8000]]);
    expect(pick('investment')).toEqual([['Mutual fund', 5000], ['Stock', 7000]]);
    expect(pick('borrowing')).toEqual([['Friend C', 5000]]);
    expect(pick('income')).toEqual([['Salary', 50000]]);
  });

  it('flags a total row that does not match', () => {
    const r = parseMonthlySheet(grid('Jan-2025', { A1: 'Expenses', A2: 'rent', D2: 100, A3: 'Total', D3: 150 }))!;
    expect(r.report.warnings.some((w) => /differs/.test(w))).toBe(true);
  });
});

describe('parseSummarySheet / parseWorkbook', () => {
  const summary = grid('Summary sheet', {
    A1: 'Investment', G1: 'Borrowings', H1: 'Amount', J1: 'lendings', K1: 'Amount',
    A2: 'Stock', B2: 1000, G2: 'Car loan', H2: 50000, J2: 'Friend D', K2: 4000,
    A3: 'EPF', B3: 2000, G3: 'Total', H3: 50000, J3: 'Total', K3: 4000,
    A4: 'Total', B4: 3000,
  });

  it('reads assets, lendings and liabilities', () => {
    const { holdings, liabilities } = parseSummarySheet(summary, '2026-12-16');
    expect(holdings.map((h) => [h.name, h.assetClass, h.currentValue])).toEqual([
      ['Stock', 'Stocks', 1000],
      ['EPF', 'Retirement (EPF/PPF)', 2000],
      ['Lent to Friend D', 'Money lent', 4000],
    ]);
    expect(liabilities.map((l) => [l.name, l.amount])).toEqual([['Car loan', 50000]]);
  });

  it('skips sheets that are not months and gives stable ids', () => {
    const month = grid('OCT-2025', { A1: 'Expenses', A2: 'rent', D2: 100, A3: 'Total living expense per month', D3: 100 });
    const a = parseWorkbook([month, summary, grid('Upcoming financial plan', {})]);
    const b = parseWorkbook([month]);
    expect(a.skippedSheets.map((s) => s.sheet)).toEqual(['Upcoming financial plan']);
    expect(a.entries.map((e) => e.id)).toEqual(b.entries.map((e) => e.id));
    expect(a.entries[0].id).toBe('imp:OCT-2025!D2');
  });
});
