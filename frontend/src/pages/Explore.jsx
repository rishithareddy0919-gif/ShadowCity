import React, { useEffect, useMemo, useState } from 'react';
import { Page, Card, Stat, Select, Segmented, Empty, CitySearch, DataTable, Legend } from '../ui.jsx';
import { BarChart, LineChart, HBars } from '../charts.jsx';
import CityMap from '../Map.jsx';
import { MONTHS, SEASONS, HEAT, VEG, WATER, ASH, mean, min, max, deg, fmt, cityStats, filterRecords, monthly, quantile, diverging } from '../lib.js';

const yearOptions = m => [['0', 'All years'], ...m.years.map(y => [String(y), String(y)])];
const monthOptions = [['0', 'All months'], ...MONTHS.map((n, i) => [String(i + 1), n])];
const rankItems = (list, color, go) => list.map(c => ({ key: c.id, label: c.label, value: c.mean, color, hint: `${c.state} · ${c.n} records`, onClick: () => go(c.id) }));

export function Overview({ model, go }) {
  const { records } = model;
  const s = useMemo(() => {
    const t = records.map(r => r.t), cities = cityStats(model, records).sort((a, b) => b.mean - a.mean);
    const lo = Math.floor(min(t) / 3) * 3, bins = Array.from({ length: Math.ceil((max(t) - lo) / 3 + 0.001) }, (_, i) => lo + i * 3);
    const counts = bins.map(b => t.filter(v => v >= b && v < b + 3).length);
    return { t, cities, bins, counts, months: monthly(records), hottest: records.reduce((a, r) => (r.t > a.t ? r : a)), coldest: records.reduce((a, r) => (r.t < a.t ? r : a)) };
  }, [model]);
  const open = id => go('map', id);
  const where = x => `${model.cities[x.c].label}, ${MONTHS[x.m - 1]} ${x.y}`;
  return (
    <Page title="Urban heat at a glance" lead={`Land Surface Temperature, ${model.years[0]}–${model.years.at(-1)}.`}>
      <div className="stats">
        <Stat label="Total records" value={records.length.toLocaleString()} />
        <Stat label="Cities" value={model.cities.length} note={`${new Set(model.cities.map(c => c.state)).size} states`} />
        <Stat label="Average LST" value={deg(mean(s.t), 2)} color={HEAT} />
        <Stat label="Maximum LST" value={deg(max(s.t), 2)} color={HEAT} note={where(s.hottest)} />
        <Stat label="Minimum LST" value={deg(min(s.t), 2)} color={WATER} note={where(s.coldest)} />
        <Stat label="Average NDVI" value={fmt(mean(records.map(x => x.v)), 3)} color={VEG} />
        <Stat label="Average NDBI" value={fmt(mean(records.map(x => x.b)), 3)} />
        <Stat label="Average NDWI" value={fmt(mean(records.map(x => x.w)), 3)} color={WATER} />
      </div>
      <div className="grid two">
        <Card title="Temperature distribution" sub="Records per 3 °C band" table={{ head: ['Band °C', 'Records'], rows: s.bins.map((b, i) => [`${b} to ${b + 3}`, s.counts[i]]) }}>
          <BarChart labels={s.bins.map(String)} values={s.counts} unit=" records" digits={0} />
        </Card>
        <Card title="Monthly trend" table={{ head: ['Month', 'LST °C'], rows: MONTHS.map((m, i) => [m, fmt(s.months[i])]) }}>
          <LineChart labels={MONTHS} series={[{ name: 'Average LST', color: HEAT, values: s.months }]} height={240} />
        </Card>
        <Card title="5 hottest cities" sub="Mean LST"><HBars items={rankItems(s.cities.slice(0, 5), HEAT, open)} /></Card>
        <Card title="5 coolest cities" sub="Mean LST"><HBars items={rankItems(s.cities.slice(-5).reverse(), WATER, open)} /></Card>
      </div>
    </Page>
  );
}

