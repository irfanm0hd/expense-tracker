import { useMemo } from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { AppData, Entry } from '../lib/types';
import { ASSET_CLASSES } from '../lib/categories';
import { byMonth, sumBy } from '../lib/analytics';
import { money, moneyShort, monthKey, monthLabel } from '../lib/format';
import { ChartTip, Legend, SERIES_HEX, Tile } from './common';

function Ledger({ title, rows, note }: { title: string; rows: { key: string; value: number }[]; note?: string }) {
  return (
    <div className="card">
      <h2>{title}</h2>
      {rows.length === 0 ? (
        <p className="muted small">Nothing recorded.</p>
      ) : (
        <div className="scroll" style={{ maxHeight: 320 }}>
          <table>
            <tbody>
              {rows.map((r) => (
                <tr key={r.key}>
                  <td>{r.key}</td>
                  <td className="num">{money(r.value)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {note && <p className="muted small">{note}</p>}
    </div>
  );
}

export default function Investments({ data }: { data: AppData }) {
  const inv = data.entries.filter((e) => e.kind === 'investment');
  const by = (kind: Entry['kind']) => data.entries.filter((e) => e.kind === kind);
  const classes = ASSET_CLASSES as readonly string[];

  const monthly = useMemo(() => {
    const months = byMonth(data.entries).map((m) => m.month);
    return months.map((m) => {
      const row: Record<string, number | string> = { month: m, label: monthLabel(m) };
      for (const c of classes) row[c] = 0;
      for (const e of inv) if (monthKey(e.date) === m) row[classes.includes(e.category) ? e.category : 'Other'] = (row[classes.includes(e.category) ? e.category : 'Other'] as number) + e.amount;
      return row;
    });
  }, [data.entries]);

  const totalInv = inv.reduce((s, e) => s + e.amount, 0);
  const perClass = sumBy(inv, (e) => e.category, (e) => e.amount);
  // group "HOME LOAN" and "Home loan" together
  const name = (e: Entry) => {
    const l = e.label.trim().replace(/\s+/g, ' ').toLowerCase();
    return l.charAt(0).toUpperCase() + l.slice(1);
  };
  const savings = sumBy(by('savings'), name, (e) => e.amount);
  const emis = sumBy(by('emi'), name, (e) => e.amount);
  const lent = sumBy(by('lending'), name, (e) => e.amount);
  const borrowed = sumBy(by('borrowing'), name, (e) => e.amount);
  const sum = (xs: { value: number }[]) => xs.reduce((s, x) => s + x.value, 0);

  return (
    <>
      <div className="tiles">
        <Tile label="Total invested" value={money(totalInv)} sub={`${inv.length} contributions`} />
        <Tile label="Saved in chits / deposits" value={money(sum(savings))} />
        <Tile label="Paid on loans (EMIs)" value={money(sum(emis))} />
        <Tile label="Lent out (recorded)" value={money(sum(lent))} sub={`Borrowed: ${money(sum(borrowed))}`} />
      </div>

      <div className="card">
        <h2>Money invested each month, by asset class</h2>
        <Legend items={classes.map((c, i) => ({ label: c, color: SERIES_HEX[i] }))} />
        <ResponsiveContainer width="100%" height={280}>
          <BarChart data={monthly} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
            <CartesianGrid vertical={false} stroke="#ececec" />
            <XAxis dataKey="label" tickLine={false} axisLine={{ stroke: '#d0d0d0' }} fontSize={12} />
            <YAxis tickFormatter={moneyShort} tickLine={false} axisLine={false} fontSize={12} width={56} />
            <Tooltip content={<ChartTip />} cursor={{ fill: 'rgba(0,0,0,0.04)' }} />
            {classes.map((c, i) => (
              <Bar key={c} dataKey={c} name={c} stackId="inv" fill={SERIES_HEX[i]} stroke="#fff" strokeWidth={1} maxBarSize={36} />
            ))}
          </BarChart>
        </ResponsiveContainer>
      </div>

      <div className="grid2">
        <Ledger title="Invested by asset class" rows={perClass} />
        <Ledger title="Savings (chits, deposits)" rows={savings} />
        <Ledger title="EMIs and loan payments" rows={emis} />
        <Ledger title="Money lent, by person" rows={lent} note="Totals of what was recorded as lent. Repayments you receive are recorded as income (Paid back to me)." />
        <Ledger title="Money borrowed, by person" rows={borrowed} />
      </div>
    </>
  );
}
