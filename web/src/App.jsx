import { useEffect, useState } from 'react';
import PhoneApp from './PhoneApp.jsx';
import FeaturePhone from './FeaturePhone.jsx';
import ControlRoom from './ControlRoom.jsx';
import Liaison from './Liaison.jsx';
import How from './How.jsx';
import { TIERS, clearAll } from './transport.js';
import { Bars } from './icons.jsx';

export function Chakra({ size = 40, className = '' }) {
  const spokes = Array.from({ length: 24 }, (_, i) => i * 15);
  return (
    <svg className={`chakra ${className}`} width={size} height={size} viewBox="-50 -50 100 100" aria-hidden="true">
      <circle r="46" fill="none" stroke="currentColor" strokeWidth="5" />
      <circle r="8" fill="currentColor" />
      {spokes.map((a) => <path key={a} d="M0 -8 L2.4 -26 L0 -43 L-2.4 -26 Z" fill="currentColor" transform={`rotate(${a})`} />)}
    </svg>
  );
}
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
  const links = [['demo', 'Live demo'], ['control', 'Control room'], ['liaison', 'Army desk'], ['how', 'How it works'], ['app', 'Open the app']];
  return (
    <header className="top">
      <a className="brand" href="#/"><img src="/icon.svg" alt="" /><span>HimSetu<small lang="hi">हिम सेतु</small></span></a>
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
          <p className="eyebrow"><Chakra size={18} /> Winter support for Ladakh, with the Army and the people</p>
          <h1>When snow cuts Ladakh off, the Army and the people stand together.</h1>
          <p>HimSetu is a bridge over the snow. Villagers, soldiers' families and Army posts send an SOS, find LPG or medicine, and check passes by app, SMS or a missed call. The control room sends serious cases to the Army for rescue and evacuation. When data drops, the app sends an SMS. With no signal, it saves the request and sends it later.</p>
        </div>
        <div className="julley"><Chakra size={64} className="spin" /><span lang="hi">जय हिन्द</span><small><span lang="bo">ཇུ་ལེ།</span> Julley. You are not cut off.</small></div>
      </section>
      <section className="pillars" aria-label="Who HimSetu supports">
        <div className="pillar saffron"><h3>For the people of Ladakh</h3><p>SOS, LPG, kerosene, medicine and road news on any phone, even with no data, through the long winter.</p></div>
        <div className="pillar white"><h3>With the Indian Army</h3><p>Cases that need a helicopter or a rescue team go straight to the Army desk: village, emergency, contact and nearest helipad.</p></div>
        <div className="pillar green"><h3>For soldiers' families</h3><p>Pass, road and flight status and area alerts by SMS. No GPS, no unit or post details, ever.</p></div>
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
            <p className="col-label"><b>HimSetu app</b>, Android, Hemis</p>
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
        <span className="jh" lang="hi">जय हिन्द</span>
        <span>HimSetu, built for AWS Winter Hacks 2026.</span>
        <span>Independent project. Not an official Indian Army or Government of India service.</span>
        <span>Places are real. Shops, people and phone numbers are sample data.</span>
        <a href="https://github.com/piyushk-dev/chadar">Source code</a>
      </footer>
    </>
  );
}
