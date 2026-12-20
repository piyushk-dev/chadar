import { useEffect, useMemo, useState } from 'react';
import { api, ago, clock } from './api.js';
import MapView from './MapView.jsx';

// Army aviation bases. Same list as the backend seed.
const BASES = [
  { code: 'B-LEH', name: 'Leh air base', lat: 34.1359, lon: 77.5465 },
  { code: 'B-TOI', name: 'Thoise', lat: 34.6526, lon: 77.3751 },
  { code: 'B-KGL', name: 'Kargil airfield', lat: 34.5243, lon: 76.1557 },
];

const STEPS = [
  ['accept', 'Accept'],
  ['airborne', 'Helicopter airborne'],
  ['picked', 'Patient on board'],
  ['handed', 'Handed to hospital'],
];
const LEGEND = [['var(--maroon)', 'Case sent to the Army'], ['var(--sky)', 'Army aviation base', true]];

function Steps({ step, done }) {
  const at = done ? STEPS.length : STEPS.findIndex(([k]) => k === step) + 1;
  return (
    <ol className="evac">
      {STEPS.map(([k, l], i) => <li key={k} className={i < at ? 'done' : i === at ? 'next' : ''}>{l}</li>)}
    </ol>
  );
}

export default function Liaison() {
  const [key, setKey] = useState(() => sessionStorage.getItem('chadar.lkey') || '');
  const [cases, setCases] = useState(null);
  const [err, setErr] = useState(null);
  const [focus, setFocus] = useState(null);
  const [busy, setBusy] = useState(null);

  async function load(k = key) {
    try {
      const r = await api('/liaison', { headers: { 'x-liaison-key': k } });
      setCases(r.cases); setErr(null); sessionStorage.setItem('chadar.lkey', k);
    } catch (e) { setErr(e.message); setCases(null); }
  }
  useEffect(() => { if (key) load(); }, []); // eslint-disable-line
  useEffect(() => { if (!cases) return undefined; const t = setInterval(() => load(), 4000); return () => clearInterval(t); }, [cases !== null]); // eslint-disable-line

  async function step(ref, action) {
    setBusy(ref);
    try { await api(`/liaison/${ref}/${action}`, { method: 'POST', headers: { 'x-liaison-key': key }, body: {} }); } catch (e) { setErr(e.message); }
    setBusy(null);
    load();
  }

  const villages = useMemo(() => [
    ...BASES,
    ...(cases || []).filter((c) => c.lat && !c.done).map((c) => ({ code: c.code, name: c.village, lat: c.lat, lon: c.lon })),
  ], [cases]);
  const marks = useMemo(() => {
    const m = {};
    for (const b of BASES) m[b.code] = { kind: 'base' };
    for (const c of cases || []) if (!c.done) m[c.code] = { kind: 'sos', label: c.ref };
    return m;
  }, [cases]);

  const open = (cases || []).filter((c) => !c.done);

  return (
    <main className="liaison">
      <div className="army-head">
        <div>
          <h1>Army desk</h1>
          <p className="why">In deep winter a helicopter is often the only way out of a cut-off village. This desk shows only the cases the control room sends for rescue or evacuation: the village, the emergency, a contact number and a flight plan. Every action sends the family an SMS. Every view is written to an audit log.</p>
        </div>
        {cases && <p className="army-count"><b>{open.length}</b> case{open.length === 1 ? '' : 's'} waiting</p>}
      </div>

      {cases === null && (
        <form className="army-key" onSubmit={(e) => { e.preventDefault(); load(); }}>
          <input value={key} onChange={(e) => setKey(e.target.value)} placeholder="Desk key" aria-label="Desk key" />
          <button className="btn primary">Open cases</button>
          <span className="note">Demo key: liaison-demo</span>
        </form>
      )}
      {err && <p style={{ color: 'var(--maroon)' }}>{err}</p>}

      {cases && (
        <div className="army-grid">
          <div className="army-cases">
            {cases.length === 0 && <p className="note">No cases sent to the Army right now.</p>}
            {cases.map((c) => {
              const p = c.plan;
              const roadShut = p && p.road.status === 'closed';
              const next = STEPS[c.step ? STEPS.findIndex(([k]) => k === c.step) + 1 : 0];
              return (
                <article key={c.ref} className={`army-case ${c.done ? 'is-done' : ''}`} onMouseEnter={() => c.lat && !c.done && setFocus({ lat: c.lat, lon: c.lon, t: c.ref })}>
                  <header>
                    <h2><span className="ref">{c.ref}</span> {c.emergency}, {c.village}</h2>
                    <span className="meta">Received {clock(c.receivedAt)}, {ago(c.receivedAt)}</span>
                  </header>
                  {p && (
                    <dl className="plan">
                      <div><dt>Nearest base</dt><dd>{p.base}, {p.km} km</dd></div>
                      <div><dt>Flight time</dt><dd>About {p.eta} min</dd></div>
                      <div><dt>Land at</dt><dd>{p.helipad} helipad</dd></div>
                      <div><dt>Hospital</dt><dd>{p.hospital}</dd></div>
                      <div className={roadShut ? 'warn' : ''}><dt>Road</dt><dd>{roadShut ? `${p.road.name} closed. Air only.` : `${p.road.name}: ${p.road.status === 'oneway' ? 'one-way' : 'open'}`}</dd></div>
                      <div><dt>Contact</dt><dd>{c.contact}. ASHA worker {c.asha}</dd></div>
                    </dl>
                  )}
                  <Steps step={c.step} done={c.done} />
                  {!c.done && (
                    <div className="acts">
                      {next && <button className="btn primary" disabled={busy === c.ref} onClick={() => step(c.ref, next[0])}>{next[1]}</button>}
                      {c.step !== 'picked' && <button className="btn" disabled={busy === c.ref} onClick={() => step(c.ref, 'weather')}>Cannot fly: weather</button>}
                    </div>
                  )}
                  <ol className="hist">{c.history.map((h, i) => <li key={i}>{clock(h.at)} {h.what}</li>)}</ol>
                </article>
              );
            })}
          </div>
          <div className="army-map">
            <MapView villages={villages} marks={marks} focus={focus} legend={LEGEND} />
            <p className="note">No GPS is collected. Case pins are village centres. The desk cannot see the control room's other cases, messages or stock.</p>
          </div>
        </div>
      )}
    </main>
  );
}
