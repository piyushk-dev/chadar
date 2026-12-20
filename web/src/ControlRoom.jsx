import { useEffect, useMemo, useState } from 'react';
import { api, ago, clock } from './api.js';
import MapView from './MapView.jsx';

const CODES = { B: 'Breathing problem', P: 'Pregnancy or childbirth', I: 'Injury or accident', C: 'Cold injury', F: 'Fire', O: 'Other emergency' };
const AREA_NAMES = { ALL: 'All of Ladakh', LEH: 'Leh', NUBRA: 'Nubra', KARGIL: 'Kargil', ZANSKAR: 'Zanskar' };

export default function ControlRoom({ full = false }) {
  const [st, setSt] = useState(null);
  const [tab, setTab] = useState('sos');
  const [err, setErr] = useState(null);
  const [focus, setFocus] = useState(null);
  const [alertArea, setAlertArea] = useState('NUBRA');
  const [alertText, setAlertText] = useState('Avalanche warning above 3,000 m for the next 24 hours. Do not travel on Khardung La after 2 PM.');
  const [alertDone, setAlertDone] = useState(null);
  const [seenTop, setSeenTop] = useState(null);

  async function load() {
    try { setSt(await api('/state')); setErr(null); } catch (e) { setErr(e.message); }
  }
  useEffect(() => { load(); const t = setInterval(load, 2500); return () => clearInterval(t); }, []);

  const villages = st?.villages || [];
  const vname = (c) => villages.find((v) => v.code === c)?.name || 'Village not given';
  const open = (st?.cases || []).filter((c) => c.status !== 'closed');
  const outs = (st?.incidents || []).filter((i) => i.status === 'open');

  // Fly to a new SOS when it arrives.
  useEffect(() => {
    const top = open[0];
    if (!top || top.ref === seenTop) return;
    if (seenTop !== null && top.status === 'new') {
      const v = villages.find((x) => x.code === top.village);
      if (v) setFocus({ ...v, t: Date.now() });
      setTab('sos');
    }
    setSeenTop(top.ref);
  }, [st]); // eslint-disable-line

  const marks = useMemo(() => {
    const m = {};
    for (const i of outs) m[i.village] = { kind: 'out', label: `${i.kind === 'POWER' ? 'power' : 'water'}, ${i.households}` };
    for (const c of open) if (c.village) m[c.village] = { kind: 'sos', label: c.ref };
    return m;
  }, [st]); // eslint-disable-line

  async function act(ref, action) { await api(`/cases/${ref}/${action}`, { method: 'POST', body: {} }); load(); }
  async function fixed(key) { await api(`/incidents/${encodeURIComponent(key)}/fixed`, { method: 'POST' }); load(); }
  async function sendAlert(e) {
    e.preventDefault();
    const r = await api('/alerts', { method: 'POST', body: { area: alertArea, text: alertText } });
    setAlertDone(`Sent to ${r.sent} phone${r.sent === 1 ? '' : 's'} in ${AREA_NAMES[alertArea]} by SMS.`);
    load();
  }
  async function setRoad(key, status) {
    await api('/sms', { method: 'POST', body: { from: '+919000000001', text: `ROADSET ${key} ${status.toUpperCase()} Set by control room` } });
    load();
  }

  if (!st) return <div className={`ctrl ${full ? 'full' : ''}`}><div className="ctrl-head"><h2>Leh control room</h2><span className="summary">{err ? `Cannot reach the server: ${err}` : 'Loading...'}</span></div></div>;

  const stale = st.stock.filter((s) => s.stale).length;
  const summary = `${open.length} SOS open. ${outs.length} outage${outs.length === 1 ? '' : 's'}. ${stale} stock entr${stale === 1 ? 'y' : 'ies'} older than 48 h.`;

  const panels = (
    <>
      <div className="tabs" role="tablist">
        {[['sos', <>SOS {open.length > 0 && <em>{open.length}</em>}</>], ['msgs', 'Messages'], ['out', `Outages ${outs.length || ''}`], ['stock', 'Stock'], ['roads', 'Roads'], ['alert', 'Send alert'], ['flags', `Flagged ${st.flags.length || ''}`]].map(([k, l]) => (
          <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{l}</button>
        ))}
      </div>
      <div className="panel">
        {tab === 'sos' && (
          <>
            {st.cases.length === 0 && <p className="note">No SOS yet. New requests appear here and on the map.</p>}
            {st.cases.map((c) => (
              <div key={c.ref} className={`case ${c.status === 'new' ? 'new' : ''}`}>
                <div>
                  <h4><span className="ref">{c.ref}</span> {CODES[c.code]}, {vname(c.village)}
                    <span className={`tag st-${c.status}`}>{c.status}</span>
                    {c.late && <span className="tag late">late SMS</span>}
                  </h4>
                  <div className="meta">
                    {c.phone || 'number deleted'}. By {c.channels.join(' + ')}. Received {clock(c.receivedAt)} ({ago(c.receivedAt, st.now)}){c.late ? `, written ${clock(c.writtenAt)}` : ''}.
                    {c.assignee ? ` With ${c.assignee}.` : ''}
                  </div>
                  {c.summary && <div className="meta">Message read as: {c.summary}</div>}
                </div>
                <div className="acts">
                  {c.status === 'new' && <button className="btn small primary" onClick={() => act(c.ref, 'assign')}>Assign local team</button>}
                  {(c.status === 'new' || c.status === 'assigned') && <button className="btn small" onClick={() => act(c.ref, 'forward')}>Send to Army for evacuation</button>}
                  {c.status !== 'closed' && <button className="btn small" onClick={() => act(c.ref, 'close')}>Close</button>}
                </div>
                <ol className="hist">{c.history.map((h, i) => <li key={i}>{clock(h.at)} {h.what}</li>)}</ol>
              </div>
            ))}
          </>
        )}

        {tab === 'msgs' && (
          <ul className="rows feed">
            {st.messages.map((m, i) => (
              <li key={i}>
                <span className="ch">{clock(m.at)}<br />{m.channel}</span>
                <div>
                  <div><b>{m.from}</b>: {m.text}</div>
                  {m.ai && <div className="ai">Free text read by Amazon Bedrock ({m.ai.model.includes('nova-2') ? 'Nova 2 Lite' : 'Nova Lite'}, {m.ai.ms} ms, {m.ai.language}) as <code>{m.ai.command}</code></div>}
                  <div className="r2">Reply: {m.reply}</div>
                </div>
              </li>
            ))}
          </ul>
        )}

        {tab === 'out' && (
          <ul className="rows">
            {st.incidents.length === 0 && <li>No outage reports.</li>}
            {st.incidents.map((i) => (
              <li key={i.key}>
                <div className="r1"><span>{i.kind === 'POWER' ? 'Power cut' : 'Water or frozen pipe'}, {vname(i.village)}</span>
                  {i.status === 'open' ? <button className="btn small" onClick={() => fixed(i.key)}>Mark fixed</button> : <span className="status ok">fixed</span>}
                </div>
                <div className="r2">{i.households} households, {i.reports} reports merged into one incident. First {ago(i.first, st.now)}, last {ago(i.last, st.now)}. By {(i.channels || []).join(', ')}.</div>
              </li>
            ))}
          </ul>
        )}

        {tab === 'stock' && (
          <table className="grid">
            <thead><tr><th>Shop</th><th>Item</th><th>Stock</th><th>Updated</th><th>Flags</th></tr></thead>
            <tbody>
              {st.stock.sort((a, b) => a.item.localeCompare(b.item)).map((s) => (
                <tr key={s.key} className={s.stale ? 'stale' : ''}>
                  <td>{s.shop}</td><td>{s.item}</td>
                  <td>{s.item === 'MED' ? s.note : s.qty > 0 ? s.qty : `none${s.next ? `, next ${s.next}` : ''}`}</td>
                  <td>{ago(s.updatedAt, st.now)}{s.stale ? ', call to confirm' : ''}</td>
                  <td>{s.flags ? <span className="status warn">{s.flags} WRONG</span> : ''}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {tab === 'roads' && (
          <table className="grid">
            <thead><tr><th>Road</th><th>Status</th><th>Set by</th><th>Change</th></tr></thead>
            <tbody>
              {st.roads.map((r) => (
                <tr key={r.key}>
                  <td><b>{r.name}</b><div className="r2">{r.note}</div></td>
                  <td><span className={`status ${r.status}`}>{r.status === 'oneway' ? 'One-way' : r.status}</span></td>
                  <td>{r.by}, {ago(r.updatedAt, st.now)}</td>
                  <td style={{ whiteSpace: 'nowrap' }}>
                    {['open', 'oneway', 'closed'].filter((s) => s !== r.status).map((s) => <button key={s} className="btn small" style={{ marginRight: 4 }} onClick={() => setRoad(r.key, s)}>{s === 'oneway' ? 'One-way' : s[0].toUpperCase() + s.slice(1)}</button>)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {tab === 'alert' && (
          <form className="alertform" onSubmit={sendAlert}>
            <div className="row">
              <label htmlFor="al-area"><b>Area</b></label>
              <select id="al-area" value={alertArea} onChange={(e) => setAlertArea(e.target.value)}>
                {Object.entries(AREA_NAMES).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
              </select>
              <span className="r2">{st.subscribers} subscriptions in total</span>
            </div>
            <textarea value={alertText} maxLength={140} onChange={(e) => setAlertText(e.target.value)} aria-label="Alert text" />
            <div className="row"><button className="btn primary">Send alert by SMS</button>{alertDone && <span>{alertDone}</span>}</div>
            <ul className="rows">
              {st.alerts.map((a, i) => <li key={i}><div className="r1"><span>{AREA_NAMES[a.area]}</span><span className="r2">{clock(a.at)}, {a.sent} phones</span></div><div className="r2">{a.text}</div></li>)}
            </ul>
          </form>
        )}

        {tab === 'flags' && (
          <ul className="rows">
            {st.flags.length === 0 && <li>Nothing flagged. Messages that mention army units or movements are hidden from all views and listed here for an official.</li>}
            {st.flags.map((f, i) => <li key={i}><div className="r1"><span>{f.phone}</span><span className="r2">{clock(f.at)}</span></div><div className="r2">{f.reason}. Text hidden from the public feed: "{f.text}"</div></li>)}
          </ul>
        )}
      </div>
    </>
  );

  return (
    <div className={`ctrl ${full ? 'full' : ''}`}>
      <div className="ctrl-head">
        <h2>Leh control room</h2>
        <span className="summary">{summary}</span>
        <span className="live">Live</span>
      </div>
      {full ? (
        <div className="layout"><MapView villages={villages} marks={marks} focus={focus} /><div>{panels}</div></div>
      ) : (
        <><MapView villages={villages} marks={marks} focus={focus} />{panels}</>
      )}
    </div>
  );
}
