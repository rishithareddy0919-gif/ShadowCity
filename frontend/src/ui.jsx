import React, { useEffect, useMemo, useRef, useState } from 'react';

export function Card({ title, sub, children, className = '', actions, table }) {
  const [asTable, setAsTable] = useState(false);
  return (
    <section className={`card ${className}`}>
      {(title || actions || table) && (
        <header className="card-head">
          <div><h2>{title}</h2>{sub && <p>{sub}</p>}</div>
          <div className="card-actions">
            {actions}
            {table && <button className="ghost" onClick={() => setAsTable(!asTable)}>{asTable ? 'Chart' : 'Table'}</button>}
          </div>
        </header>
      )}
      {asTable ? <DataTable head={table.head} rows={table.rows} /> : children}
    </section>
  );
}
export const Accordion = ({ title, sub, children }) => (
  <details className="card accordion">
    <summary><span><b>{title}</b><small>{sub}</small></span></summary>
    <div className="accordion-body">{children}</div>
  </details>
);
export const DataTable = ({ head, rows }) => (
  <div className="table-wrap">
    <table><thead><tr>{head.map(h => <th key={h}>{h}</th>)}</tr></thead>
      <tbody>{rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j}>{c}</td>)}</tr>)}</tbody></table>
  </div>
);
export const Stat = ({ label, value, note, color }) => (
  <div className="card stat"><span>{label}</span><strong style={color && { color }}>{value}</strong>{note && <small>{note}</small>}</div>
);
export const Page = ({ title, lead, filters, children }) => (
  <div className="page">
    <div className="page-head"><div><h1>{title}</h1><p>{lead}</p></div>{filters && <div className="filters">{filters}</div>}</div>
    {children}
  </div>
);
export const Select = ({ label, value, onChange, options }) => (
  <label className="field"><span>{label}</span>
    <select value={value} onChange={e => onChange(e.target.value)}>
      {options.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
    </select>
  </label>
);
export const Segmented = ({ label, value, onChange, options }) => (
  <div className="field">{label && <span>{label}</span>}
    <div className="segmented">{options.map(([v, t]) => (
      <button key={v} className={value === v ? 'on' : ''} aria-pressed={value === v} onClick={() => onChange(v)}>{t}</button>))}</div>
  </div>
);
export const Empty = ({ children }) => <div className="empty">{children}</div>;
export const Legend = ({ items }) => (
  <div className="legend">{items.map(([name, color]) => <span key={name}><i style={{ background: color }} />{name}</span>)}</div>
);

export function CitySearch({ cities, onPick, placeholder = 'Search city or state…', label, exclude = [] }) {
  const [q, setQ] = useState(''), [open, setOpen] = useState(false), [at, setAt] = useState(0);
  const hits = useMemo(() => cities.filter(c => !exclude.includes(c.id) &&
    `${c.city} ${c.state}`.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
      .includes(q.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase())).slice(0, 8), [cities, q, exclude]);
  const pick = c => { onPick(c.id); setQ(''); setOpen(false); };
  return (
    <div className="search">
      {label && <span className="search-label">{label}</span>}
      <input value={q} placeholder={placeholder} aria-label={label || placeholder}
        onChange={e => { setQ(e.target.value); setOpen(true); setAt(0); }} onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        onKeyDown={e => {
          if (e.key === 'ArrowDown') { e.preventDefault(); setAt(Math.min(at + 1, hits.length - 1)); }
          else if (e.key === 'ArrowUp') { e.preventDefault(); setAt(Math.max(at - 1, 0)); }
          else if (e.key === 'Enter' && hits[at]) pick(hits[at]);
          else if (e.key === 'Escape') setOpen(false);
        }} />
      {open && (
        <ul>{hits.length ? hits.map((c, i) => (
          <li key={c.id}><button className={i === at ? 'on' : ''} onMouseDown={() => pick(c)}>{c.city}<small>{c.state}</small></button></li>
        )) : <li className="none">No matching city</li>}</ul>
      )}
    </div>
  );
}

export function useWidth() {
  const ref = useRef(null), [w, setW] = useState(0);
  useEffect(() => {
    if (!ref.current) return;
    const o = new ResizeObserver(([e]) => setW(e.contentRect.width));
    o.observe(ref.current);
    return () => o.disconnect();
  }, []);
  return [ref, w];
}
