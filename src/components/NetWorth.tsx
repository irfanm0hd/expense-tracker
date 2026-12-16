import { useState } from 'react';
import type { AppData, Holding, Liability } from '../lib/types';
import { actions, newId } from '../lib/store';
import { money, today } from '../lib/format';
import { Tile } from './common';

function NumCell({ value, onChange }: { value: number; onChange: (n: number) => void }) {
  const [v, setV] = useState(String(value));
  return (
    <input
      type="number"
      value={v}
      onChange={(e) => setV(e.target.value)}
      onBlur={() => Number.isFinite(Number(v)) && Number(v) !== value && onChange(Number(v))}
      style={{ textAlign: 'right' }}
    />
  );
}

export default function NetWorth({ data }: { data: AppData }) {
  const assets = data.holdings.reduce((s, h) => s + h.currentValue, 0);
  const invested = data.holdings.reduce((s, h) => s + h.invested, 0);
  const debts = data.liabilities.reduce((s, l) => s + l.amount, 0);

  // latest balance per account
  const latest = new Map<string, { date: string; amount: number }>();
  for (const b of data.balances) {
    const cur = latest.get(b.account);
    if (!cur || b.date >= cur.date) latest.set(b.account, { date: b.date, amount: b.amount });
  }
  const cash = [...latest.values()].reduce((s, b) => s + b.amount, 0);

  const [name, setName] = useState('');
  const [cls, setCls] = useState('Stocks');
  const [val, setVal] = useState('');
  const [lname, setLname] = useState('');
  const [lval, setLval] = useState('');

  const updH = (h: Holding, patch: Partial<Holding>) => actions.upsertHolding({ ...h, ...patch, updated: today() });
  const updL = (l: Liability, patch: Partial<Liability>) => actions.upsertLiability({ ...l, ...patch, updated: today() });

  return (
    <>
      <div className="tiles">
        <Tile label="Net worth" value={money(assets + cash - debts)} sub="assets + bank balances − liabilities" />
        <Tile label="Assets" value={money(assets)} sub={invested !== assets ? `${assets >= invested ? '▲' : '▼'} ${money(Math.abs(assets - invested))} vs invested` : 'update current values below'} />
        <Tile label="Bank & cash" value={money(cash)} sub={`latest of ${latest.size} accounts`} />
        <Tile label="Liabilities" value={money(debts)} />
      </div>

      <div className="grid2">
        <div className="card">
          <h2>Assets</h2>
          <table>
            <thead>
              <tr><th>Name</th><th>Type</th><th className="num">Invested</th><th className="num">Current value</th><th /></tr>
            </thead>
            <tbody>
              {[...data.holdings].sort((a, b) => b.currentValue - a.currentValue).map((h) => (
                <tr key={h.id}>
                  <td>{h.name}</td>
                  <td className="muted small">{h.assetClass}</td>
                  <td className="num" style={{ width: 120 }}><NumCell value={h.invested} onChange={(n) => updH(h, { invested: n })} /></td>
                  <td className="num" style={{ width: 120 }}><NumCell value={h.currentValue} onChange={(n) => updH(h, { currentValue: n })} /></td>
                  <td><button className="link" style={{ color: 'var(--danger)' }} onClick={() => confirm(`Remove ${h.name}?`) && actions.deleteHolding(h.id)}>×</button></td>
                </tr>
              ))}
            </tbody>
          </table>
          <form className="row" style={{ marginTop: 10 }} onSubmit={(e) => {
            e.preventDefault();
            const n = Number(val);
            if (!name.trim() || !n) return;
            actions.upsertHolding({ id: newId(), name: name.trim(), assetClass: cls, invested: n, currentValue: n, updated: today() });
            setName(''); setVal('');
          }}>
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Asset name" />
            <select value={cls} onChange={(e) => setCls(e.target.value)}>
              {['Stocks', 'Mutual funds', 'Gold', 'Silver / ETF', 'Retirement (EPF/PPF)', 'Deposits', 'Cash', 'Money lent', 'Property', 'Other'].map((c) => <option key={c}>{c}</option>)}
            </select>
            <input type="number" value={val} onChange={(e) => setVal(e.target.value)} placeholder="Value ₹" style={{ width: 110 }} />
            <button className="btn">Add</button>
          </form>
        </div>

        <div>
          <div className="card">
            <h2>Liabilities</h2>
            <table>
              <tbody>
                {[...data.liabilities].sort((a, b) => b.amount - a.amount).map((l) => (
                  <tr key={l.id}>
                    <td>{l.name}</td>
                    <td className="num" style={{ width: 130 }}><NumCell value={l.amount} onChange={(n) => updL(l, { amount: n })} /></td>
                    <td style={{ width: 24 }}><button className="link" style={{ color: 'var(--danger)' }} onClick={() => confirm(`Remove ${l.name}?`) && actions.deleteLiability(l.id)}>×</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
            <form className="row" style={{ marginTop: 10 }} onSubmit={(e) => {
              e.preventDefault();
              const n = Number(lval);
              if (!lname.trim() || !n) return;
              actions.upsertLiability({ id: newId(), name: lname.trim(), amount: n, updated: today() });
              setLname(''); setLval('');
            }}>
              <input value={lname} onChange={(e) => setLname(e.target.value)} placeholder="Loan / person" />
              <input type="number" value={lval} onChange={(e) => setLval(e.target.value)} placeholder="Outstanding ₹" style={{ width: 120 }} />
              <button className="btn">Add</button>
            </form>
          </div>
          <div className="card">
            <h2>Bank balances (latest)</h2>
            <table>
              <tbody>
                {[...latest.entries()].map(([acc, b]) => (
                  <tr key={acc}><td>{acc}</td><td className="muted small">{b.date}</td><td className="num">{money(b.amount)}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </>
  );
}