export function MapPage({ model, param, go }) {
  const [year, setYear] = useState('0'), [month, setMonth] = useState('0'), [metric, setMetric] = useState('mean');
  const selected = param, [focus, setFocus] = useState(param);
  useEffect(() => {
    const on = e => setFocus(e.detail);
    addEventListener('focus-city', on);
    return () => removeEventListener('focus-city', on);
  }, []);
  const stats = useMemo(() => cityStats(model, filterRecords(model.records, +year, +month)), [model, year, month]);
  const values = stats.map(c => c[metric]);
  const scale = stats.length ? { lo: quantile(values, 0.05), mid: mean(values), hi: quantile(values, 0.95) } : null;
  const points = useMemo(() => stats.map(c => ({ ...c, color: diverging(c[metric], scale.lo, scale.mid, scale.hi), tooltip: `${c.label}, ${c.state}: ${deg(c[metric], 2)}` })), [stats, metric]);
  const city = stats.find(c => c.id === selected);
  const pick = id => { go('map', id); };
  const search = id => { go('map', id); setFocus(id); };
  return (
    <Page title="Temperature map" lead="LST by city. Select a marker for details."
      filters={<>
        <Segmented label="Statistic" value={metric} onChange={setMetric} options={[['mean', 'Mean'], ['min', 'Minimum'], ['max', 'Maximum']]} />
        <Select label="Year" value={year} onChange={setYear} options={yearOptions(model)} />
        <Select label="Month" value={month} onChange={setMonth} options={monthOptions} />
        <CitySearch label="City" cities={model.cities} onPick={search} />
      </>}>
      {+year > 0 && +month > 0 && <p className="note">Single month selected: mean, minimum and maximum match.</p>}
      <div className="grid map-grid">
        <Card>
          {stats.length ? <>
            <CityMap points={points} selected={selected} onSelect={pick} focus={focus} />
            <div className="scale"><span>≤ {deg(scale.lo)}</span><i /><span>≥ {deg(scale.hi)}</span><small>Grey = city average {deg(scale.mid)} · ends = 5th and 95th percentile · {stats.length}/{model.cities.length} cities</small></div>
          </> : <Empty>No records for this year and month.</Empty>}
        </Card>
        <Card title={city ? city.label : model.cities[selected]?.label || 'City details'} sub={city?.state || model.cities[selected]?.state}>
          {city ? <>
            <div className="big" style={{ color: diverging(city[metric], scale.lo, scale.mid, scale.hi) }}>{deg(city[metric], 2)}<small>{metric} LST</small></div>
            <DataTable head={['Statistic', 'Value']} rows={[['Mean LST', deg(city.mean, 2)], ['Minimum LST', deg(city.min, 2)], ['Maximum LST', deg(city.max, 2)], ['NDVI', fmt(city.v, 3)], ['NDBI', fmt(city.b, 3)], ['NDWI', fmt(city.w, 3)], ['Elevation', `${city.e} m`], ['Latitude', city.lat], ['Longitude', city.lon], ['Records used', city.n]]} />
          </> : <Empty>{selected == null ? 'Click a marker or search for a city.' : 'This city has no records for the selected filters.'}</Empty>}
        </Card>
      </div>
    </Page>
  );
}

export function Rankings({ model, go }) {
  const [year, setYear] = useState('0'), [n, setN] = useState('10'), [q, setQ] = useState(''), [sort, setSort] = useState(['mean', -1]);
  const stats = useMemo(() => cityStats(model, filterRecords(model.records, +year, 0)).sort((a, b) => b.mean - a.mean).map((c, i) => ({ ...c, rank: i + 1 })), [model, year]);
  const rows = stats.filter(c => `${c.city} ${c.state}`.toLowerCase().includes(q.trim().toLowerCase()))
    .sort((a, b) => (a[sort[0]] > b[sort[0]] ? 1 : a[sort[0]] < b[sort[0]] ? -1 : 0) * sort[1]);
  const open = id => go('map', id);
  const domain = [0, max(stats.map(c => c.mean))];
  const heads = [['rank', 'Rank'], ['label', 'City'], ['state', 'State'], ['mean', 'Mean'], ['min', 'Min'], ['max', 'Max'], ['std', 'Std dev'], ['n', 'Records']];
  return (
    <Page title="City temperature rankings" lead="Ranked by mean LST."
      filters={<><Segmented label="Show" value={n} onChange={setN} options={['5', '10', '15', '20'].map(v => [v, `Top ${v}`])} />
        <Select label="Year" value={year} onChange={setYear} options={yearOptions(model)} /></>}>
      <div className="grid two">
        <Card title={`${n} hottest`}><HBars domain={domain} items={rankItems(stats.slice(0, +n), HEAT, open)} /></Card>
        <Card title={`${n} coolest`}><HBars domain={domain} items={rankItems(stats.slice(-n).reverse(), WATER, open)} /></Card>
      </div>
      <Card title="All cities" actions={<input className="text" placeholder="Filter by city or state…" aria-label="Filter rankings" value={q} onChange={e => setQ(e.target.value)} />}>
        {rows.length ? <div className="table-wrap tall"><table>
          <thead><tr>{heads.map(([k, t]) => <th key={k}><button className="th" onClick={() => setSort([k, sort[0] === k ? -sort[1] : (k === 'label' || k === 'state' || k === 'rank' ? 1 : -1)])}>{t}{sort[0] === k ? (sort[1] > 0 ? ' ↑' : ' ↓') : ''}</button></th>)}</tr></thead>
          <tbody>{rows.map(c => <tr key={c.id} className="click" onClick={() => open(c.id)}><td>{c.rank}</td><td>{c.label}</td><td>{c.state}</td><td><b>{fmt(c.mean)}</b></td><td>{fmt(c.min)}</td><td>{fmt(c.max)}</td><td>{fmt(c.std)}</td><td>{c.n}</td></tr>)}</tbody>
        </table></div> : <Empty>No city matches “{q}”.</Empty>}
      </Card>
    </Page>
  );
}

