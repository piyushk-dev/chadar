import { useEffect, useState } from 'react';
import PhoneApp from './PhoneApp.jsx';
import FeaturePhone from './FeaturePhone.jsx';
import ControlRoom from './ControlRoom.jsx';
import Liaison from './Liaison.jsx';
import How from './How.jsx';
import { TIERS, clearAll } from './transport.js';
import { Bars } from './icons.jsx';
import { api } from './api.js';

const APP_PHONE = '+919800000001'; // demo villager in Hemis
const FEATURE_PHONE = '+919800000002'; // demo villager in Diskit, subscribed to Nubra alerts

function useRoute() {
  const get = () => (window.location.hash.replace(/^#\/?/, '') || 'demo').split('?')[0];
  const [r, setR] = useState(get);
  useEffect(() => { const f = () => setR(get()); window.addEventListener('hashchange', f); return () => window.removeEventListener('hashchange', f); }, []);
  return r;
}

function Top({ route }) {
  const links = [['demo', 'Live demo'], ['control', 'Control room'], ['liaison', 'Army liaison'], ['how', 'How it works'], ['app', 'Open the app']];
  return (
    <header className="top">
      <a className="brand" href="#/"><img src="/icon.svg" alt="" />Chadar</a>
      <nav>{links.map(([k, l]) => <a key={k} href={`#/${k}`} className={route === k ? 'on' : ''}>{l}</a>)}</nav>
    </header>
  );
}

function Desk() {
  const [tier, setTier] = useState('4g');
  const [key, setKey] = useState(0);
  async function reset() {
    await api('/demo/reset', { method: 'POST' });
    clearAll();
    setTier('4g');
    setKey((k) => k + 1);
  }
  return (
    <>
      <section className="hero">
        <div>
          <h1>Winter help for Ladakh that works on any phone, on any network.</h1>
          <p>Send an SOS, find LPG or medicine, and check roads by app, SMS or a missed call. When data drops, the app sends an SMS. With no signal, it saves the request and sends it later.</p>
        </div>
        <div className="julley" lang="bo">ཇུ་ལེ།<small>Julley. You are not cut off.</small></div>
      </section>
      <section className="desk" aria-label="Live demo">
        <div className="desk-bar">
          <div className="netpick" role="radiogroup" aria-label="Network on the Android phone">
            {TIERS.map((t) => (
              <button key={t.id} role="radio" aria-checked={tier === t.id} className={tier === t.id ? 'on' : ''} onClick={() => setTier(t.id)}>
                <Bars n={t.bars} />{t.label}
              </button>
            ))}
          </div>
          <span className="hint">Change the network on the Android phone. Everything else is live on AWS.</span>
          <button className="btn small" style={{ marginLeft: 'auto' }} onClick={reset}>Reset demo data</button>
        </div>
        <div className="desk-grid" key={key}>
          <div>
            <p className="col-label"><b>Chadar app</b>, Android, Hemis</p>
            <div className="android"><PhoneApp tier={tier} phone={APP_PHONE} /></div>
          </div>
          <div>
            <p className="col-label"><b>Any phone by SMS</b>, Diskit</p>
            <FeaturePhone phone={FEATURE_PHONE} />
          </div>
          <div className="ctrl-col">
            <p className="col-label"><b>District control room</b>, web dashboard</p>
            <ControlRoom />
          </div>
        </div>
      </section>
    </>
  );
}

function SoloApp() {
  const [tier, setTier] = useState(navigator.onLine ? '4g' : 'none');
  return <PhoneApp tier={tier} phone={localStorage.getItem('chadar.phone') || APP_PHONE} solo onTier={setTier} />;
}

export default function App() {
  const route = useRoute();
  if (route === 'app') return <SoloApp />;
  return (
    <>
      <Top route={route} />
      {route === 'demo' && <Desk />}
      {route === 'control' && <div style={{ padding: 16 }}><ControlRoom full /></div>}
      {route === 'liaison' && <Liaison />}
      {route === 'how' && <How />}
      {route === 'phone' && <div className="desk"><FeaturePhone phone={FEATURE_PHONE} /></div>}
      <footer className="foot">
        <span>Chadar, built for AWS Winter Hacks 2026.</span>
        <span>Places are real. Shops, people and phone numbers are sample data.</span>
        <a href="https://github.com/piyushk-dev/chadar">Source code</a>
      </footer>
    </>
  );
}
