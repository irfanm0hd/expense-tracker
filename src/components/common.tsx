import type { ReactNode } from 'react';
import { money } from '../lib/format';

export function Tile({ label, value, sub }: { label: string; value: string; sub?: ReactNode }) {
  return (
    <div className="tile">
      <div className="label">{label}</div>
      <div className="value">{value}</div>
      {sub && <div className="sub">{sub}</div>}
    </div>
  );
}

export function Legend({ items }: { items: { label: string; color: string; line?: boolean }[] }) {
  return (
    <div className="legend">
      {items.map((i) => (
        <span key={i.label}>
          <i className={i.line ? 'line' : ''} style={{ background: i.color }} />
          {i.label}
        </span>
      ))}
    </div>
  );
}

export function Seg<T extends string>({ value, options, onChange }: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <div className="seg" role="group">
      {options.map((o) => (
        <button key={o.value} className={o.value === value ? 'on' : ''} onClick={() => onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** Tooltip body shared by charts: name + value rows in text colours, swatch for identity. */
export function ChartTip({ active, payload, label, labelFmt }: any) {
  if (!active || !payload?.length) return null;
  const rows = payload.filter((p: any) => p.value);
  return (
    <div style={{ background: '#fff', border: '1px solid #e4e4e0', borderRadius: 8, padding: '8px 10px', fontSize: 13, boxShadow: '0 2px 8px rgba(0,0,0,.08)' }}>
      <div style={{ fontWeight: 600, marginBottom: 4 }}>{labelFmt ? labelFmt(label) : label}</div>
      {rows.map((p: any) => (
        <div key={p.dataKey} style={{ display: 'flex', gap: 8, alignItems: 'center', justifyContent: 'space-between' }}>
          <span>
            <i style={{ display: 'inline-block', width: 8, height: 8, borderRadius: 2, background: p.color ?? p.fill, marginRight: 6 }} />
            {p.name}
          </span>
          <span style={{ fontVariantNumeric: 'tabular-nums' }}>{money(p.value)}</span>
        </div>
      ))}
    </div>
  );
}

export const SERIES = ['var(--series-1)', 'var(--series-2)', 'var(--series-3)', 'var(--series-4)', 'var(--series-5)'];
/** Same colours as hex, for places CSS variables don't reach (SVG fill attrs work, but keep both). */
export const SERIES_HEX = ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac'];