export function Seasonal({ model }) {
  const [year, setYear] = useState('0'), [city, setCity] = useState(null);
  const base = useMemo(() => (city == null ? model.records : model.records.filter(r => r.c === city)), [model, city]);
  const sel = useMemo(() => filterRecords(base, +year, 0), [base, year]);
  const all = monthly(base), cur = monthly(sel);
  const known = cur.filter(v => v != null);
  const hi = cur.indexOf(max(known)), lo = cur.indexOf(min(known));
  const annual = model.years.map(y => mean(base.filter(r => r.y === y).map(r => r.t)));
  const season = (rs, months) => mean(rs.filter(r => months.includes(r.m)).map(r => r.t));
  return (
    <Page title="Seasonal analysis" lead={city == null ? 'All cities' : `${model.cities[city].label}, ${model.cities[city].state}`}
      filters={<><Segmented label="Year" value={year} onChange={setYear} options={[['0', 'All'], ...model.years.map(y => [String(y), String(y)])]} />
        <CitySearch label="City (optional)" cities={model.cities} onPick={setCity} />
        {city != null && <button className="ghost" onClick={() => setCity(null)}>Clear city</button>}</>}>
      <div className="stats three">
        <Stat label="Hottest month" value={MONTHS[hi]} note={deg(cur[hi], 2)} color={HEAT} />
        <Stat label="Coolest month" value={MONTHS[lo]} note={deg(cur[lo], 2)} color={WATER} />
        <Stat label="Average LST" value={deg(mean(sel.map(r => r.t)), 2)} note={year === '0' ? 'all years' : year} />
      </div>
      <div className="grid two">
        <Card title="Monthly average LST" sub={year === '0' ? undefined : `${year} vs all years`}>
          <LineChart labels={MONTHS} series={year === '0' ? [{ name: 'All years', color: HEAT, values: all }] : [{ name: year, color: HEAT, values: cur }, { name: 'All years', color: ASH, dash: '5 4', values: all }]} />
          {year !== '0' && <Legend items={[[year, HEAT], ['All years (dashed)', ASH]]} />}
        </Card>
        <Card title="Year-wise average">
          <BarChart labels={model.years.map(String)} values={annual} unit="°C" digits={2} colors={model.years.map(y => (year === '0' || +year === y ? HEAT : '#3a3a3a'))} />
          <p className="note">Some months are missing, so small yearly gaps are not trends.</p>
        </Card>
        <Card title="Season comparison" sub="Jan–Feb · Mar–May · Jun–Sep · Oct–Dec">
          <BarChart labels={SEASONS.map(s => s[0])} values={SEASONS.map(([, m]) => season(sel, m))} unit="°C" digits={2} />
        </Card>
        <Card title="Seasons by year" sub="LST (°C)">
          <DataTable head={['Year', ...SEASONS.map(s => s[0])]} rows={model.years.map(y => [y, ...SEASONS.map(([, m]) => fmt(season(base.filter(r => r.y === y), m)))])} />
        </Card>
      </div>
    </Page>
  );
}
