/**
 * Dry-run the importer against a local workbook and print what it found.
 * Usage: npx tsx scripts/import-check.ts path/to/file.xlsx
 * (The workbook itself is never committed; *.xlsx is git-ignored.)
 */
import { readFileSync } from 'node:fs';
import { readXlsx } from '../src/lib/importer/readXlsx';
import { parseWorkbook } from '../src/lib/importer/parseWorkbook';

const file = process.argv[2];
if (!file) throw new Error('Pass the path to an .xlsx file');
const buf = readFileSync(file);
const grids = await readXlsx(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
const res = parseWorkbook(grids);
for (const m of res.months) {
  const c = m.counts;
  console.log(
    `${m.month} ${m.sheet.padEnd(16)} living=${String(Math.round(m.livingTotalComputed)).padStart(7)} sheet=${String(m.livingTotalInSheet === null ? '-' : Math.round(m.livingTotalInSheet)).padStart(7)} ` +
      `exp=${c.expense} inc=${c.income} inv=${c.investment} sav=${c.savings} emi=${c.emi} lend=${c.lending} borr=${c.borrowing} oth=${c.other}`,
  );
  for (const w of m.warnings) console.log('    ! ' + w);
}
console.log('skipped:', res.skippedSheets.map((s) => s.sheet).join(', '));
console.log('holdings:', res.holdings.length, 'liabilities:', res.liabilities.length, 'balances:', res.balances.length);
if (process.argv[3] === '--dump') for (const e of res.entries) if (!process.argv[4] || e.date.startsWith(process.argv[4])) console.log(e.date, e.kind.padEnd(10), e.category.padEnd(22), e.label.padEnd(28), e.amount, `[${e.sourceCategory ?? ''}]`, e.sourceRef);
