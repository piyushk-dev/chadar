import { useEffect, useRef, useState } from 'react';
import { api, clock } from './api.js';

const TRY = ['ROAD ZOJILA', 'LPG NUBRA', 'DAWAI LEH', 'SOS P DSK', 'FLIGHT LEH', 'bijli dsk', 'papa ko saans nahi aa rahi, Diskit'];
const KEYS = [['1', ''], ['2', 'abc'], ['3', 'def'], ['4', 'ghi'], ['5', 'jkl'], ['6', 'mno'], ['7', 'pqrs'], ['8', 'tuv'], ['9', 'wxyz'], ['*', ''], ['0', '_'], ['#', '']];

export default function FeaturePhone({ phone, label = 'Feature phone' }) {
  const [thread, setThread] = useState([]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const since = useRef(Date.now() - 1);
  const body = useRef(null);
  const input = useRef(null);

  useEffect(() => {
    let stop = false;
    const tick = async () => {
      try {
        const r = await api(`/outbox?phone=${encodeURIComponent(phone)}&since=${since.current}`);
        if (!stop && r.messages.length) {
          since.current = r.messages.at(-1).at;
          setThread((t) => [...t, ...r.messages.map((m) => ({ ...m, me: false }))]);
        }
      } catch { /* ignore */ }
    };
    tick();
    const t = setInterval(tick, 2000);
    return () => { stop = true; clearInterval(t); };
  }, [phone]);

  useEffect(() => { body.current?.scrollTo(0, body.current.scrollHeight); }, [thread]);

  async function sendSms(t = text) {
    const msg = t.trim();
    if (!msg || busy) return;
    setBusy(true);
    setThread((th) => [...th, { me: true, text: msg, at: Date.now() }]);
    setText('');
    try { await api('/sms', { method: 'POST', body: { from: phone, text: msg } }); } catch { setThread((th) => [...th, { me: false, text: 'Message not sent. Try again.', at: Date.now() }]); }
    setBusy(false);
  }

  async function missedCall() {
    setThread((th) => [...th, { me: true, text: 'Missed call to HimSetu SOS line', at: Date.now() }]);
    try { await api('/missed-call', { method: 'POST', body: { from: phone } }); } catch { /* ignore */ }
  }

  return (
    <div>
      <div className="fphone" role="group" aria-label={label}>
        <div className="speaker" />
        <div className="brandline">2G</div>
        <div className="lcd">
          <div className="lhead"><span>HimSetu</span><span>{clock(Date.now())}</span></div>
          <div className="lbody" ref={body} aria-live="polite">
            {thread.length === 0 && <div className="lmsg"><small>Inbox</small>Type a keyword below. Try ROAD ZOJILA.</div>}
            {thread.map((m, i) => (
              <div key={i} className={`lmsg ${m.me ? 'me' : ''}`}>
                <small>{m.me ? 'Sent' : 'HimSetu'} {clock(m.at)}</small>{m.text}
              </div>
            ))}
          </div>
          <form className="lcompose" onSubmit={(e) => { e.preventDefault(); sendSms(); }}>
            <input ref={input} value={text} onChange={(e) => setText(e.target.value)} placeholder="Write SMS" aria-label="Write SMS" maxLength={160} />
          </form>
          <div className="lsoft"><span>Send</span><span>{text.length}/160</span><span>Clear</span></div>
        </div>
        <div className="keys">
          <button className="key nav" onClick={() => sendSms()} aria-label="Send SMS">Send</button>
          <button className="key nav" onClick={() => input.current?.focus()} aria-label="Write">OK</button>
          <button className="key nav" onClick={() => setText('')} aria-label="Clear">Clear</button>
          <button className="key call" onClick={missedCall} title="Missed call to the SOS line">Call<small>SOS line</small></button>
          <span />
          <button className="key end" onClick={() => setThread([])} title="Clear the screen">End</button>
          {KEYS.map(([k, s]) => (
            <button key={k} className="key" onClick={() => { setText((t) => t + (k === '0' ? ' ' : k)); input.current?.focus(); }}>{k}<small>{s || '\u00a0'}</small></button>
          ))}
        </div>
      </div>
      <div className="try">
        Try:{' '}
        {TRY.map((t) => <button key={t} onClick={() => sendSms(t)}>{t}</button>)}
      </div>
    </div>
  );
}
