import { useEffect, useState } from 'react';
import { api, ago, clock } from './api.js';

export default function Liaison() {
  const [key, setKey] = useState(() => sessionStorage.getItem('chadar.lkey') || '');
  const [cases, setCases] = useState(null);
  const [err, setErr] = useState(null);

  async function load(k = key) {
    try {
      const r = await api('/liaison', { headers: { 'x-liaison-key': k } });
      setCases(r.cases); setErr(null); sessionStorage.setItem('chadar.lkey', k);
    } catch (e) { setErr(e.message); setCases(null); }
  }
  useEffect(() => { if (key) load(); }, []); // eslint-disable-line
  useEffect(() => { if (!cases) return undefined; const t = setInterval(() => load(), 4000); return () => clearInterval(t); }, [cases !== null]); // eslint-disable-line

  async function ack(ref) {
    await api(`/liaison/${ref}/ack`, { method: 'POST', headers: { 'x-liaison-key': key }, body: { note: 'Acknowledged. Helicopter on standby at Leh.' } });
    load();
  }

  return (
    <main className="liaison">
      <h1>Army desk</h1>
      <p className="why">In deep winter the Army is often the only way to reach a cut-off village. This desk shows only the cases the control room sends for rescue or evacuation. It shows the village, the type of emergency and a contact number. Nothing else on the dashboard is visible here. Every time this view is opened, it is written to an audit log.</p>
      {cases === null && (
        <form onSubmit={(e) => { e.preventDefault(); load(); }} style={{ display: 'flex', gap: 8, margin: '16px 0' }}>
          <input value={key} onChange={(e) => setKey(e.target.value)} placeholder="Liaison key" aria-label="Liaison key" style={{ border: '1px solid var(--line)', borderRadius: 6, padding: '8px 10px' }} />
          <button className="btn primary">Open cases</button>
          <span className="note" style={{ alignSelf: 'center' }}>Demo key: liaison-demo</span>
        </form>
      )}
      {err && <p style={{ color: 'var(--maroon)' }}>{err}</p>}
      {cases && (
        <ul className="rows">
          {cases.length === 0 && <li>No cases sent to the Army right now.</li>}
          {cases.map((c) => (
            <li key={c.ref}>
              <div className="r1"><span><span style={{ color: 'var(--maroon)' }}>{c.ref}</span> {c.emergency}, {c.village}</span><button className="btn small primary" onClick={() => ack(c.ref)}>Acknowledge</button></div>
              <div className="r2">Contact {c.contact}. Nearest helipad: {c.helipad}. Received {clock(c.receivedAt)} ({ago(c.receivedAt)}).</div>
              <ol className="r2">{c.history.map((h, i) => <li key={i}>{clock(h.at)} {h.what}</li>)}</ol>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
