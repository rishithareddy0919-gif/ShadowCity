import React, { useMemo, useState } from 'react';
import { Page, Card, Stat, Select, Segmented, Empty, CitySearch, DataTable, Legend, Accordion } from '../ui.jsx';
import { LineChart, Scatter, TrendChart, Heatmap } from '../charts.jsx';
import { MONTHS, SERIES, CLUSTER_COLORS, VEG, BUILT, WATER, ASH, VARS, deg, fmt, pearson, fit, cityStats, monthly } from '../lib.js';

const strength = r => (Math.abs(r) < 0.1 ? 'Negligible' : Math.abs(r) < 0.3 ? 'Weak' : Math.abs(r) < 0.5 ? 'Moderate' : 'Strong');
const verdict = r => `${strength(r)} ${r < 0 ? 'negative' : 'positive'}`;
// name, sentence for the default view, accent colour
const MEANING = {
  v: ['NDVI', 'Greener readings are only slightly cooler, on average.', VEG],
  b: ['NDBI', 'More built-up readings tend to have hotter surfaces.', BUILT],
  w: ['NDWI', 'Water index shows almost no linear link with LST.', WATER],
  e: ['Elevation', 'Higher places tend to have cooler land surfaces.', ASH],
};

const LANDMARKS = ['Delhi', 'Mumbai', 'Bangalore', 'Chennai', 'Kolkata', 'Hyderabad', 'Jaipur', 'Srinagar'];

export function Environment({ model }) {
  const [level, setLevel] = useState('record'), [year, setYear] = useState('0');
  const rows = useMemo(() => {
    const rs = model.records.filter(r => !+year || r.y === +year);
    return level === 'record'
      ? rs.map(r => ({ v: r.v, b: r.b, w: r.w, e: r.e, t: r.t, label: `${model.cities[r.c].label}, ${MONTHS[r.m - 1]} ${r.y}` }))
      : cityStats(model, rs);
  }, [model, level, year]);
  const keys = ['v', 'b', 'w', 'e', 't'], names = ['NDVI', 'NDBI', 'NDWI', 'Elevation', 'LST'];
  const col = Object.fromEntries(keys.map(k => [k, rows.map(r => r[k])]));
  const matrix = keys.map(a => keys.map(b => pearson(col[a], col[b])));
  const landmarks = cityStats(model, model.records.filter(r => !+year || r.y === +year)).filter(c => LANDMARKS.includes(c.city));
  return (
    <Page title="Environmental impact" lead="How environmental factors relate to LST."
      filters={<><Segmented label="Trend based on" value={level} onChange={setLevel} options={[['record', 'All records'], ['city', 'City averages']]} />
        <Select label="Year" value={year} onChange={setYear} options={[['0', 'All years'], ...model.years.map(y => [String(y), String(y)])]} /></>}>
      <div className="stats four">{['v', 'b', 'w', 'e'].map(k => <Stat key={k} label={`${MEANING[k][0]} vs LST`} value={`r = ${fmt(pearson(col[k], col.t), 3)}`} note={verdict(pearson(col[k], col.t))} color={MEANING[k][2]} />)}</div>
      <div className="grid two">
        {['v', 'b', 'w', 'e'].map(k => (
          <Card key={k} title={`${MEANING[k][0]} and LST`}>
            <TrendChart color={MEANING[k][2]} padLeft={k === 'e' ? 0.3 : 0} points={landmarks.map(c => ({ x: c[k], y: c.mean, label: c.city }))} range={[Math.min(...col[k]), Math.max(...col[k])]} line={fit(col[k], col.t)} xLabel={VARS[k]} yLabel="LST (°C)" />
            <p className="note">{level === 'record' && year === '0' ? MEANING[k][1] : `This view shows a ${verdict(pearson(col[k], col.t)).toLowerCase()} link.`}</p>
          </Card>
        ))}
      </div>
      <Card title="Correlation heatmap" className="narrow">
        <Heatmap rows={names} cols={names} values={matrix} lo={-1} mid={0} hi={1} />
      </Card>
    </Page>
  );
}

export function Compare({ model, param }) {
  const stats = useMemo(() => cityStats(model, model.records), [model]);
  const byId = useMemo(() => new Map(stats.map(c => [c.id, c])), [stats]);
  const [picks, setPicks] = useState(() => {
    const id = n => model.cities.find(c => c.city === n)?.id;
    return (param != null ? [param, id('Delhi')] : [id('Delhi'), id('Mumbai'), id('Bangalore')]).filter((v, i, a) => v != null && a.indexOf(v) === i).map((v, i) => [v, i]);
  });
  const add = id => { if (picks.length < 5 && !picks.some(p => p[0] === id)) setPicks([...picks, [id, [0, 1, 2, 3, 4].find(s => !picks.some(p => p[1] === s))]]); };
  const chosen = picks.map(([id, slot]) => ({ ...byId.get(id), color: SERIES[slot], monthly: monthly(model.records.filter(r => r.c === id)) }));
  const metrics = [['mean', 'Average LST (°C)', 2], ['min', 'Minimum LST (°C)', 2], ['max', 'Maximum LST (°C)', 2], ['v', 'NDVI', 3], ['b', 'NDBI', 3], ['w', 'NDWI', 3], ['e', 'Elevation (m)', 0]];
  return (
    <Page title="City comparison" lead="Compare two to five cities."
      filters={<CitySearch label={picks.length >= 5 ? 'Limit of 5 reached' : 'Add a city'} cities={picks.length >= 5 ? [] : model.cities} exclude={picks.map(p => p[0])} onPick={add} />}>
      <div className="chips">{chosen.map(c => <button key={c.id} onClick={() => setPicks(picks.filter(p => p[0] !== c.id))} aria-label={`Remove ${c.label}`}><i style={{ background: c.color }} />{c.label} <span>✕</span></button>)}</div>
      {chosen.length < 2 ? <Card><Empty>Add at least two cities to compare them.</Empty></Card> : <>
        <Card title="Statistics"><DataTable head={['Measure', ...chosen.map(c => c.label)]} rows={[...metrics.map(([k, n, d]) => [n, ...chosen.map(c => fmt(c[k], d))]), ['Records', ...chosen.map(c => c.n)]]} /></Card>
        <Card title="Monthly LST" sub="Gaps mean no records">
          <LineChart labels={MONTHS} series={chosen.map(c => ({ name: c.label, color: c.color, values: c.monthly }))} height={300} />
          <Legend items={chosen.map(c => [c.label, c.color])} />
        </Card>
      </>}
    </Page>
  );
}

