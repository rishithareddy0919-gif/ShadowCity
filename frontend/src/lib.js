export const MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
export const SEASONS = [['Winter', [1,2]], ['Summer', [3,4,5]], ['Monsoon', [6,7,8,9]], ['Post-monsoon', [10,11,12]]];
export const HEAT = '#D95D39', VEG = '#4D9A7E', WATER = '#5A8BB0', BUILT = '#D9822B', ASH = '#8E8E93';
export const SERIES = ['#D95D39','#4f8fc4','#b8952e','#3f9c7a','#b766b0'];
export const CLUSTER_COLORS = [WATER, BUILT, HEAT];
export const VARS = { v: 'NDVI', b: 'NDBI', w: 'NDWI', e: 'Elevation (m)', t: 'LST (°C)' };

export const fmt = (x, d = 2) => (x == null || Number.isNaN(x) ? '–' : x.toFixed(d));
export const deg = (x, d = 1) => (x == null || Number.isNaN(x) ? '–' : `${x.toFixed(d)}°C`);
export const signed = (x, d = 2) => `${x >= 0 ? '+' : '−'}${Math.abs(x).toFixed(d)}`;
export const mean = a => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : null);
export const min = a => a.reduce((m, x) => Math.min(m, x), Infinity);
export const max = a => a.reduce((m, x) => Math.max(m, x), -Infinity);
export const std = a => { const m = mean(a); return a.length > 1 ? Math.sqrt(a.reduce((s, x) => s + (x - m) ** 2, 0) / (a.length - 1)) : 0; };
export const quantile = (a, q) => {
  const s = [...a].sort((x, y) => x - y), p = (s.length - 1) * q, i = Math.floor(p);
  return s[i] + (s[Math.min(i + 1, s.length - 1)] - s[i]) * (p - i);
};
export function pearson(x, y) {
  const mx = mean(x), my = mean(y); let n = 0, dx = 0, dy = 0;
  for (let i = 0; i < x.length; i++) { n += (x[i] - mx) * (y[i] - my); dx += (x[i] - mx) ** 2; dy += (y[i] - my) ** 2; }
  return n / Math.sqrt(dx * dy);
}
export function fit(x, y) {
  const mx = mean(x), my = mean(y); let n = 0, d = 0;
  for (let i = 0; i < x.length; i++) { n += (x[i] - mx) * (y[i] - my); d += (x[i] - mx) ** 2; }
  return { slope: n / d, intercept: my - (n / d) * mx };
}

export function buildModel(data) {
  const records = data.rows.map(([c, y, m, v, b, w, t]) => ({ c, y, m, v, b, w, t, e: data.cities[c].elevation }));
  const years = [...new Set(records.map(r => r.y))].sort();
  return { records, cities: data.cities, years, columns: data.columns, ranges: data.ranges };
}
export const filterRecords = (records, year, month) =>
  records.filter(r => (!year || r.y === year) && (!month || r.m === month));

/** One row of statistics per city-state pair present in the records. */
export function cityStats(model, records) {
  const groups = new Map();
  for (const r of records) { if (!groups.has(r.c)) groups.set(r.c, []); groups.get(r.c).push(r); }
  return [...groups].map(([id, rs]) => {
    const t = rs.map(r => r.t);
    return { ...model.cities[id], n: rs.length, mean: mean(t), min: min(t), max: max(t), std: std(t),
      v: mean(rs.map(r => r.v)), b: mean(rs.map(r => r.b)), w: mean(rs.map(r => r.w)), e: model.cities[id].elevation, t: mean(t) };
  });
}
export const monthly = records => MONTHS.map((_, i) => mean(records.filter(r => r.m === i + 1).map(r => r.t)));

export function niceTicks(lo, hi, count = 5) {
  if (lo === hi) { lo -= 1; hi += 1; }
  const raw = (hi - lo) / count, p = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map(k => k * p).find(s => s >= raw);
  const out = [];
  for (let v = Math.floor(lo / step) * step; v <= Math.ceil(hi / step) * step + step / 2; v += step) out.push(+v.toFixed(10));
  return out;
}
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
export function mix(a, b, t) {
  const A = hex(a), B = hex(b), k = Math.max(0, Math.min(1, t));
  return `rgb(${A.map((v, i) => Math.round(v + (B[i] - v) * k)).join(',')})`;
}
/** Blue -> grey -> red around a midpoint. */
export const diverging = (v, lo, mid, hi) =>
  v < mid ? mix('#55555a', WATER, (mid - v) / (mid - lo || 1)) : mix('#55555a', HEAT, (v - mid) / (hi - mid || 1));
