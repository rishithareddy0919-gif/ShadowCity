import React, { useEffect, useMemo, useState } from 'react';
import { Page, Card, Stat, Select, Empty, CitySearch, DataTable } from '../ui.jsx';
import { Scatter } from '../charts.jsx';
import { MONTHS, HEAT, VEG, WATER, BUILT, ASH, mean, max, deg, fmt, cityStats, monthly } from '../lib.js';

const PLAIN = { NDVI: 'Vegetation', NDBI: 'Built-up surfaces', NDWI: 'Water index', 'Elevation (m)': 'Elevation', Year: 'Year', Month_Number: 'Month', City: 'City', State: 'State' };
const FIELDS = [['NDVI', 'v', 0.001], ['NDBI', 'b', 0.001], ['NDWI', 'w', 0.001], ['Elevation (m)', 'e', 1]];

export function Predict({ model, param }) {
  const defaults = (id, month) => {
    const c = model.cities[id], rs = model.records.filter(r => r.c === id), m = rs.filter(r => r.m === month);
    const use = m.length ? m : rs, a = k => String(+mean(use.map(r => r[k])).toFixed(4));
    return { cityId: String(id), City: c.city, State: c.state, Month_Number: String(month), NDVI: a('v'), NDBI: a('b'), NDWI: a('w'), 'Elevation (m)': String(c.elevation) };
  };
  const [form, setForm] = useState(() => ({ ...defaults(param ?? model.cities.find(c => c.city === 'Delhi')?.id ?? 0, 5), Year: String(model.years.at(-1)) }));
  const [result, setResult] = useState(null), [errors, setErrors] = useState({}), [busy, setBusy] = useState(false);
  const set = patch => { setForm(f => ({ ...f, ...patch })); setErrors({}); };
  const chooseCity = v => set(v === 'custom' ? { cityId: 'custom', City: '', State: '' } : defaults(+v, +form.Month_Number));
  const chooseMonth = v => set(form.cityId === 'custom' ? { Month_Number: v } : defaults(+form.cityId, +v));
  const states = [...new Set(model.cities.map(c => c.state))].sort();

  const submit = async e => {
    e.preventDefault();
    const missing = [...FIELDS.map(f => f[0]), 'Year', 'City', 'State'].filter(k => String(form[k]).trim() === '');
    if (missing.length) return setErrors(Object.fromEntries(missing.map(k => [k, 'Required.'])));
    setBusy(true); setErrors({});
    try {
      const { cityId, ...body } = form;
      const res = await fetch('api/predict', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const json = await res.json();
      if (!res.ok) { setErrors(json.errors || { model: 'Prediction failed.' }); setResult(null); }
      else setResult({ ...json, form: { ...form } });
    } catch { setErrors({ model: 'Could not reach the server. Check that run.py is still running.' }); setResult(null); }
    finally { setBusy(false); }
  };

  const stale = result && JSON.stringify(result.form) !== JSON.stringify(form);
  let detail = null;
  if (result) {
    const i = result.inputs;
    const city = model.cities.find(c => c.city === i.City && c.state === i.State);
    const seen = city ? model.records.filter(r => r.c === city.id && r.m === i.Month_Number).map(r => r.t) : [];
    const top = [...result.contributions].sort((a, b) => Math.abs(b.value) - Math.abs(a.value)).slice(0, 4);
    const biggest = Math.max(...top.map(c => Math.abs(c.value))) || 1;
    const warning = city?.heldOut ? 'The model was not trained on this city.'
      : !result.city_known || !result.state_known ? 'City or state is new to the model.'
        : result.outside_training_data.length ? `Outside the data range: ${result.outside_training_data.join(', ')}.` : null;
    detail = <div className="result">
      <div className="big">{deg(result.prediction, 2)}<small>predicted land surface temperature</small></div>
      <p className="context">{seen.length ? <>{city.label} has averaged <b>{deg(mean(seen), 1)}</b> in {MONTHS[i.Month_Number - 1]}.</> : 'No recorded history for this city and month.'}</p>
      {stale && <p className="note warn">Inputs changed. Press Predict to update.</p>}
      {warning && <p className="note warn">{warning}</p>}
      <h3>Top factors</h3>
      <ul className="factors">{top.map(c => {
        const up = c.value >= 0;
        return <li key={c.name}>
          <div><span>{PLAIN[c.name]}</span><b className={up ? 'up' : 'down'}>{up ? '▲ raises' : '▼ lowers'} {Math.abs(c.value).toFixed(2)}°C</b></div>
          <div className="track"><i className={up ? 'up' : 'down'} style={{ width: `${(Math.abs(c.value) / biggest) * 100}%` }} /></div>
        </li>;
      })}</ul>
    </div>;
  }
  const input = (name, step) => <label className="field" key={name}><span>{name}</span><input type="number" step="any" inputMode="decimal" value={form[name]} onChange={e => set({ [name]: e.target.value })} />{errors[name] && <em>{errors[name]}</em>}</label>;
  return (
    <Page title="AI temperature prediction" lead="City presets fill in average readings.">
      <div className="grid two">
        <Card title="Inputs"><form onSubmit={submit} noValidate className="form">
          <Select label="City preset" value={form.cityId} onChange={chooseCity} options={[...model.cities.map(c => [String(c.id), `${c.city}, ${c.state}`]), ['custom', 'Other city (type it)']]} />
          <Select label="Month" value={form.Month_Number} onChange={chooseMonth} options={MONTHS.map((m, i) => [String(i + 1), m])} />
          <label className="field"><span>City</span><input value={form.City} onChange={e => set({ City: e.target.value, cityId: 'custom' })} />{errors.City && <em>{errors.City}</em>}</label>
          <label className="field"><span>State</span><input list="states" value={form.State} onChange={e => set({ State: e.target.value, cityId: 'custom' })} />{errors.State && <em>{errors.State}</em>}</label>
          <datalist id="states">{states.map(s => <option key={s} value={s} />)}</datalist>
          {FIELDS.map(([n, , s]) => input(n, s))}
          {input('Year', 1)}
          <button className="primary" disabled={busy}>{busy ? 'Predicting…' : 'Predict LST'}</button>
          {(errors.model || errors.body) && <p className="note warn">{errors.model || errors.body}</p>}
        </form></Card>
        <Card title="Result">{detail || <Empty>Fill in the inputs and press Predict.</Empty>}</Card>
      </div>
    </Page>
  );
}

export function Performance({ analysis }) {
  const { random_split: rs, unseen: u } = analysis;
  return (
    <Page title="Model performance" lead="Saved model, tested on unseen cities.">
      <div className="stats three">
        <Stat label="MAE" value={deg(u.mae, 3)} note="Lower is better" />
        <Stat label="RMSE" value={deg(u.rmse, 3)} note="Penalises large misses" />
        <Stat label="R² score" value={fmt(u.r2, 4)} note="1 is a perfect fit" color={HEAT} />
      </div>
      <Card title="Algorithm Comparison" sub="Random 80/20 split, a separate test">
        <DataTable head={['Model', 'MAE (°C)', 'RMSE (°C)', 'R²']} rows={rs.models.map(m => [m.name, fmt(m.mae, 4), fmt(m.rmse, 4), fmt(m.r2, 4)])} />
      </Card>
      <Card title="Actual vs Predicted LST (Saved Model)" sub="Dashed line = perfect prediction">
        <Scatter height={400} diagonal points={u.points.map(([a, p, c]) => ({ x: a, y: p, label: c }))} xLabel="Actual LST (°C)" yLabel="Predicted LST (°C)" />
      </Card>
    </Page>
  );
}

const ICONS = {
  alert: 'M12 4l9 16H3zM12 10v4M12 17v.5',
  ok: 'M4 12l5 5L20 6',
};
const Icon = ({ name }) => <svg className="icon" viewBox="0 0 24 24" aria-hidden="true"><path d={ICONS[name]} /></svg>;

export function Sustainability({ model, param, go }) {
  const stats = useMemo(() => cityStats(model, model.records), [model]);
  const [id, setId] = useState(param ?? [...stats].sort((a, b) => b.mean - a.mean)[0].id);
  useEffect(() => { if (param != null) setId(param); }, [param]);
  const c = stats.find(s => s.id === id);
  const pct = k => (100 * stats.filter(s => s[k] < c[k]).length) / (stats.length - 1);
  const months = monthly(model.records.filter(r => r.c === id));
  const peak = months.indexOf(max(months.filter(v => v != null)));
  const p = { t: pct('mean'), v: pct('v'), b: pct('b'), w: pct('w') };
  const high = extreme => (extreme ? 'High' : 'Medium');
  const recs = [];
  if (p.t >= 66) recs.push({ title: 'Heat action for hottest months', priority: high(p.t >= 85),
    concern: `Hotter than ${fmt(p.t, 0)}% of cities (mean ${deg(c.mean)}).`,
    issue: `Peaks in ${MONTHS[peak]} at ${deg(months[peak])}`, action: ['Shade and cool resting places', 'Shift outdoor work hours before the peak'] });
  if (p.v <= 33) recs.push({ title: 'Increase vegetation cover', priority: high(p.v <= 15),
    concern: `Low vegetation: NDVI ${fmt(c.v, 3)}, above only ${fmt(p.v, 0)}% of cities.`,
    issue: 'Little shade and natural cooling', action: ['Street trees and pocket parks', 'Protect existing green land'] });
  if (p.b >= 66) recs.push({ title: 'Cool built-up surfaces', priority: high(p.b >= 85),
    concern: `High built-up signal: NDBI ${fmt(c.b, 3)}, above ${fmt(p.b, 0)}% of cities.`,
    issue: 'Built-up readings tend to be hotter', action: ['Reflective or green roofs', 'Lighter, permeable paving'] });
  if (p.w <= 33) recs.push({ title: 'Protect water and green spaces', priority: high(p.w <= 15),
    concern: `Low water index: NDWI ${fmt(c.w, 3)}. Confirm with local data.`,
    issue: 'Weak surface-water signal', action: ['Restore ponds and wetlands', 'Harvest rainwater'] });
  return (
    <Page title="Sustainability" lead="Suggested actions need local assessment."
      filters={<CitySearch label="City" cities={model.cities} onPick={v => { setId(v); go('sustainability', v); }} />}>
      <div className="stats four">
        <Stat label="City" value={c.label} note={c.state} />
        <Stat label="Mean LST" color={HEAT} value={deg(c.mean, 2)} note={`peaks in ${MONTHS[peak]}`} />
        <Stat label="NDVI / NDBI" value={`${fmt(c.v, 2)} / ${fmt(c.b, 2)}`} />
        <Stat label="Elevation" value={`${c.e} m`} />
      </div>
      <div className="grid two">
        <Card title="Environmental profile" sub="Share of other cities with a lower value">
          <ul className="profile">{[['LST', p.t, HEAT], ['NDVI', p.v, VEG], ['NDBI', p.b, BUILT], ['NDWI', p.w, WATER], ['Elevation', pct('e'), ASH]].map(([label, v, color]) => (
            <li key={label}><span>{label}</span><div className="track"><i style={{ width: `${v}%`, background: color }} /></div><b className="pill">{fmt(v, 0)}%</b></li>))}</ul>
        </Card>
        <Card title="Key concerns">
          {recs.length ? <ul className="alerts">{recs.map(r => <li key={r.title} className={r.priority}><Icon name="alert" /><span>{r.concern}</span></li>)}</ul>
            : <ul className="alerts"><li className="fine"><Icon name="ok" /><span>No indicator is in a concerning third of cities.</span></li></ul>}
        </Card>
      </div>
      {recs.length > 0 && <div className="grid two">{recs.map(r => (
        <Card key={r.title} title={r.title}>
          <ul className="action">
            <li><span>Priority</span><div><b className={`pill ${r.priority}`}>{r.priority}</b></div></li>
            <li><span>Issue</span><div>{r.issue}</div></li>
            <li><span>Recommended action</span><ul>{r.action.map(a => <li key={a}>{a}</li>)}</ul></li>
          </ul>
        </Card>))}</div>}
    </Page>
  );
}
