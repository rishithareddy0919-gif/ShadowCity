import React, { useCallback, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { CitySearch } from './ui.jsx';
import { buildModel } from './lib.js';
import { Overview, MapPage, Rankings, Seasonal } from './pages/Explore.jsx';
import { Environment, Compare, Clusters } from './pages/Analyse.jsx';
import { Predict, Performance, Sustainability } from './pages/Act.jsx';

const NAV = [
  ['overview', 'Overview', Overview, 'M4 4h7v7H4zM13 4h7v4h-7zM13 10h7v10h-7zM4 13h7v7H4z'],
  ['map', 'Temperature map', MapPage, 'M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.5C5 14.8 12 21 12 21zM12 12a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z'],
  ['rankings', 'City rankings', Rankings, 'M5 20V10M12 20V4M19 20v-7'],
  ['seasonal', 'Seasonal analysis', Seasonal, 'M4 6h16v14H4zM4 10h16M8 3v5M16 3v5'],
  ['environment', 'Environmental impact', Environment, 'M5 19C5 9 12 4 20 4c0 9-5 15-15 15zM5 19l8-8'],
  ['compare', 'City comparison', Compare, 'M7 4v16M17 4v16M3 8h8M13 16h8'],
  ['predict', 'AI prediction', Predict, 'M12 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2z'],
  ['clusters', 'K-Means clusters', Clusters, 'M7 10a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM17 12a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM10 21a3 3 0 1 0 0-6 3 3 0 0 0 0 6z'],
  ['performance', 'Model performance', Performance, 'M4 4v16h16M7 15l4-5 3 3 5-7'],
  ['sustainability', 'Sustainability', Sustainability, 'M12 3c5 5 7 8 7 11a7 7 0 0 1-14 0c0-3 2-6 7-11z'],
];
const parse = () => {
  const [path, query] = location.hash.replace(/^#\/?/, '').split('?');
  const city = new URLSearchParams(query).get('city');
  return { page: NAV.some(n => n[0] === path) ? path : 'overview', city: city === null ? null : +city };
};

function App() {
  const [route, setRoute] = useState(parse), [state, setState] = useState({}), [menu, setMenu] = useState(false);
  const load = useCallback(async () => {
    setState({});
    try {
      const get = async u => { const r = await fetch(u); if (!r.ok) throw new Error(`${u} returned ${r.status}`); return r.json(); };
      const [data, analysis] = await Promise.all([get('api/data'), get('api/analysis')]);
      setState({ model: buildModel(data), analysis });
    } catch (e) { setState({ error: e.message }); }
  }, []);
  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    let page = parse().page;
    const on = () => { const r = parse(); setRoute(r); setMenu(false); if (r.page !== page) window.scrollTo(0, 0); page = r.page; };
    addEventListener('hashchange', on);
    return () => removeEventListener('hashchange', on);
  }, []);
  const go = (page, city) => { location.hash = `/${page}${city == null ? '' : `?city=${city}`}`; };
  const current = NAV.find(n => n[0] === route.page), View = current[2];
  const city = state.model && route.city != null && state.model.cities[route.city] ? route.city : null;
  return (
    <div className="shell">
      <aside className={menu ? 'open' : ''}>
        <div className="brand">ShadowCity</div>
        <nav>{NAV.map(([key, label, , icon]) => (
          <a key={key} href={`#/${key}`} className={route.page === key ? 'on' : ''} aria-current={route.page === key ? 'page' : undefined}>
            <svg viewBox="0 0 24 24"><path d={icon} /></svg>{label}</a>))}</nav>
        <p className="aside-note">LST = Land Surface Temperature, not air temperature.</p>
      </aside>
      {menu && <div className="scrim" onClick={() => setMenu(false)} />}
      <main>
        <div className="topbar">
          <button className="menu" onClick={() => setMenu(true)} aria-label="Open menu">☰</button>
          <span className="crumb">{current[1]}</span>
          {state.model && <CitySearch cities={state.model.cities} onPick={id => { go('map', id); if (route.page === 'map') dispatchEvent(new CustomEvent('focus-city', { detail: id })); }} placeholder="Find a city on the map…" />}
        </div>
        {state.error ? <div className="state"><h2>Could not load the dashboard data</h2><p>{state.error}</p><button className="primary" onClick={load}>Try again</button></div>
          : !state.model ? <div className="state"><div className="spinner" /><p>Loading dataset and model…</p></div>
            : <View key={route.page} model={state.model} analysis={state.analysis} param={city} go={go} />}
      </main>
    </div>
  );
}
createRoot(document.getElementById('root')).render(<App />);
