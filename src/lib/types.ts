/** Every money movement is an Entry. `kind` says what sort of movement it is. */
export type EntryKind =
  | 'expense' // day-to-day living spend
  | 'income' // salary, reimbursements, paybacks received
  | 'investment' // money put into MF / stocks / gold / ETFs ...
  | 'savings' // chit funds, RDs, other committed savings
  | 'emi' // loan repayments
  | 'lending' // money lent to someone
  | 'borrowing' // money borrowed from someone
  | 'other'; // anything else from a fixed-payments block (gifts etc.)

export const ENTRY_KINDS: { kind: EntryKind; label: string }[] = [
  { kind: 'expense', label: 'Expense' },
  { kind: 'income', label: 'Income' },
  { kind: 'investment', label: 'Investment' },
  { kind: 'savings', label: 'Savings' },
  { kind: 'emi', label: 'EMI / loan' },
  { kind: 'lending', label: 'Lent' },
  { kind: 'borrowing', label: 'Borrowed' },
  { kind: 'other', label: 'Other' },
];

export interface Entry {
  id: string;
  /** ISO date, YYYY-MM-DD. Imported monthly totals use the 1st of the month. */
  date: string;
  kind: EntryKind;
  /** Standard category for expenses; asset class for investments; free text otherwise. */
  category: string;
  /** What it was: "petrol", "Mutual fund", "Home Loan" ... */
  label: string;
  amount: number;
  note?: string;
  source: 'manual' | 'import';
  /** For imported rows: where it came from, e.g. "Oct-2025!D14" and the original group label. */
  sourceRef?: string;
  sourceCategory?: string;
}

/** A bank / cash balance at a point in time. */
export interface BalanceSnapshot {
  id: string;
  date: string;
  account: string;
  amount: number;
  source: 'manual' | 'import';
}

/** A current holding, for net worth. Values are what the user enters. */
export interface Holding {
  id: string;
  name: string;
  assetClass: string;
  invested: number;
  currentValue: number;
  updated: string;
}

export interface Liability {
  id: string;
  name: string;
  amount: number;
  updated: string;
}

export interface AppData {
  version: 1;
  currency: string;
  entries: Entry[];
  balances: BalanceSnapshot[];
  holdings: Holding[];
  liabilities: Liability[];
}