function describe(s, all, names) {
  if (s.count === 1) return ['High-altitude outlier', `${names[0]} sits far higher and colder than the rest.`];
  const other = all.find(o => o.count > 1 && o.cluster !== s.cluster);
  return s.means['LST (°C)'] < other.means['LST (°C)']
    ? ['Greener, cooler', 'More vegetation, less built-up surface and lower LST.']
    : ['Built-up, warmer', 'Less vegetation, more built-up surface and higher LST.'];
}

export function Clusters({ model, analysis }) {
  const { clusters } = analysis;
  const stats = useMemo(() => cityStats(model, model.records), [model]);
  const [hide, setHide] = useState(false), [active, setActive] = useState('all'), [x, setX] = useState('e'), [y, setY] = useState('t'), [q, setQ] = useState('');
  const find = m => stats.find(c => c.city === m.city && c.state === m.state);
  const members = clusters.members.map(m => ({ ...find(m), cluster: m.cluster, z: m.z }));
  const info = Object.fromEntries(clusters.summary.map(c => [c.cluster, describe(c, clusters.summary, members.filter(m => m.cluster === c.cluster).map(m => m.label))]));
  const singles = clusters.summary.filter(s => s.count === 1).map(s => s.cluster);
  const shown = members.filter(m => (!hide || !singles.includes(m.cluster)) && (active === 'all' || m.cluster === +active));
  const listed = shown.filter(m => `${m.city} ${m.state}`.toLowerCase().includes(q.trim().toLowerCase()));
  const axis = Object.entries(VARS);
  return (
    <Page title="K-Means city clusters" lead={`Cities grouped by environmental features (k = ${clusters.k} model averages)`}
      filters={<div className="cluster-controls"><Segmented value={active} onChange={setActive} options={[['all', 'All'], ...clusters.summary.map(s => [String(s.cluster), `Cluster ${s.cluster}`])]} />
        <label className="check"><input type="checkbox" checked={hide} onChange={e => setHide(e.target.checked)} /> Hide single-city outliers</label></div>}>
      <div className="grid three">{clusters.summary.map(s => (
        <Card key={s.cluster} className="cluster" title={<><i style={{ background: CLUSTER_COLORS[s.cluster] }} />Cluster {s.cluster}: {info[s.cluster][0]}</>}
          actions={<span className="count">{s.count} {s.count === 1 ? 'city' : 'cities'}</span>}>
          <p className="summary">{info[s.cluster][1]}</p>
          <dl className="kv">{Object.entries(s.means).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{fmt(v, k === 'Elevation (m)' ? 0 : 2)}</dd></div>)}</dl>
        </Card>))}</div>
      <Card title="Cluster map of cities" actions={<><Select label="X" value={x} onChange={setX} options={axis} /><Select label="Y" value={y} onChange={setY} options={axis} /></>}>
          {shown.length ? <Scatter height={320} r={5} points={shown.map(m => ({ x: m[x], y: m[y], label: `${m.label} (cluster ${m.cluster})`, color: CLUSTER_COLORS[m.cluster] }))} xLabel={VARS[x]} yLabel={VARS[y]} /> : <Empty>Nothing to show: the selected cluster is hidden.</Empty>}
          <Legend items={clusters.summary.map(s => [`Cluster ${s.cluster}`, CLUSTER_COLORS[s.cluster]])} />
        </Card>
      <Accordion title="Cluster members" sub={`${shown.length} cities`}>
        <input className="text" placeholder="Filter members…" aria-label="Filter cluster members" value={q} onChange={e => setQ(e.target.value)} />
        {listed.length ? <div className="table-wrap tall"><table><thead><tr>{['City', 'State', 'Cluster', 'LST', 'NDVI', 'NDBI', 'NDWI', 'Elevation'].map(h => <th key={h}>{h}</th>)}</tr></thead>
          <tbody>{listed.map(m => <tr key={m.id}><td>{m.label}</td><td>{m.state}</td><td><i className="dot" style={{ background: CLUSTER_COLORS[m.cluster] }} />{m.cluster}</td><td>{fmt(m.mean)}</td><td>{fmt(m.v, 3)}</td><td>{fmt(m.b, 3)}</td><td>{fmt(m.w, 3)}</td><td>{m.e}</td></tr>)}</tbody></table></div> : <Empty>No cluster member matches.</Empty>}
      </Accordion>
    </Page>
  );
}
