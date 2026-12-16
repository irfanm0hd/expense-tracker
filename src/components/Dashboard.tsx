import { useMemo, useState } from 'react';
import { Bar, BarChart, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { AppData } from '../lib/types';
import { byMonth, inRange, sumBy } from '../lib/analytics';
import { money, moneyShort, monthLabel } from '../lib/format';
import { ChartTip, Legend, Seg, SERIES_HEX, Tile } from './common';

type Range = '3' | '6' | '12' | 'all';

export default function Dashboard({ data, goTo }: { data: AppData; goTo: (t: any) => void }) {
  const [range, setRange] = useState<Range>('12');
  const allMonths = useMemo(() => byMonth(data.entries), [data.entries]);

  if (!data.entries.length) {
    return (
      <div className="card empty">
        <h2>No data yet</h2>
        <p className="muted">Import your Excel workbook, or add transactions by hand.</p>
        <div className="row" style={{ justifyContent: 'center' }}>
          <button className="btn primary" onClick={() => goTo('Import')}>Import Excel</button>
          <button className="btn" onClick={() => goTo('Transactions')}>Add a transaction</button>
        </div>
      </div>
    );
  }

  const months = range === 'all' ? allMonths : allMonths.slice(-Number(range));
  const from = months[0].month;
  const to = months[months.length - 1].month;
  const inR = data.entries.filter((e) => inRange(e, from, to));
  const n = months.length;

  const spend = months.reduce((s, m) => s + m.expense, 0);
  const income = months.reduce((s, m) => s + m.income, 0);
  const emi = months.reduce((s, m) => s + m.emi, 0);
  const invested = months.reduce((s, m) => s + m.investment + m.savings, 0);
  const monthsWithIncome = months.filter((m) => m.income > 0);
  const incomeForRate = monthsWithIncome.reduce((s, m) => s + m.income, 0);
  const spendForRate = monthsWithIncome.reduce((s, m) => s + m.expense + m.emi, 0);
  const savingsRate = incomeForRate ? (incomeForRate - spendForRate) / incomeForRate : null;
  const last = months[n - 1];
  const prevAvg = n > 1 ? months.slice(0, -1).reduce((s, m) => s + m.expense, 0) / (n - 1) : null;

  const cats = sumBy(inR.filter((e) => e.kind === 'expense'), (e) => e.category, (e) => e.amount);
  const topItems = sumBy(inR.filter((e) => e.kind === 'expense'), (e) => `${e.category}|${e.label.toLowerCase()}`, (e) => e.amount).slice(0, 10);

  // months with no income recorded show as a gap, not a drop to zero
  const chartData = months.map((m) => ({ ...m, income: m.income || null, label: monthLabel(m.month) }));

  return (
    <>
      <div className="row spread" style={{ marginBottom: 12 }}>
        <span className="muted small">
          {monthLabel(from)} to {monthLabel(to)} · {n} months
        </span>
        <Seg
          value={range}
          onChange={setRange}
          options={[
            { value: '3', label: '3M' },
            { value: '6', label: '6M' },
            { value: '12', label: '12M' },
            { value: 'all', label: 'All' },
          ]}
        />
      </div>

      <div className="tiles">
        <Tile label="Avg monthly living spend" value={money(spend / n)} sub={`${money(spend)} in total`} />
        <Tile
          label={`Living spend, ${monthLabel(last.month)}`}
          value={money(last.expense)}
          sub={prevAvg !== null ? `${last.expense >= prevAvg ? '▲' : '▼'} ${Math.abs(Math.round(((last.expense - prevAvg) / (prevAvg || 1)) * 100))}% vs avg of earlier months` : undefined}
        />
        <Tile label="Income" value={money(income)} sub={`${monthsWithIncome.length} of ${n} months have income recorded`} />
        <Tile label="Invested + saved" value={money(invested)} sub={`plus ${money(emi)} paid on loans`} />
        <Tile
          label="Savings rate"
          value={savingsRate === null ? 'n/a' : `${Math.round(savingsRate * 100)}%`}
          sub="income left after living spend and EMIs, in months with income"
        />
      </div>

      <div className="card">
        <h2>Where the money went each month</h2>
        <Legend
          items={[
            { label: 'Living expenses', color: SERIES_HEX[0] },
            { label: 'EMIs / loans', color: SERIES_HEX[1] },
            { label: 'Savings', color: SERIES_HEX[2] },
            { label: 'Investments', color: SERIES_HEX[3] },
            { label: 'Income', color: '#191919', line: true },
          ]}
        />
        <ResponsiveContainer width="100%" height={300}>
          <ComposedChart data={chartData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
            <CartesianGrid vertical={false} stroke="#ececec" />
            <XAxis dataKey="label" tickLine={false} axisLine={{ stroke: '#d0d0d0' }} fontSize={12} />
            <YAxis tickFormatter={moneyShort} tickLine={false} axisLine={false} fontSize={12} width={56} />
            <Tooltip content={<ChartTip />} cursor={{ fill: 'rgba(0,0,0,0.04)' }} />
            <Bar dataKey="expense" name="Living expenses" stackId="out" fill={SERIES_HEX[0]} stroke="#fff" strokeWidth={1} maxBarSize={36} />
            <Bar dataKey="emi" name="EMIs / loans" stackId="out" fill={SERIES_HEX[1]} stroke="#fff" strokeWidth={1} maxBarSize={36} />
            <Bar dataKey="savings" name="Savings" stackId="out" fill={SERIES_HEX[2]} stroke="#fff" strokeWidth={1} maxBarSize={36} />
            <Bar dataKey="investment" name="Investments" stackId="out" fill={SERIES_HEX[3]} stroke="#fff" strokeWidth={1} maxBarSize={36} radius={[4, 4, 0, 0]} />
            <Line dataKey="income" name="Income" stroke="#191919" strokeWidth={2} dot={{ r: 3 }} connectNulls={false} />
          </ComposedChart>
        </ResponsiveContainer>
      </div>

      <div className="grid2">
        <div className="card">
          <h2>Living spend by category</h2>
          <ResponsiveContainer width="100%" height={Math.max(220, cats.length * 26)}>
            <BarChart data={cats} layout="vertical" margin={{ top: 0, right: 16, left: 8, bottom: 0 }}>
              <CartesianGrid horizontal={false} stroke="#ececec" />
              <XAxis type="number" tickFormatter={moneyShort} fontSize={12} tickLine={false} axisLine={false} />
              <YAxis type="category" dataKey="key" width={150} fontSize={12} tickLine={false} axisLine={false} />
              <Tooltip content={<ChartTip />} cursor={{ fill: 'rgba(0,0,0,0.04)' }} />
              <Bar dataKey="value" name="Spent" fill={SERIES_HEX[0]} radius={[0, 4, 4, 0]} maxBarSize={18} />
            </BarChart>
          </ResponsiveContainer>
        </div>
        <div className="card">
          <h2>Biggest items</h2>
          <table>
            <thead>
              <tr>
                <th>Item</th>
                <th>Category</th>
                <th className="num">Total</th>
                <th className="num">Per month</th>
              </tr>
            </thead>
            <tbody>
              {topItems.map((t) => {
                const [cat, item] = t.key.split('|');
                return (
                  <tr key={t.key}>
                    <td>{item}</td>
                    <td className="muted">{cat}</td>
                    <td className="num">{money(t.value)}</td>
                    <td className="num">{money(t.value / n)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <details style={{ marginTop: 12 }}>
            <summary>Monthly table</summary>
            <table className="small">
              <thead>
                <tr>
                  <th>Month</th>
                  <th className="num">Living</th>
                  <th className="num">EMI</th>
                  <th className="num">Saved</th>
                  <th className="num">Invested</th>
                  <th className="num">Income</th>
                </tr>
              </thead>
              <tbody>
                {[...months].reverse().map((m) => (
                  <tr key={m.month}>
                    <td>{monthLabel(m.month)}</td>
                    <td className="num">{money(m.expense)}</td>
                    <td className="num">{money(m.emi)}</td>
                    <td className="num">{money(m.savings)}</td>
                    <td className="num">{money(m.investment)}</td>
                    <td className="num">{m.income ? money(m.income) : '–'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </details>
        </div>
      </div>
    </>
  );
}
