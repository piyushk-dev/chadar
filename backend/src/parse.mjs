// SMS keyword parser. Pure functions, no AWS calls.
import { AREAS, VILLAGES, ROADS } from './seed.mjs';

export const SOS_CODES = {
  B: 'Breathing problem',
  P: 'Pregnancy or childbirth',
  I: 'Injury or accident',
  C: 'Cold injury (frostbite, hypothermia)',
  F: 'Fire',
  O: 'Other emergency',
};

// Hindi words typed in English letters map to the same command.
const SYNONYMS = {
  MADAD: 'SOS', BACHAO: 'SOS', HELPME: 'SOS',
  GAS: 'LPG', CYLINDER: 'LPG', SILENDAR: 'LPG',
  DAWAI: 'MED', DAWA: 'MED', MEDICINE: 'MED', DAVAI: 'MED',
  MITTI: 'KEROSENE', KERO: 'KEROSENE',
  BIJLI: 'POWER', LIGHT: 'POWER',
  PANI: 'WATER', PAANI: 'WATER', NAL: 'WATER',
  SADAK: 'ROAD', RASTA: 'ROAD',
  JAHAJ: 'FLIGHT', PLANE: 'FLIGHT',
};

const ITEMS = ['LPG', 'MED', 'KEROSENE'];

// Words that suggest military details. These messages are hidden from
// public views and sent to an official.
const MILITARY_WORDS = /\b(battalion|regiment|brigade|convoy|troops?|platoon|unit\s+\d+|bn|rgt|lmg|ammo|ammunition|deployment|movement of|army trucks?|fauj\s+ki\s+gaadi|post\s+no)\b/i;

export function hasMilitaryInfo(text) {
  return MILITARY_WORDS.test(text || '');
}

export function findVillage(word) {
  if (!word) return null;
  const w = word.toUpperCase();
  return VILLAGES.find((v) => v.code === w || v.name.toUpperCase() === w) || null;
}

export function findArea(word) {
  if (!word) return null;
  const w = word.toUpperCase();
  if (AREAS[w]) return w;
  const v = findVillage(w);
  return v ? v.area : null;
}

export function findRoad(word) {
  if (!word) return null;
  const w = word.toUpperCase().replace(/[\s-]/g, '');
  return ROADS.find((r) => r.key === w || r.key.startsWith(w) || w.startsWith(r.key)) || null;
}

