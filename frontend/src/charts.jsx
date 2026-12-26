import React, { useState } from 'react';
import { useWidth } from './ui.jsx';
import { niceTicks, fmt, max, min, diverging } from './lib.js';

const Tip = ({ tip, width }) => tip && (
  <div className="tip" style={{ left: Math.min(Math.max(tip.x, 90), width - 90), top: tip.y }}>
    {tip.title && <b>{tip.title}</b>}
    {tip.lines.map((l, i) => <div key={i}>{l.color && <i style={{ background: l.color }} />}{l.text}</div>)}
  </div>
);

/** series: [{name, color, values}] aligned with labels */
export function LineChart({ labels, series, unit = '°C', height = 260, digits = 1 }) {
  const [ref, w] = useWidth(), [at, setAt] = useState(null);
  const all = series.flatMap(s => s.values).filter(v => v != null);
  const ticks = niceTicks(min(all), max(all), 4);
  const L = 40, R = 12, T = 12, B = 26, iw = Math.max(0, w - L - R), ih = height - T - B;
  const x = i => L + (labels.length === 1 ? iw / 2 : (i / (labels.length - 1)) * iw);
  const y = v => T + ih - ((v - ticks[0]) / (ticks.at(-1) - ticks[0])) * ih;
  const path = vals => vals.map((v, i) => (v == null ? '' : `${i && vals[i - 1] != null ? 'L' : 'M'}${x(i)},${y(v)}`)).join('');
  const every = Math.ceil((labels.length * 36) / Math.max(iw, 1));
  return (
    <div ref={ref} className="chart" style={{ height }}>
      {w > 0 && <svg width={w} height={height} role="img"
        onPointerMove={e => { const r = e.currentTarget.getBoundingClientRect(); setAt(Math.max(0, Math.min(labels.length - 1, Math.round(((e.clientX - r.left - L) / iw) * (labels.length - 1))))); }}
        onPointerLeave={() => setAt(null)}>
        {ticks.map(t => <g key={t}><line className="grid" x1={L} x2={w - R} y1={y(t)} y2={y(t)} /><text x={L - 8} y={y(t) + 4} textAnchor="end">{t}</text></g>)}
        {labels.map((l, i) => i % every === 0 && <text key={l} x={x(i)} y={height - 8} textAnchor="middle">{l}</text>)}
        {at != null && <line className="cross" x1={x(at)} x2={x(at)} y1={T} y2={T + ih} />}
        {series.map(s => <g key={s.name}>
          <path d={path(s.values)} fill="none" stroke={s.color} strokeWidth="2" strokeDasharray={s.dash} />
          {s.values.map((v, i) => v != null && <circle key={i} cx={x(i)} cy={y(v)} r={at === i ? 5 : 3} fill={s.color} stroke="#171717" strokeWidth="1.5" />)}
        </g>)}
      </svg>}
      <Tip width={w} tip={at != null && { x: x(at), y: 0, title: labels[at], lines: series.map(s => ({ color: s.color, text: `${s.name}: ${fmt(s.values[at], digits)}${s.values[at] == null ? '' : unit}` })) }} />
    </div>
  );
}

/** Vertical bars. colors: optional per-bar colour */
export function BarChart({ labels, values, colors, height = 240, unit = '', digits = 1, color = '#D95D39' }) {
  const [ref, w] = useWidth(), [at, setAt] = useState(null);
  const vals = values.filter(v => v != null);
  const ticks = niceTicks(Math.min(0, min(vals)), Math.max(0, max(vals)), 4);
  const L = 40, R = 8, T = 10, B = 26, iw = Math.max(0, w - L - R), ih = height - T - B, bw = iw / labels.length;
  const y = v => T + ih - ((v - ticks[0]) / (ticks.at(-1) - ticks[0])) * ih;
  const every = Math.ceil(34 / Math.max(bw, 1));
  return (
    <div ref={ref} className="chart" style={{ height }}>
      {w > 0 && <svg width={w} height={height} role="img" onPointerLeave={() => setAt(null)}>
        {ticks.map(t => <g key={t}><line className="grid" x1={L} x2={w - R} y1={y(t)} y2={y(t)} /><text x={L - 8} y={y(t) + 4} textAnchor="end">{t}</text></g>)}
        {values.map((v, i) => <g key={labels[i]} onPointerEnter={() => setAt(i)}>
          <rect x={L + i * bw} y={T} width={bw} height={ih} fill="transparent" />
          {v != null && <rect x={L + i * bw + 1} width={Math.max(1, Math.min(bw - 2, 56))} y={Math.min(y(v), y(0))}
            height={Math.abs(y(v) - y(0))} rx={Math.min(4, bw / 4)} fill={colors?.[i] || color} opacity={at == null || at === i ? 1 : 0.55} />}
          {i % every === 0 && <text x={L + i * bw + Math.min(bw, 58) / 2} y={height - 8} textAnchor="middle">{labels[i]}</text>}
        </g>)}
      </svg>}
      <Tip width={w} tip={at != null && { x: L + (at + 0.5) * bw, y: 0, title: labels[at], lines: [{ text: `${fmt(values[at], digits)}${unit}` }] }} />
    </div>
  );
}

