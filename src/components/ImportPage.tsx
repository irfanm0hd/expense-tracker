import { Fragment, useState } from 'react';
import type { AppData } from '../lib/types';
import { parseWorkbook, type ImportResult } from '../lib/importer/parseWorkbook';
import { readXlsx } from '../lib/importer/readXlsx';
import { actions } from '../lib/store';
import { money, monthLabel } from '../lib/format';

export default function ImportPage({ data, onDone }: { data: AppData; onDone: () => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ImportResult | null>(null);
  const [fileName, setFileName] = useState('');
  const [withHoldings, setWithHoldings] = useState(true);

  const onFile = async (f: File | undefined) => {
    if (!f) return;
    setBusy(true);
    setError(null);
    setResult(null);
    setFileName(f.name);
    try {
      const grids = await readXlsx(await f.arrayBuffer());
      setResult(parseWorkbook(grids));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  const previouslyImported = data.entries.filter((e) => e.source === 'import').length;

  return (
    <>
      <div className="card">
        <h2>Import an Excel workbook</h2>
        <p className="muted small">
          The file is read inside your browser and never uploaded. Each sheet named like a month (e.g. "Oct-2025", "OCtober 2026")
          is read as one month: living expenses from the Expenses block, fixed payments, investments, borrowings, salary and
          bank balances from the side blocks. A sheet named "Summary" fills in your assets and liabilities.
        </p>
        <input type="file" accept=".xlsx" onChange={(e) => onFile(e.target.files?.[0])} disabled={busy} />
        {busy && <p>Reading {fileName}…</p>}
        {error && <p className="warn">Could not read the file: {error}</p>}
      </div>

      {result && (
        <div className="card">
          <div className="row spread">
            <h2 style={{ margin: 0 }}>Preview: {fileName}</h2>
            <div className="row">
              {(result.holdings.length > 0 || result.liabilities.length > 0) && (
                <label className="small">
                  <input type="checkbox" checked={withHoldings} onChange={(e) => setWithHoldings(e.target.checked)} /> Also import{' '}
                  {result.holdings.length} assets and {result.liabilities.length} liabilities from the summary sheet
                </label>
              )}
              <button
                className="btn primary"
                onClick={() => {
                  actions.applyImport(result, { holdings: withHoldings });
                  onDone();
                }}
              >
                Import {result.entries.length} rows
              </button>
            </div>
          </div>
          {previouslyImported > 0 && (
            <p className="warn">This replaces the {previouslyImported} rows from your last import. Rows you added by hand are kept.</p>
          )}
          <table className="small" style={{ marginTop: 10 }}>
            <thead>
              <tr>
                <th>Month</th>
                <th>Sheet</th>
                <th className="num">Living spend</th>
                <th className="num">Sheet's total row</th>
                <th className="num">Expense rows</th>
                <th className="num">Income</th>
                <th className="num">Invest</th>
                <th className="num">Savings / EMI</th>
                <th className="num">Lent / borrowed</th>
              </tr>
            </thead>
            <tbody>
              {result.months.map((m) => (
                <Fragment key={m.sheet}>
                  <tr>
                    <td>{monthLabel(m.month)}</td>
                    <td className="muted">{m.sheet}</td>
                    <td className="num">{money(m.livingTotalComputed)}</td>
                    <td className="num">{m.livingTotalInSheet === null ? '–' : money(m.livingTotalInSheet)}</td>
                    <td className="num">{m.counts.expense}</td>
                    <td className="num">{m.counts.income}</td>
                    <td className="num">{m.counts.investment}</td>
                    <td className="num">{m.counts.savings + m.counts.emi}</td>
                    <td className="num">{m.counts.lending + m.counts.borrowing}</td>
                  </tr>
                  {m.warnings.length > 0 && (
                    <tr>
                      <td colSpan={9}>
                        {m.warnings.map((w) => (
                          <div className="warn" key={w}>{w}</div>
                        ))}
                      </td>
                    </tr>
                  )}
                </Fragment>
              ))}
            </tbody>
          </table>
          {result.skippedSheets.length > 0 && (
            <p className="muted small">Not imported: {result.skippedSheets.map((s) => `"${s.sheet}"`).join(', ')} (not monthly sheets).</p>
          )}
        </div>
      )}
    </>
  );
}
