import { useEffect, useRef, useState } from 'react';
import { api, ago, clock } from './api.js';
import { send, flush, newId, queue, TIERS } from './transport.js';
import { Icon, Bars } from './icons.jsx';
import { VILLAGES, ROADS } from '../../backend/src/seed.mjs';

const SOS_TYPES = [
  ['B', 'Breathing'], ['P', 'Pregnancy'], ['I', 'Injury'],
  ['C', 'Frostbite or cold'], ['F', 'Fire'], ['O', 'Other'],
];
const ITEMS = [['LPG', 'LPG'], ['MED', 'Medicine'], ['KEROSENE', 'Kerosene']];
const AREAS = [['LEH', 'Leh'], ['NUBRA', 'Nubra'], ['KARGIL', 'Kargil'], ['ZANSKAR', 'Zanskar']];

function viaText(r) {
  if (!r) return null;
  if (r.via === 'queue') return { cls: 'q', text: <>No signal. <b>Saved on this phone</b>. It sends by itself when signal returns. {r.queued} waiting.</> };
  if (r.via === 'sms') return { cls: 'sms', text: <>No mobile data. <b>Sent as 1 SMS</b> ({r.chars} characters): <code>{r.smsText}</code></> };
  if (r.via === '2g') return { cls: '', text: <>Weak signal. <b>Sent in text-only mode</b>, {r.bytes} bytes.</> };
  return { cls: '', text: <>Sent over mobile data.</> };
}