/** Horizontal ranked bars. items: [{label, value, color, hint, onClick}] */
export function HBars({ items, unit = '°C', digits = 1, domain }) {
  const vals = items.map(i => i.value);
  const lo = domain ? domain[0] : Math.min(0, min(vals)), hi = domain ? domain[1] : Math.max(0, max(vals));
  const zero = ((0 - lo) / (hi - lo || 1)) * 100;
  return (
    <ul className="hbars">{items.map((it, i) => {
      const p = ((it.value - lo) / (hi - lo || 1)) * 100;
      return (
        <li key={it.key ?? it.label} title={it.hint} className={it.onClick ? 'click' : ''} onClick={it.onClick}>
          <span>{it.label}</span>
          <div><i style={{ left: `${Math.min(p, zero)}%`, width: `${Math.abs(p - zero)}%`, background: it.color || '#D95D39' }} /></div>
          <b>{fmt(it.value, digits)}{unit}</b>
        </li>);
    })}</ul>
  );
}

/** points: [{x, y, label, color}] ; line: {slope, intercept} */
export function Scatter({ points, xLabel, yLabel, height = 260, line, diagonal, r = 2.5, onPick }) {
  const [ref, w] = useWidth(), [hit, setHit] = useState(null);
  const xs = points.map(p => p.x), ys = points.map(p => p.y);
  let xt = niceTicks(min(xs), max(xs), 5), yt = niceTicks(min(ys), max(ys), 4);
  if (diagonal) xt = yt = niceTicks(Math.min(min(xs), min(ys)), Math.max(max(xs), max(ys)), 5);
  const L = 46, R = 12, T = 10, B = 40, iw = Math.max(1, w - L - R), ih = height - T - B;
  const x = v => L + ((v - xt[0]) / (xt.at(-1) - xt[0])) * iw, y = v => T + ih - ((v - yt[0]) / (yt.at(-1) - yt[0])) * ih;
  const find = e => {
    const b = e.currentTarget.getBoundingClientRect(), mx = e.clientX - b.left, my = e.clientY - b.top;
    let best = null, d = 144;
    for (const p of points) { const k = (x(p.x) - mx) ** 2 + (y(p.y) - my) ** 2; if (k < d) { d = k; best = p; } }
    return best;
  };
  const clip = `c${Math.round(w)}-${height}-${xLabel.length}`;
  return (
    <div ref={ref} className="chart" style={{ height }}>
      {w > 0 && <svg width={w} height={height} role="img" onPointerMove={e => setHit(find(e))} onPointerLeave={() => setHit(null)}
        onClick={e => { const p = find(e); if (p && onPick) onPick(p); }}>
        <clipPath id={clip}><rect x={L} y={T} width={iw} height={ih} /></clipPath>
        {yt.map(t => <g key={t}><line className="grid" x1={L} x2={w - R} y1={y(t)} y2={y(t)} /><text x={L - 8} y={y(t) + 4} textAnchor="end">{t}</text></g>)}
        {xt.map(t => <text key={t} x={x(t)} y={T + ih + 16} textAnchor="middle">{t}</text>)}
        <text className="axis" x={L + iw / 2} y={height - 4} textAnchor="middle">{xLabel}</text>
        <text className="axis" transform={`translate(12 ${T + ih / 2}) rotate(-90)`} textAnchor="middle">{yLabel}</text>
        {points.map((p, i) => <circle key={i} cx={x(p.x)} cy={y(p.y)} r={r} fill={p.color || '#D95D39'} fillOpacity={points.length > 500 ? 0.35 : 0.85} />)}
        <g clipPath={`url(#${clip})`}>
          {line && <line x1={x(xt[0])} y1={y(line.intercept + line.slope * xt[0])} x2={x(xt.at(-1))} y2={y(line.intercept + line.slope * xt.at(-1))} stroke="#F2F2F2" strokeWidth="2" />}
          {diagonal && <line x1={x(xt[0])} y1={y(xt[0])} x2={x(xt.at(-1))} y2={y(xt.at(-1))} stroke="#F2F2F2" strokeDasharray="5 5" />}
        </g>
        {hit && <circle cx={x(hit.x)} cy={y(hit.y)} r={r + 3} fill="none" stroke="#fff" strokeWidth="1.5" />}
      </svg>}
      <Tip width={w} tip={hit && { x: x(hit.x), y: Math.max(0, y(hit.y) - 70), title: hit.label, lines: [{ text: `${xLabel}: ${fmt(hit.x, 3)}` }, { text: `${yLabel}: ${fmt(hit.y, 2)}` }] }} />
    </div>
  );
}

