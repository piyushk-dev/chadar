import { useEffect, useRef } from 'react';
import maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { MAP_KEY, REGION } from './api.js';

const BELOW = new Set(['DSK', 'CHG', 'LNG']);
const LADAKH = [[75.55, 33.25], [78.1, 35.05]];

function styleUrl() {
  if (MAP_KEY) {
    return `https://maps.geo.${REGION}.amazonaws.com/v2/styles/Hybrid/descriptor?key=${MAP_KEY}&political-view=IND`;
  }
  return {
    version: 8,
    sources: { osm: { type: 'raster', tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'], tileSize: 256, attribution: '© OpenStreetMap' } },
    layers: [{ id: 'osm', type: 'raster', source: 'osm' }],
  };
}

// villages: [{code,name,lat,lon}], marks: { [code]: { kind: 'sos'|'out', label } }
const DEFAULT_LEGEND = [['var(--maroon)', 'SOS open'], ['var(--ochre)', 'Outage', true], ['var(--ink-2)', 'Village']];

export default function MapView({ villages, marks, focus, legend = DEFAULT_LEGEND }) {
  const el = useRef(null);
  const map = useRef(null);
  const markers = useRef({});

  useEffect(() => {
    const m = new maplibregl.Map({ container: el.current, style: styleUrl(), bounds: LADAKH, attributionControl: { compact: true } });
    m.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
    map.current = m;
    const ro = new ResizeObserver(() => m.resize());
    ro.observe(el.current);
    return () => { ro.disconnect(); m.remove(); markers.current = {}; };
  }, []);

  useEffect(() => {
    const m = map.current;
    if (!m) return;
    for (const v of villages) {
      const mark = marks[v.code];
      const cls = `mk ${mark?.kind || ''} ${BELOW.has(v.code) ? 'below' : ''}`;
      const html = `<i></i><span>${v.name}${mark?.label ? ` <b>${mark.label}</b>` : ''}</span>`;
      let mk = markers.current[v.code];
      if (!mk) {
        const wrap = document.createElement('div');
        wrap.appendChild(document.createElement('div'));
        mk = new maplibregl.Marker({ element: wrap, anchor: 'left', offset: [-6, 0] }).setLngLat([v.lon, v.lat]).addTo(m);
        markers.current[v.code] = mk;
      }
      const d = mk.getElement().firstChild;
      if (d.className !== cls) d.className = cls;
      if (d.innerHTML !== html) d.innerHTML = html;
      mk.getElement().style.zIndex = mark?.kind === 'sos' ? 3 : mark ? 2 : 1;
    }
    // Remove markers for places no longer in the list.
    for (const code of Object.keys(markers.current)) {
      if (!villages.some((v) => v.code === code)) { markers.current[code].remove(); delete markers.current[code]; }
    }
  }, [villages, marks]);

  useEffect(() => {
    if (!focus || !map.current) return;
    map.current.flyTo({ center: [focus.lon, focus.lat], zoom: 9, speed: 1.4 });
  }, [focus]);

  return (
    <div className="map" ref={el}>
      <div className="maplegend">
        {legend.map(([c, l, sq]) => <span key={l}><i style={{ background: c, borderRadius: sq ? 2 : '50%' }} />{l}</span>)}
      </div>
      <div className="mapnote">{MAP_KEY ? 'Map: Amazon Location Service' : 'Map: OpenStreetMap (local)'}</div>
    </div>
  );
}