export default function PhoneApp({ tier, phone, solo = false, onTier }) {
  const [tab, setTab] = useState('home');
  const [village, setVillage] = useState(() => localStorage.getItem('chadar.village') || 'HMS');
  const [sosType, setSosType] = useState(null);
  const [sos, setSos] = useState(null); // { id, code, ref?, steps[] }
  const [last, setLast] = useState(null);
  const [toast, setToast] = useState(null);
  const [inbox, setInbox] = useState([]);
  const [unread, setUnread] = useState(0);
  const [qn, setQn] = useState(queue().length);
  const [roads, setRoads] = useState(null);
  const [flights, setFlights] = useState(null);
  const [item, setItem] = useState('LPG');
  const [area, setArea] = useState('NUBRA');
  const [stock, setStock] = useState(null);
  const prevTier = useRef(tier);
  const since = useRef(Date.now() - 1);
  const dataOk = TIERS.find((t) => t.id === tier)?.data;

  useEffect(() => { localStorage.setItem('chadar.village', village); }, [village]);

  const say = (t) => { setToast(t); clearTimeout(say.t); say.t = setTimeout(() => setToast(null), 4200); };

  // SMS replies to this phone (they arrive on any tier except no signal).
  useEffect(() => {
    if (tier === 'none') return undefined;
    let stop = false;
    const tick = async () => {
      try {
        const r = await api(`/outbox?phone=${encodeURIComponent(phone)}&since=${since.current}`);
        if (!stop && r.messages.length) {
          since.current = r.messages.at(-1).at;
          setInbox((m) => [...m, ...r.messages.map((x) => ({ ...x, from: 'HimSetu' }))]);
          setUnread((u) => u + r.messages.length);
          const upd = r.messages.find((x) => x.kind === 'update' || x.kind === 'alert');
          if (upd) say(upd.text);
          const assigned = r.messages.find((x) => /Help assigned|sent for evacuation|on the way/.test(x.text));
          if (assigned) setSos((s) => (s ? { ...s, steps: [...new Set([...s.steps, 'assigned'])] } : s));
        }
      } catch { /* network flaky: try again */ }
    };
    tick();
    const t = setInterval(tick, 2000);
    return () => { stop = true; clearInterval(t); };
  }, [tier, phone]);

  // Network changed: send what is waiting.
  useEffect(() => {
    const was = prevTier.current;
    prevTier.current = tier;
    if (tier === was || tier === 'none') return;
    flush(tier, phone, (req, r) => {
      if (req.kind === 'sos') {
        if (r.sync) {
          say(`Synced over data. Server already had ${r.ref}. No duplicate SOS.`);
          setSos((s) => (s && s.id === req.id ? { ...s, steps: [...new Set([...s.steps, 'synced'])] } : s));
        } else {
          setSos((s) => (s && s.id === req.id ? { ...s, ref: r.ref, steps: [...new Set([...s.steps, 'sent'])] } : s));
          setLast(viaText(r));
          say(`Signal back. Your SOS was sent first. Ref ${r.ref}.`);
        }
      }
      setQn(queue().length);
    }).then(() => setQn(queue().length));
  }, [tier, phone]);

  // Real phone: follow the browser's online/offline state.
  useEffect(() => {
    if (!solo || !onTier) return undefined;
    const on = () => onTier('4g');
    const off = () => onTier('none');
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    if (!navigator.onLine) off();
    return () => { window.removeEventListener('online', on); window.removeEventListener('offline', off); };
  }, [solo, onTier]);

  async function go(text, kind) {
    const req = { id: newId(), text, kind, writtenAt: Date.now() };
    const mine = { from: 'me', text: tier === 'sms' ? `${text} #${req.id}` : text, at: Date.now(), via: tier };
    if (tier === 'sms' || tier === 'none') setInbox((m) => [...m, mine]);
    try {
      const r = await send(req, tier, phone);
      setLast(viaText(r));
      setQn(queue().length);
      return { req, r };
    } catch {
      // Request failed mid-way: keep it, the same ID makes the retry safe.
      const r = await send(req, 'none', phone);
      setLast(viaText(r));
      setQn(queue().length);
      return { req, r };
    }
  }

  async function sendSos() {
    const { req, r } = await go(`SOS ${sosType} ${village}`, 'sos');
    setSos({ id: req.id, code: sosType, ref: r.ref, steps: r.via === 'queue' ? ['saved'] : ['saved', 'sent'], via: r.via });
    setSosType(null);
  }

  async function report(kind) {
    const { r } = await go(`${kind} ${village}`, 'report');
    if (r.reply) say(r.reply.replace(/^HimSetu: /, ''));
  }

  async function findStock(it = item, ar = area) {
    setStock({ loading: true });
    if (dataOk) {
      try {
        const r = await api(`/stock?item=${it}&area=${ar}&from=${encodeURIComponent(phone)}`);
        setStock({ results: r.results, at: Date.now() });
        setLast(viaText({ via: tier, bytes: 180 }));
        return;
      } catch { /* fall through to SMS */ }
    }
    const { r } = await go(`${it} ${ar}`, 'lookup');
    if (r.via === 'queue') setStock({ queued: true });
    else { setStock({ sms: r.reply }); }
  }

  async function loadRoads() {
    if (dataOk) {
      try {
        const st = await api('/state');
        setRoads(st.roads);
        setFlights(st.flights);
        return;
      } catch { /* fall through */ }
    }
    const { r } = await go('ROAD', 'lookup');
    setRoads(r.reply ? { sms: r.reply } : { queued: true });
  }

  useEffect(() => { if (tab === 'roads') loadRoads(); if (tab === 'stock' && !stock) findStock(); if (tab === 'sms') setUnread(0); }, [tab]); // eslint-disable-line

  const v = VILLAGES.find((x) => x.code === village);
  const tierInfo = TIERS.find((t) => t.id === tier);
  const now = Date.now();

  return (
    <div className={solo ? 'solo-app' : 'screen'}>
      {!solo && <div className="punch" />}
      <div className="statusbar">
        <span>{clock(now)}</span>
        <span className="net">{tier === '4g' ? '4G' : tier === '2g' ? 'E' : ''}<Bars n={tierInfo.bars} />{tier === 'none' && <span>No service</span>}</span>
      </div>
      <div className="app">
        <div className="app-head">
          <div className="greet"><span lang="bo">ཇུ་ལེ།</span><b>Julley.</b></div>
          <div className="sub">
            You are not cut off. Village{' '}
            <select value={village} onChange={(e) => setVillage(e.target.value)} aria-label="Your village">
              {VILLAGES.map((x) => <option key={x.code} value={x.code}>{x.name}</option>)}
            </select>
          </div>
        </div>

        <div className="app-body">
          {last && tab !== 'sms' && <div className={`sendline ${last.cls}`}><span>{last.text}</span></div>}
          {qn > 0 && tab === 'home' && !last && <div className="sendline q"><span>{qn} request{qn > 1 ? 's' : ''} saved. They send when signal returns.</span></div>}

          {tab === 'home' && (
            <>
              {!sos && !sosType && (
                <button className="sos-btn" onClick={() => setSosType('B')}>
                  <strong>SOS</strong><span>Get help now. No login needed.</span>
                </button>
              )}
              {sosType && (
                <div>
                  <div className="sec-title" style={{ marginTop: 0 }}>What is the emergency?</div>
                  <div className="sos-types">
                    {SOS_TYPES.map(([c, label]) => {
                      const I = Icon[c];
                      return <button key={c} className={sosType === c ? 'on' : ''} onClick={() => setSosType(c)}><I />{label}</button>;
                    })}
                  </div>
                  <div className="sos-confirm">
                    <button className="btn" onClick={() => setSosType(null)}>Cancel</button>
                    <button className="btn danger" onClick={sendSos}>Send SOS from {v?.name}</button>
                  </div>
                </div>
              )}
              {sos && (
                <div className="sos-state">
                  <h3>{sos.ref ? `SOS ${sos.ref}` : 'SOS saved'}</h3>
                  <p>{SOS_TYPES.find((x) => x[0] === sos.code)?.[1]} at {v?.name}. Keep your phone on.</p>
                  <ul className="steps">
                    <li className={sos.steps.includes('saved') ? 'done' : ''}>Saved on this phone</li>
                    <li className={sos.steps.includes('sent') ? 'done' : ''}>Control room has it</li>
                    <li className={sos.steps.includes('assigned') ? 'done' : ''}>Help assigned</li>
                  </ul>
                  <button className="btn small" style={{ marginTop: 10 }} onClick={() => { setSos(null); setLast(null); }}>Done</button>
                </div>
              )}

              <div className="sec-title">Report a problem in {v?.name}</div>
              <div className="quick">
                <button onClick={() => report('POWER')}><Icon.power />Power cut</button>
                <button onClick={() => report('WATER')}><Icon.water />No water or frozen pipe</button>
              </div>
              <div className="quick">
                <button onClick={() => { setTab('stock'); }}><Icon.stock />Find LPG or medicine</button>
                <button onClick={() => setTab('roads')}><Icon.road />Roads and flights</button>
              </div>
            </>
          )}

          {tab === 'stock' && (
            <>
              <div className="sec-title" style={{ marginTop: 0 }}>Who has stock</div>
              <div className="seg">{ITEMS.map(([k, l]) => <button key={k} className={item === k ? 'on' : ''} onClick={() => { setItem(k); findStock(k, area); }}>{l}</button>)}</div>
              <div className="seg">{AREAS.map(([k, l]) => <button key={k} className={area === k ? 'on' : ''} onClick={() => { setArea(k); findStock(item, k); }}>{l}</button>)}</div>
              {stock?.loading && <p className="note">Looking...</p>}
              {stock?.queued && <p className="note">Saved. The search runs when signal returns.</p>}
              {stock?.sms && <div className="bubble">{stock.sms}</div>}
              {stock?.results && (
                <ul className="rows">
                  {stock.results.map((s) => (
                    <li key={s.shop} className={s.stale ? 'stale' : ''}>
                      <div className="r1"><span>{s.shop}</span>
                        {item === 'MED' ? <span className="status ok">Open</span> : s.qty > 0 ? <span className="status ok">{s.qty} in stock</span> : <span className="status none">None</span>}
                      </div>
                      <div className="r2">{s.village}, {s.km} km. {item === 'MED' && s.note ? `${s.note}. ` : ''}{s.qty === 0 && s.next ? `Next refill ${s.next}. ` : ''}Updated {ago(s.updatedAt)}{s.stale ? '. Old entry: call to confirm.' : '.'}</div>
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}

          {tab === 'roads' && (
            <>
              <div className="sec-title" style={{ marginTop: 0 }}>Roads and passes</div>
              {roads?.sms && <div className="bubble">{roads.sms}</div>}
              {roads?.queued && <p className="note">Saved. Road status loads when signal returns.</p>}
              {Array.isArray(roads) && (
                <ul className="rows">
                  {roads.map((r) => (
                    <li key={r.key}>
                      <div className="r1"><span>{r.name}</span><span className={`status ${r.status}`}>{r.status === 'oneway' ? 'One-way' : r.status === 'open' ? 'Open' : 'Closed'}</span></div>
                      <div className="r2">{r.note} {r.by}, {ago(r.updatedAt)}.</div>
                    </li>
                  ))}
                </ul>
              )}
              {Array.isArray(flights) && (
                <>
                  <div className="sec-title">Flights</div>
                  <ul className="rows">
                    {flights.map((f) => (
                      <li key={f.key}><div className="r1"><span>{f.name}</span><span className={`status ${f.status === 'on time' ? 'ok' : f.status === 'delayed' ? 'warn' : 'none'}`}>{f.status}</span></div><div className="r2">{f.note}</div></li>
                    ))}
                  </ul>
                </>
              )}
              {!roads && <p className="note">Loading...</p>}
              <p className="note">Road status comes only from BRO, police and the district office. No convoy or timing details are shown.</p>
            </>
          )}

          {tab === 'sms' && (
            <>
              <div className="sec-title" style={{ marginTop: 0 }}>Messages from HimSetu</div>
              <div className="sms-thread">
                {inbox.length === 0 && <p className="note">Replies, case updates and area alerts appear here. They come by SMS, so they reach you without data.</p>}
                {inbox.map((m, i) => (
                  <div key={i} className={`bubble ${m.from === 'me' ? 'me' : ''} ${m.kind === 'alert' ? 'alert' : ''}`}>
                    {m.text}<time>{clock(m.at)}{m.from === 'me' ? (m.via === 'none' ? ', waiting for signal' : ', sent by SMS') : ''}</time>
                  </div>
                ))}
              </div>
              <div className="quick">
                <button onClick={() => go('SUB ' + (v?.area || 'LEH'), 'report')}><Icon.bell />Get alerts for {v?.area === 'LEH' ? 'Leh' : v?.area?.[0] + v?.area?.slice(1).toLowerCase()}</button>
              </div>
            </>
          )}

          {tab === 'dir' && (
            <>
              <div className="sec-title" style={{ marginTop: 0 }}>{v?.name}: who to contact</div>
              <dl className="dir">
                <dt>ASHA worker</dt><dd>{v?.asha}</dd>
                <dt>Health centre</dt><dd>{v?.phc}</dd>
                <dt>Police or HimSetu point</dt><dd>{v?.police}</dd>
                <dt>Nearest helipad</dt><dd>{v?.helipad}</dd>
                <dt>Mobile network in the village</dt><dd>{v?.network === 'none' ? 'No signal. Use the HimSetu point.' : v?.network}</dd>
              </dl>
              <p className="note">Saved on this phone. Works with no signal. Names are sample data.</p>
            </>
          )}
        </div>

        {toast && <div className="toast" role="status">{toast}</div>}

        <nav className="app-tabs" aria-label="App sections">
          {[['home', 'Home', Icon.home], ['stock', 'Stock', Icon.stock], ['roads', 'Roads', Icon.road], ['sms', 'Messages', Icon.sms], ['dir', 'Contacts', Icon.dir]].map(([k, l, I]) => (
            <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>
              <I />{l}{k === 'sms' && unread > 0 && tab !== 'sms' && <span className="dot">{unread}</span>}
            </button>
          ))}
        </nav>
      </div>
      {!solo && <div className="gesture" />}
    </div>
  );
}

export { ROADS };
