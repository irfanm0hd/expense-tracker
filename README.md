# Money Tracker

A personal expense and investment tracker that runs entirely in your browser.
Track day-to-day spending, EMIs, savings, investments, money you lend,
and net worth, and start from the spreadsheet you already keep.

**Your data never leaves your device.** It is stored in the browser's
localStorage. Use *Settings → Download backup* to keep a copy or move it to
another device. No account, no server.

## Features

- **Dashboard:** average and latest monthly living spend, income, invested +
  saved, savings rate, a monthly "where the money went" chart (living
  expenses, EMIs, savings, investments against income), spend by category and
  the biggest items. 3 / 6 / 12 month or all-time views.
- **Transactions:** add, edit, delete, filter by month, type, category, search.
- **Investments:** monthly contributions by asset class, totals for chits /
  savings, EMIs and money lent by person.
- **Net worth:** assets (with current value), liabilities and latest bank
  balances.
- **Excel import** of a free-form monthly workbook (see below), with a preview
  and a check of every month against the sheet's own total row.

## Run it

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # importer unit tests
npm run build      # static site in dist/, can be hosted anywhere (e.g. GitHub Pages)
```

## Excel import

The importer is built for hand-made monthly sheets where layout drifts from
month to month, so it finds values by **label**, not by cell address:

| What | How it's found |
|---|---|
| Month | Sheet name: `Aug-2024`, `sep-2024`, `NOVember-2024`, `Sept-2025`, `OCtober 2026` … |
| Living expenses | Block under an `Expenses` header in column A: group in A, item in B (or C), monthly amount in D, until the `Total…` row |
| Fixed payments (new layout) | `Reason \| Amount \| Nature \| Remarks` block; Nature = Savings / EMI / Investment / Lending (Borrowing rows are skipped) |
| Fixed payments (old layout) | Side blocks headed `Repeat`, `Investment`, `Lendings` (`Borrowings` blocks are skipped on purpose) |
| Income | Any `received salary` cell (spelling-tolerant), the lines above it (reimbursement, bonus, paid back), reconciled with the `total` below |
| Bank balances | `Account \| Amount \| Date` block |
| Assets & liabilities | A sheet named `Summary…`: `Investment`, `Borrowings`, `lendings` lists |

Expense items are mapped to a standard category list (the 16 categories from
the Oct-2025 sheet plus Rent and Family support). The original group label and
source cell are kept on every imported row, so nothing is lost and every number
can be traced back. Re-importing an updated workbook replaces the earlier import
and keeps anything added by hand.

To dry-run the importer on a file from the command line:

```bash
npx tsx scripts/import-check.ts path/to/workbook.xlsx          # per-month summary
npx tsx scripts/import-check.ts path/to/workbook.xlsx --dump 2025-10   # rows for one month
```

Spreadsheets (`*.xlsx`, `*.csv`) are git-ignored so personal data is never committed.

## Stack

React 18 + TypeScript, Vite, Recharts, ExcelJS (loaded only on the Import page), Vitest.