/** Fitted line plus a few labelled cities: points [{x, y, label}], range = x extent of the fitted data. */
export function TrendChart({ points, range, line, xLabel, yLabel, height = 270, color, padLeft = 0 }) {
  const [ref, w] = useWidth(), [hit, setHit] = useState(null);
  const at = v => line.intercept + line.slope * v;
  const low = min([range[0], ...points.map(p => p.x)]), high = max([range[1], ...points.map(p => p.x)]);
  // padLeft leaves room for names beside dots that sit at the very start of the axis.
  const xt = niceTicks(low - padLeft * (high - low), high, 5);
  const yv = [...points.map(p => p.y), at(range[0]), at(range[1])];
  const yt = niceTicks(min(yv) - 1, max(yv) + 1, 4);
  const L = 46, R = 14, T = 10, B = 40, iw = Math.max(1, w - L - R), ih = height - T - B;
  const x = v => L + ((v - xt[0]) / (xt.at(-1) - xt[0])) * iw, y = v => T + ih - ((v - yt[0]) / (yt.at(-1) - yt[0])) * ih;
  // Place each name beside its dot, moving it down or up until it overlaps no earlier name or dot.
  const boxes = points.map(p => [x(p.x) - 5, x(p.x) + 5, y(p.y)]);
  const labels = [...points].sort((a, b) => y(a.y) - y(b.y)).map(p => {
    const wide = p.label.length * 6.4, px = x(p.x), py = y(p.y);
    for (const dy of [0, -13, 13, -26, 26, -39, 39, -52, 52, -65, 65, -78, 78]) for (const left of [padLeft > 0 || px + wide + 10 > w - R, !(padLeft > 0 || px + wide + 10 > w - R)]) {
      const x0 = left ? px - 9 - wide : px + 9, ly = py + dy;
      if (x0 < L || x0 + wide > w || ly < T + 6 || ly > T + ih - 4) continue;
      if (boxes.some(([a, b, c]) => x0 - 10 < b && x0 + wide + 10 > a && Math.abs(ly - c) < 12)) continue;
      boxes.push([x0, x0 + wide, ly]);
      return { ...p, lx: x0, ly };
    }
    return { ...p, lx: null };
  });
  return (
    <div ref={ref} className="chart" style={{ height }}>
      {w > 0 && <svg width={w} height={height} role="img" aria-label={`${yLabel} trend against ${xLabel}`}>
        {yt.map(t => <g key={t}><line className="grid" x1={L} x2={w - R} y1={y(t)} y2={y(t)} /><text x={L - 8} y={y(t) + 4} textAnchor="end">{t}</text></g>)}
        {xt.filter(t => !padLeft || t >= 0).map(t => <text key={t} x={x(t)} y={T + ih + 16} textAnchor="middle">{t}</text>)}
        <text className="axis" x={L + iw / 2} y={height - 4} textAnchor="middle">{xLabel}</text>
        <text className="axis" transform={`translate(12 ${T + ih / 2}) rotate(-90)`} textAnchor="middle">{yLabel}</text>
        <line x1={x(range[0])} y1={y(at(range[0]))} x2={x(range[1])} y2={y(at(range[1]))} stroke={color} strokeWidth="2.5" strokeLinecap="round" />
        {labels.map(p => <g key={p.label} onPointerEnter={() => setHit(p)} onPointerLeave={() => setHit(null)}>
          <circle cx={x(p.x)} cy={y(p.y)} r="10" fill="transparent" />
          {p.lx != null && Math.abs(p.ly - y(p.y)) > 1 && <line x1={x(p.x)} y1={y(p.y)} x2={p.lx > x(p.x) ? p.lx - 2 : p.lx + p.label.length * 6.4 + 2} y2={p.ly} stroke="#5a5a5e" />}
          <circle cx={x(p.x)} cy={y(p.y)} r="4" fill="#F2F2F2" stroke="#171717" strokeWidth="2" />
          {p.lx != null && <text className="mark-label" x={p.lx} y={p.ly + 4}>{p.label}</text>}
        </g>)}
      </svg>}
      <Tip width={w} tip={hit && { x: x(hit.x), y: Math.max(0, y(hit.y) - 70), title: `${hit.label} (city average)`, lines: [{ text: `${xLabel}: ${fmt(hit.x, 3)}` }, { text: `${yLabel}: ${fmt(hit.y, 2)}` }] }} />
    </div>
  );
}

/** Grid heatmap with a diverging scale centred on `mid`. */
export function Heatmap({ rows, cols, values, lo, mid, hi, digits = 2 }) {
  return (
    <div className="table-wrap">
      <div className="heat" style={{ gridTemplateColumns: `minmax(64px,auto) repeat(${cols.length}, minmax(34px,1fr))` }}>
        <span />{cols.map(c => <em key={c}>{c}</em>)}
        {rows.map((r, i) => <React.Fragment key={r}><em className="row">{r}</em>
          {values[i].map((v, j) => <div key={j} title={`${r} × ${cols[j]}: ${fmt(v, digits)}`}
            style={{ background: v == null ? 'transparent' : diverging(v, lo, mid, hi) }}>{v == null ? '–' : fmt(v, digits)}</div>)}
        </React.Fragment>)}
      </div>
    </div>
  );
}