// "@1742" is the time the app wrote the SMS (IST, today).
function takeMeta(words) {
  const out = { words: [], reqId: null, written: null };
  for (const w of words) {
    if (/^#[A-Z0-9]{4,12}$/.test(w)) out.reqId = w.slice(1);
    else if (/^@\d{4}$/.test(w)) out.written = w.slice(1);
    else out.words.push(w);
  }
  return out;
}

// Parse one message. Returns { intent, ... }. intent "unknown" means the
// keyword rules did not match and free text handling should try.
export function parseSms(text) {
  const raw = String(text || '').trim();
  if (!raw) return { intent: 'empty' };
  const tokens = raw.toUpperCase().replace(/[.,;:!?]/g, ' ').split(/\s+/).filter(Boolean);
  const meta = takeMeta(tokens);
  let words = meta.words.map((w) => SYNONYMS[w] || w);
  const base = { reqId: meta.reqId, written: meta.written };
  const [cmd, ...rest] = words;

  if (cmd === 'HELP' || cmd === 'MENU' || cmd === '?') return { ...base, intent: 'help' };

  if (cmd === 'SOS') {
    let code = 'O';
    let village = null;
    for (const w of rest) {
      if (w.length === 1 && SOS_CODES[w]) code = w;
      else if (!village) village = findVillage(w);
    }
    return { ...base, intent: 'sos', code, village: village?.code || null };
  }

  if (cmd === 'STOCK') {
    // STOCK LPG 40 NEXT 28DEC
    const item = ITEMS.find((i) => i === rest[0]);
    const qty = Number.parseInt(rest[1], 10);
    let next = '';
    const ni = rest.indexOf('NEXT');
    if (ni >= 0 && rest[ni + 1]) next = prettyDate(rest[ni + 1]);
    if (!item || Number.isNaN(qty)) return { ...base, intent: 'bad', hint: 'STOCK LPG 40 NEXT 28DEC' };
    return { ...base, intent: 'stock_post', item, qty, next };
  }

  if (ITEMS.includes(cmd)) {
    return { ...base, intent: 'stock_find', item: cmd, area: findArea(rest[0]) || null, place: rest[0] || null };
  }

  if (cmd === 'ROAD' || cmd === 'PASS') {
    if (!rest.length) return { ...base, intent: 'road', road: null };
    const road = findRoad(rest.join(''));
    return { ...base, intent: 'road', road: road?.key || null, asked: rest.join(' ') };
  }

  if (cmd === 'ROADSET') {
    // ROADSET ZOJILA CLOSED avalanche risk
    const road = findRoad(rest[0]);
    const st = (rest[1] || '').toLowerCase();
    const status = st === 'open' ? 'open' : st === 'closed' || st === 'close' ? 'closed' : st === 'oneway' || st === 'one-way' ? 'oneway' : null;
    if (!road || !status) return { ...base, intent: 'bad', hint: 'ROADSET ZOJILA CLOSED snow' };
    const note = raw.split(/\s+/).slice(3).join(' ');
    return { ...base, intent: 'road_set', road: road.key, status, note };
  }

  if (cmd === 'FLIGHT' || cmd === 'FLIGHTS') return { ...base, intent: 'flight', place: rest[0] || 'LEH' };

  if (cmd === 'POWER' || cmd === 'WATER') {
    const v = findVillage(rest[0]);
    return { ...base, intent: 'outage', kind: cmd, village: v?.code || null };
  }

  if (cmd === 'SUB') {
    const area = findArea(rest[0]);
    if (!area) return { ...base, intent: 'bad', hint: 'SUB NUBRA' };
    return { ...base, intent: 'sub', area };
  }
  if (cmd === 'UNSUB' || cmd === 'STOP') return { ...base, intent: 'unsub' };
  if (cmd === 'WRONG') return { ...base, intent: 'wrong' };
  if (cmd === 'TRIP' && (rest[0] === 'YES' || rest[0] === 'NO')) return { ...base, intent: 'trip', saved: rest[0] === 'YES' };

  return { ...base, intent: 'unknown' };
}

const MONTHS = { JAN: 'Jan', FEB: 'Feb', MAR: 'Mar', APR: 'Apr', MAY: 'May', JUN: 'Jun', JUL: 'Jul', AUG: 'Aug', SEP: 'Sep', OCT: 'Oct', NOV: 'Nov', DEC: 'Dec' };
export function prettyDate(s) {
  const m = /^(\d{1,2})([A-Z]{3})$/.exec(s);
  if (m && MONTHS[m[2]]) return `${Number(m[1])} ${MONTHS[m[2]]}`;
  return s;
}

// The written time "1742" (IST) to an epoch ms near the receive time.
export function writtenToMs(hhmm, receivedMs) {
  if (!hhmm) return null;
  const h = Number(hhmm.slice(0, 2));
  const m = Number(hhmm.slice(2));
  const ist = new Date(receivedMs + 5.5 * 3600e3);
  ist.setUTCHours(h, m, 0, 0);
  let ms = ist.getTime() - 5.5 * 3600e3;
  if (ms > receivedMs + 5 * 60e3) ms -= 24 * 3600e3; // written yesterday
  return ms;
}

export const HELP_TEXT =
  'HimSetu: SOS B HMS (B breathing, P pregnancy, I injury, C cold) | LPG NUBRA | MED LEH | ROAD ZOJILA | FLIGHT LEH | POWER DSK | WATER DSK | SUB NUBRA';
