import { useMemo, useState } from 'react';
import type { AppData, Entry, EntryKind } from '../lib/types';
import { ENTRY_KINDS } from '../lib/types';
import { ASSET_CLASSES, EXPENSE_CATEGORIES } from '../lib/categories';
import { actions, newId } from '../lib/store';
import { money, monthKey, monthLabel, today } from '../lib/format';

function categoriesFor(kind: EntryKind, data: AppData): string[] {
  if (kind === 'expense') return [...EXPENSE_CATEGORIES];
  if (kind === 'investment') return [...ASSET_CLASSES];
  // free-form for the rest: offer what's already been used
  return [...new Set(data.entries.filter((e) => e.kind === kind).map((e) => e.category))].sort();
}

function EntryForm({ data, initial, onSave, onCancel }: { data: AppData; initial?: Entry; onSave: (e: Entry) => void; onCancel?: () => void }) {
  const [kind, setKind] = useState<EntryKind>(initial?.kind ?? 'expense');
  const [date, setDate] = useState(initial?.date ?? today());
  const [category, setCategory] = useState(initial?.category ?? 'Groceries');
  const [label, setLabel] = useState(initial?.label ?? '');
  const [amount, setAmount] = useState(initial ? String(initial.amount) : '');
  const [note, setNote] = useState(initial?.note ?? '');
  const cats = categoriesFor(kind, data);
  const listId = `cats-${initial?.id ?? 'new'}`;

  const submit = (ev: React.FormEvent) => {
    ev.preventDefault();
    const amt = Number(amount);
    if (!label.trim() || !Number.isFinite(amt) || amt === 0) return;
    onSave({
      ...(initial ?? { id: newId(), source: 'manual' as const }),
      kind,
      date,
      category: category.trim() || 'Miscellaneous',
      label: label.trim(),
      amount: amt,
      note: note.trim() || undefined,
    });
    if (!initial) {
      setLabel('');
      setAmount('');
      setNote('');
    }
  };

  return (
    <form className="row" onSubmit={submit}>
      <select value={kind} onChange={(e) => { const k = e.target.value as EntryKind; setKind(k); setCategory(categoriesFor(k, data)[0] ?? ''); }}>
        {ENTRY_KINDS.map((k) => (
          <option key={k.kind} value={k.kind}>{k.label}</option>
        ))}
      </select>
      <input type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
      <input list={listId} value={category} onChange={(e) => setCategory(e.target.value)} placeholder="Category" style={{ width: 170 }} />
      <datalist id={listId}>
        {cats.map((c) => <option key={c} value={c} />)}
      </datalist>
      <input value={label} onChange={(e) => setLabel(e.target.value)} placeholder="What (e.g. petrol)" required style={{ width: 170 }} />
      <input type="number" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="Amount ₹" required style={{ width: 110 }} />
      <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Note (optional)" style={{ width: 160 }} />
      <button className="btn primary" type="submit">{initial ? 'Save' : 'Add'}</button>
      {onCancel && <button className="btn" type="button" onClick={onCancel}>Cancel</button>}
    </form>
  );
}

export default function Transactions({ data }: { data: AppData }) {
  const months = useMemo(() => [...new Set(data.entries.map((e) => monthKey(e.date)))].sort().reverse(), [data.entries]);
  const [month, setMonth] = useState<string>(months[0] ?? '');
  const [kind, setKind] = useState<EntryKind | ''>('');
  const [category, setCategory] = useState('');
  const [q, setQ] = useState('');
  const [editing, setEditing] = useState<string | null>(null);

  const rows = data.entries
    .filter((e) => (!month || monthKey(e.date) === month) && (!kind || e.kind === kind) && (!category || e.category === category))
    .filter((e) => !q || `${e.label} ${e.category} ${e.note ?? ''} ${e.sourceCategory ?? ''}`.toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => b.date.localeCompare(a.date) || b.amount - a.amount);
  const total = rows.reduce((s, e) => s + e.amount, 0);
  const allCats = [...new Set(data.entries.filter((e) => !kind || e.kind === kind).map((e) => e.category))].sort();

  return (
    <>
      <div className="card">
        <h2>Add a transaction</h2>
        <EntryForm data={data} onSave={actions.upsertEntry} />
      </div>
      <div className="card">
        <div className="row spread" style={{ marginBottom: 10 }}>
          <div className="row">
            <select value={month} onChange={(e) => setMonth(e.target.value)}>
              <option value="">All months</option>
              {months.map((m) => <option key={m} value={m}>{monthLabel(m)}</option>)}
            </select>
            <select value={kind} onChange={(e) => { setKind(e.target.value as EntryKind | ''); setCategory(''); }}>
              <option value="">All types</option>
              {ENTRY_KINDS.map((k) => <option key={k.kind} value={k.kind}>{k.label}</option>)}
            </select>
            <select value={category} onChange={(e) => setCategory(e.target.value)}>
              <option value="">All categories</option>
              {allCats.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search" />
          </div>
          <span className="muted small">
            {rows.length} rows · {money(total)}
          </span>
        </div>
        <div className="scroll">
          <table>
            <thead>
              <tr>
                <th>Date</th>
                <th>Type</th>
                <th>Category</th>
                <th>What</th>
                <th className="num">Amount</th>
                <th>Note</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {rows.map((e) =>
                editing === e.id ? (
                  <tr key={e.id}>
                    <td colSpan={7}>
                      <EntryForm data={data} initial={e} onSave={(x) => { actions.upsertEntry(x); setEditing(null); }} onCancel={() => setEditing(null)} />
                    </td>
                  </tr>
                ) : (
                  <tr key={e.id}>
                    <td className="muted">{e.source === 'import' ? monthLabel(monthKey(e.date)) : e.date}</td>
                    <td>{ENTRY_KINDS.find((k) => k.kind === e.kind)?.label}</td>
                    <td>{e.category}</td>
                    <td>
                      {e.label}
                      {e.sourceCategory && e.sourceCategory !== e.label && <span className="muted small"> · {e.sourceCategory}</span>}
                    </td>
                    <td className="num">{money(e.amount)}</td>
                    <td className="muted small" title={e.sourceRef}>{e.note}</td>
                    <td style={{ whiteSpace: 'nowrap' }}>
                      <button className="link" onClick={() => setEditing(e.id)}>Edit</button>
                      <button className="link" style={{ color: 'var(--danger)' }} onClick={() => confirm('Delete this row?') && actions.deleteEntry(e.id)}>Delete</button>
                    </td>
                  </tr>
                ),
              )}
            </tbody>
          </table>
        </div>
        <p className="muted small">Imported rows show the month only, because the workbook records monthly totals. Hover a note to see the source cell.</p>
      </div>
    </>
  );
}
