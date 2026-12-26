import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useWidth } from './ui.jsx';

// A small Web-Mercator slippy map: raster tiles with SVG markers on top.
const project = (lat, lon) => {
  const s = Math.sin((lat * Math.PI) / 180);
  return [(lon + 180) / 360, 0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)];
};
const HEIGHT = 560;

export default function CityMap({ points, selected, onSelect, focus }) {
  const [ref, w] = useWidth();
  const [view, setView] = useState(null); // {x, y, z}: centre in 0..1 world units
  const [tiles, setTiles] = useState('loading');
  const pointers = useRef(new Map()), moved = useRef(false);

  const fitAll = useCallback(() => {
    if (!w || !points.length) return;
    const p = points.map(c => project(c.lat, c.lon));
    const xs = p.map(a => a[0]), ys = p.map(a => a[1]);
    const dx = Math.max(...xs) - Math.min(...xs) || 0.01, dy = Math.max(...ys) - Math.min(...ys) || 0.01;
    const z = Math.min(8, Math.log2(Math.min((w - 60) / (256 * dx), (HEIGHT - 60) / (256 * dy))));
    setView({ x: (Math.max(...xs) + Math.min(...xs)) / 2, y: (Math.max(...ys) + Math.min(...ys)) / 2, z });
  }, [w, points]);

  // Refit when the container is resized or the set of cities with data changes.
  const ids = points.map(p => p.id).join();
  useEffect(() => { fitAll(); }, [w, ids]); // eslint-disable-line
  // Declared after the fit so that a chosen city wins over the fit.
  useEffect(() => {
    const c = points.find(p => p.id === focus);
    if (c && w) { const [x, y] = project(c.lat, c.lon); setView(v => ({ x, y, z: Math.max(v?.z ?? 6, 6.5) })); }
  }, [focus, w]); // eslint-disable-line

  const zoomAt = useCallback((dz, px, py) => setView(v => {
    if (!v) return v;
    const z = Math.max(3, Math.min(12, v.z + dz)), a = 256 * 2 ** v.z, b = 256 * 2 ** z;
    const ox = px - w / 2, oy = py - HEIGHT / 2;
    return { x: v.x + ox / a - ox / b, y: v.y + oy / a - oy / b, z };
  }), [w]);

  useEffect(() => {
    const el = ref.current;
    const wheel = e => { e.preventDefault(); const r = el.getBoundingClientRect(); zoomAt(-e.deltaY * 0.0025, e.clientX - r.left, e.clientY - r.top); };
    el.addEventListener('wheel', wheel, { passive: false });
    return () => el.removeEventListener('wheel', wheel);
  }, [ref, zoomAt]);

  const move = e => {
    const prev = pointers.current.get(e.pointerId);
    if (!prev) return;
    const now = [e.clientX, e.clientY];
    if (pointers.current.size === 2) {
      const other = [...pointers.current].find(([id]) => id !== e.pointerId)[1];
      const d0 = Math.hypot(prev[0] - other[0], prev[1] - other[1]), d1 = Math.hypot(now[0] - other[0], now[1] - other[1]);
      const r = ref.current.getBoundingClientRect();
      if (d0 && d1) zoomAt(Math.log2(d1 / d0), (now[0] + other[0]) / 2 - r.left, (now[1] + other[1]) / 2 - r.top);
      moved.current = true;
    } else {
      const dx = now[0] - prev[0], dy = now[1] - prev[1];
      if (Math.abs(dx) + Math.abs(dy) > 2) moved.current = true;
      setView(v => v && { ...v, x: v.x - dx / (256 * 2 ** v.z), y: v.y - dy / (256 * 2 ** v.z) });
    }
    pointers.current.set(e.pointerId, now);
  };

  let layer = null, markers = null;
  if (view && w) {
    const tz = Math.floor(view.z), n = 2 ** tz, size = 256 * 2 ** (view.z - tz), world = size * n;
    const left = view.x * world - w / 2, top = view.y * world - HEIGHT / 2, list = [];
    for (let i = Math.floor(left / size); i <= Math.floor((left + w) / size); i++)
      for (let j = Math.floor(top / size); j <= Math.floor((top + HEIGHT) / size); j++) {
        if (i < 0 || j < 0 || i >= n || j >= n) continue;
        list.push(<img key={`${tz}/${i}/${j}`} alt="" draggable="false"
          src={`https://${'abc'[(i + j) % 3]}.tile.openstreetmap.org/${tz}/${i}/${j}.png`}
          referrerPolicy="strict-origin-when-cross-origin"
          style={{ left: i * size - left, top: j * size - top, width: size + 0.5, height: size + 0.5 }}
          onLoad={() => setTiles('ok')} onError={e => { e.target.style.visibility = 'hidden'; setTiles(t => (t === 'ok' ? t : 'failed')); }} />);
      }
    layer = list;
    const grid = [];
    for (let lon = 65; lon <= 100; lon += 5) { const x = project(0, lon)[0] * world - left; grid.push(<g key={'o' + lon}><line className="grid" x1={x} x2={x} y1={0} y2={HEIGHT} /><text x={x + 3} y={HEIGHT - 6}>{lon}°E</text></g>); }
    for (let lat = 5; lat <= 40; lat += 5) { const y = project(lat, 0)[1] * world - top; grid.push(<g key={'a' + lat}><line className="grid" x1={0} x2={w} y1={y} y2={y} /><text x={4} y={y - 3}>{lat}°N</text></g>); }
    const ordered = [...points].sort((a, b) => (a.id === selected) - (b.id === selected));
    markers = <>{tiles !== 'ok' && grid}{ordered.map(c => {
      const [px, py] = project(c.lat, c.lon), x = px * world - left, y = py * world - top;
      return <circle key={c.id} className="marker" cx={x} cy={y} r={c.id === selected ? 11 : 7} fill={c.color}
        stroke={c.id === selected ? '#F2F2F2' : '#0D0D0D'} strokeWidth={c.id === selected ? 2.5 : 1.5} tabIndex="0" role="button" aria-label={c.tooltip}
        onClick={() => !moved.current && onSelect(c.id)} onKeyDown={e => e.key === 'Enter' && onSelect(c.id)}><title>{c.tooltip}</title></circle>;
    })}</>;
  }

  return (
    <div ref={ref} className="map" style={{ height: HEIGHT }}
      onPointerDown={e => { if (e.target.closest('button,a')) return; pointers.current.set(e.pointerId, [e.clientX, e.clientY]); moved.current = false; }}
      onPointerMove={move} onPointerUp={e => pointers.current.delete(e.pointerId)}
      onPointerLeave={e => pointers.current.delete(e.pointerId)} onPointerCancel={e => pointers.current.delete(e.pointerId)}>
      {layer}
      <svg width={w} height={HEIGHT}>{markers}</svg>
      <div className="map-buttons">
        <button onClick={() => zoomAt(0.6, w / 2, HEIGHT / 2)} aria-label="Zoom in">+</button>
        <button onClick={() => zoomAt(-0.6, w / 2, HEIGHT / 2)} aria-label="Zoom out">−</button>
        <button onClick={fitAll} aria-label="Fit all cities" title="Fit all cities">⤢</button>
      </div>
      {tiles === 'failed' && <div className="map-note">Base map unavailable (needs internet). City positions are still accurate.</div>}
      <div className="map-credit">© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors</div>
    </div>
  );
}
