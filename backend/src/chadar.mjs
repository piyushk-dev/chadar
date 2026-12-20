// Chadar core. Every channel (app, SMS, missed call) ends up here.
import { parseSms, hasMilitaryInfo, SOS_CODES, HELP_TEXT, writtenToMs, findVillage } from './parse.mjs';
import {
  AREAS, VILLAGES, ROADS, ARMY_BASES, FLIGHTS, VERIFIED, SHOPS, STOCK, PHONES, SEED_CASES, SEED_OUTAGES,
  villageByCode, shopById, shopByPhone, H,
} from './seed.mjs';

const MERGE_WINDOW = 30 * 60e3;
const LATE_AFTER = 15 * 60e3;
const STALE_AFTER = 48 * H;
let seq = 0;
const rid = () => `${String(seq++ % 1e6).padStart(6, '0')}${Math.random().toString(36).slice(2, 6)}`;
const ts = (ms) => new Date(ms).toISOString();

export function ago(ms, now) {
  const m = Math.max(0, Math.round((now - ms) / 60e3));
  if (m < 1) return 'just now';
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 48) return `${h} h ago`;
  return `${Math.round(h / 24)} days ago`;
}

function km(a, b) {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLon = ((b.lon - a.lon) * Math.PI) / 180;
  const x = Math.sin(dLat / 2) ** 2 + Math.cos((a.lat * Math.PI) / 180) * Math.cos((b.lat * Math.PI) / 180) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(x));
}

// Army desk steps. Each one writes to the case and sends the family an SMS.
const ARMY_STEPS = {
  accept: {
    log: (p) => `Accepted. Helicopter from ${p.base}, ${p.km} km, about ${p.eta} min.`,
    sms: (p) => `The Army has your case. A helicopter from ${p.base} will land at ${p.helipad} helipad in about ${p.eta} min. Move the patient there only if it is safe.`,
  },
  airborne: {
    log: (p) => `Helicopter airborne from ${p.base}.`,
    sms: (p) => `The helicopter has left ${p.base}. Be at ${p.helipad} helipad. Keep the patient warm.`,
  },
  picked: {
    log: (p) => `Patient on board. Flying to ${p.hospital}.`,
    sms: (p) => `The patient is on the helicopter, going to ${p.hospital}.`,
  },
  handed: {
    log: (p) => `Patient handed over at ${p.hospital}. Case closed.`,
    sms: (p) => `The patient has reached ${p.hospital}. Case closed. Reply SOS if you need help again.`,
  },
  weather: {
    log: () => 'Cannot fly now: weather. Will try again at first light. ASHA worker told.',
    sms: (p, v) => `The helicopter cannot fly now because of the weather. The Army will try again at first light. ${v ? `ASHA worker ${v.asha} will stay in touch.` : ''}`.trim(),
  },
};

export class Chadar {
  // ctx: { store, now?, ai?, notify? }
  constructor(ctx) {
    this.s = ctx.store;
    this.now = ctx.now || (() => Date.now());
    this.ai = ctx.ai || null;
    this.notify = ctx.notify || (async () => {});
  }

  // ---------- outbound SMS ----------
  async sms(phone, text, kind = 'reply') {
    if (!phone) return;
    const at = this.now();
    await this.s.put({ pk: `OUT#${phone}`, sk: `${ts(at)}#${rid()}`, text, at, kind, ttl: Math.floor(at / 1000) + 7 * 86400 });
  }

  async outbox(phone, since = 0) {
    const items = await this.s.query(`OUT#${phone}`);
    return items.filter((i) => i.at > since).map(({ text, at, kind }) => ({ text, at, kind }));
  }

  async log(entry) {
    const at = this.now();
    await this.s.put({ pk: 'LOG', sk: `${ts(at)}#${rid()}`, at, ...entry, ttl: Math.floor(at / 1000) + 3 * 86400 });
  }

  // ---------- entry point for every message ----------
  async handleMessage({ from, text, channel = 'sms', reqId = null, writtenAt = null }) {
    const now = this.now();
    let p = parseSms(text);
    let ai = null;
    const military = hasMilitaryInfo(text);

    if (p.intent === 'unknown' && this.ai) {
      ai = await this.ai(text);
      if (ai && ai.command && ai.command !== 'NONE') {
        const again = parseSms(ai.command);
        if (again.intent !== 'unknown' && again.intent !== 'bad') p = { ...again, reqId: p.reqId, written: p.written };
      }
    }

    if (military || ai?.military) {
      await this.s.put({ pk: 'FLAG', sk: `${ts(now)}#${rid()}`, at: now, phone: from, text, channel, reason: 'Mentions military details' });
      // An SOS still goes through, without the free text.
      if (p.intent !== 'sos') {
        const reply = 'HimSetu: Message received. An official will read it. Do not send army unit or movement details by SMS.';
        await this.log({ channel, from, text: '[hidden: military details]', intent: 'flagged', reply });
        await this.sms(from, reply);
        return { intent: 'flagged', reply };
      }
    }

    const written = writtenAt || (p.written ? writtenToMs(p.written, now) : null);
    const id = String(reqId || p.reqId || '').toUpperCase() || null;
    let res;
    switch (p.intent) {
      case 'sos': res = await this.sos({ from, code: p.code, village: p.village, channel, reqId: id, written, summary: ai?.summary, text: military ? null : text }); break;
      case 'stock_find': res = await this.stockFind(from, p.item, p.area, p.place); break;
      case 'stock_post': res = await this.stockPost(from, p.item, p.qty, p.next); break;
      case 'road': res = await this.road(p.road, p.asked); break;
      case 'road_set': res = await this.roadSet(from, p.road, p.status, p.note); break;
      case 'flight': res = await this.flight(); break;
      case 'outage': res = await this.outage(from, p.kind, p.village, channel); break;
      case 'sub': res = await this.sub(from, p.area); break;
      case 'unsub': res = await this.unsub(from); break;
      case 'wrong': res = await this.wrong(from); break;
      case 'trip': res = { reply: 'HimSetu: Thank you. This helps us count trips saved.' }; break;
      case 'help': res = { reply: HELP_TEXT }; break;
      case 'bad': res = { reply: `HimSetu: Format not clear. Example: ${p.hint}` }; break;
      default: res = { reply: `HimSetu: We could not read that. ${HELP_TEXT}` };
    }

    const out = { intent: p.intent, ...res };
    if (ai) out.ai = { model: ai.model, ms: ai.ms, language: ai.language, command: ai.command, summary: ai.summary };
    await this.log({ channel, from, text: military ? '[hidden: military details]' : text, intent: p.intent, reply: res.reply, ref: res.ref || null, ai: out.ai || null, late: res.late || false });
    if (res.reply && !res.duplicate) await this.sms(from, res.reply);
    return out;
  }

  // Missed call to the SOS number. No text, so village comes from the phone registry.
  async missedCall(from) {
    const known = PHONES[from];
    return this.handleMessage({ from, text: known ? `SOS O ${known.village}` : 'SOS O', channel: 'missed call' });
  }

  // ---------- SOS ----------
  async sos({ from, code, village, channel, reqId, written, summary, text }) {
    const now = this.now();
    if (!village && PHONES[from]) village = PHONES[from].village;

    // Same request ID seen before: return the same case, never a new one.
    if (reqId) {
      const seen = await this.s.get('REQ', reqId);
      if (seen) {
        const c = await this.s.get('CASE', seen.ref);
        if (c && !c.channels.includes(channel)) {
          c.channels.push(channel);
          c.history.push({ at: now, what: `Same SOS also arrived by ${channel}. Merged.` });
          await this.s.put(c);
        }
        return { ref: seen.ref, duplicate: true, reply: `HimSetu: SOS already received. Ref ${seen.ref}.` };
      }
    }

    // Same phone sent an SOS in the last 30 minutes: merge into that case.
    const cases = await this.s.query('CASE');
    const recent = cases.find((c) => c.phone === from && c.status !== 'closed' && now - c.receivedAt < MERGE_WINDOW);
    if (recent) {
      if (!recent.channels.includes(channel)) recent.channels.push(channel);
      if (!recent.village && village) recent.village = village;
      if (recent.code === 'O' && code !== 'O') recent.code = code;
      recent.reqIds = [...new Set([...(recent.reqIds || []), ...(reqId ? [reqId] : [])])];
      recent.history.push({ at: now, what: `Another SOS from the same phone by ${channel}. Merged.` });
      await this.s.put(recent);
      if (reqId) await this.s.putIfAbsent({ pk: 'REQ', sk: reqId, ref: recent.ref, ttl: Math.floor(now / 1000) + 86400 });
      return { ref: recent.ref, merged: true, reply: `HimSetu: SOS already received. Ref ${recent.ref}. Help is being arranged.` };
    }

    const n = await this.s.incr('COUNTER', 'case', 1040);
    const ref = `CH-${n}`;
    if (reqId) {
      const ok = await this.s.putIfAbsent({ pk: 'REQ', sk: reqId, ref, ttl: Math.floor(now / 1000) + 86400 });
      if (!ok) return this.sos({ from, code, village, channel, reqId, written, summary, text });
    }
    const late = written ? now - written > LATE_AFTER : false;
    const v = villageByCode(village);
    const c = {
      pk: 'CASE', sk: ref, ref, phone: from, village: village || null, code: code || 'O',
      channels: [channel], reqIds: reqId ? [reqId] : [], writtenAt: written || now, receivedAt: now, late,
      status: 'new', assignee: null, summary: summary || null, text: text && text.length > 40 ? text.slice(0, 200) : null,
      history: [{ at: now, what: `SOS received by ${channel}.` }],
    };
    await this.s.put(c);
    await this.notify({
      subject: `HimSetu SOS ${ref}`,
      message: `SOS ${ref}: ${SOS_CODES[c.code]} at ${v ? v.name : 'unknown village'}. Phone ${from}. Channel ${channel}.`,
    });
    const where = v ? `Village ${v.name}.` : 'Reply with your village code, for example HMS.';
    return { ref, late, reply: `HimSetu: SOS received. Ref ${ref}. ${SOS_CODES[c.code]}. ${where} Control room has it. Keep your phone on.` };
  }

  async caseAction(ref, action, body = {}) {
    const now = this.now();
    const c = await this.s.get('CASE', ref);
    if (!c) return { error: 'No case with this reference.' };
    const v = villageByCode(c.village);
    if (action === 'assign') {
      c.status = 'assigned';
      c.assignee = body.assignee || (v ? v.phc : 'District team');
      c.history.push({ at: now, what: `Assigned to ${c.assignee}.` });
      await this.sms(c.phone, `HimSetu ${ref}: Help assigned. ${c.assignee} will call you on this number.`, 'update');
    } else if (action === 'forward') {
      c.status = 'forwarded';
      c.assignee = 'Army desk, Leh';
      c.history.push({ at: now, what: 'Forwarded to the Army desk for evacuation.' });
      await this.audit('control room', `forwarded ${ref} to Army desk`);
      await this.sms(c.phone, `HimSetu ${ref}: Your case is sent for evacuation. Stay where you are if it is safe. Keep the phone on.`, 'update');
    } else if (action === 'close') {
      c.status = 'closed';
      c.history.push({ at: now, what: 'Closed. Phone number and details will be deleted in 7 days.' });
      c.ttl = Math.floor(now / 1000) + 7 * 86400;
      await this.sms(c.phone, `HimSetu ${ref}: Case closed. Reply SOS if you need help again.`, 'update');
    } else if (ARMY_STEPS[action]) {
      if (c.status !== 'forwarded') return { error: 'This case is not with the Army desk.' };
      const plan = await this.armyPlan(c);
      const step = ARMY_STEPS[action];
      c.army = action;
      c.history.push({ at: now, what: `Army desk: ${step.log(plan, v)}` });
      if (action === 'handed') {
        c.status = 'closed';
        c.ttl = Math.floor(now / 1000) + 7 * 86400;
      }
      await this.audit('army desk', `${action} ${ref}`);
      await this.sms(c.phone, `HimSetu ${ref}: ${step.sms(plan, v)}`, 'update');
        } else {
      return { error: 'Unknown action.' };
    }
    await this.s.put(c);
    return { case: c };
  }

  async audit(who, what) {
    const at = this.now();
    await this.s.put({ pk: 'AUDIT', sk: `${ts(at)}#${rid()}`, at, who, what });
  }

  // Nearest Army aviation base, rough flight time, and the road to the village.
  async armyPlan(c) {
    const v = villageByCode(c.village);
    if (!v) return null;
    const base = ARMY_BASES.map((b) => ({ ...b, km: km(b, v) })).sort((a, b) => a.km - b.km)[0];
    const road = v.road ? await this.s.get('ROAD', v.road) : null;
    return {
      base: base.name,
      km: Math.round(base.km),
      eta: Math.round(10 + (base.km / 130) * 60),
      hospital: base.hospital,
      helipad: v.helipad,
      road: road ? { name: road.name, status: road.status } : { name: 'Road to the village', status: 'open' },
    };
  }

  // The Army desk sees only forwarded cases, and only these fields.
  // No soldier, unit or post data is stored, so none can be shown.
  async liaisonView() {
    await this.audit('army desk', 'opened Army desk');
    const now = this.now();
    const cases = (await this.s.query('CASE'))
      .filter((c) => c.history.some((h) => h.what.startsWith('Forwarded')))
      .filter((c) => c.status === 'forwarded' || (c.status === 'closed' && c.army === 'handed' && now - c.history.at(-1).at < 6 * H));
    const out = [];
    for (const c of cases) {
      const v = villageByCode(c.village);
      out.push({
        ref: c.ref, village: v ? v.name : 'Unknown', code: c.village, lat: v?.lat, lon: v?.lon, emergency: SOS_CODES[c.code], contact: c.phone,
        asha: v?.asha, receivedAt: c.receivedAt, step: c.army || null, done: c.status === 'closed', plan: await this.armyPlan(c),
        history: c.history.filter((h) => h.what.startsWith('Army') || h.what.startsWith('Forwarded')),
      });
    }
    return out.sort((a, b) => Number(a.done) - Number(b.done) || b.receivedAt - a.receivedAt);
  }

  // ---------- stock ----------
  async stockFind(from, item, area, place) {
    const now = this.now();
    const rows = (await this.s.query('STOCK')).filter((r) => r.item === item);
    if (!area) {
      const named = { LPG: 'LPG', MED: 'MED', KEROSENE: 'KEROSENE' }[item];
      if (place) return { reply: `HimSetu: Place "${place}" not known. Try ${named} LEH, ${named} NUBRA, ${named} KARGIL or ${named} ZANSKAR.` };
      return { reply: `HimSetu: Add your area. Example: ${named} NUBRA` };
    }
    const centre = AREAS[area];
    const ranked = rows
      .map((r) => {
        const shop = shopById(r.shop);
        const v = villageByCode(shop.village);
        return { ...r, shopName: shop.name, village: v, dist: km(centre, v), inArea: v.area === area, stale: now - r.updatedAt > STALE_AFTER };
      })
      .sort((a, b) => (b.qty > 0) - (a.qty > 0) || b.inArea - a.inArea || a.dist - b.dist)
      .slice(0, 3);
    await this.s.put({ pk: 'LAST', sk: from, shops: ranked.map((r) => r.sk), at: now });
    const label = { LPG: 'LPG', MED: 'Medicine', KEROSENE: 'Kerosene' }[item];
    const lines = ranked.map((r) => {
      const have = item === 'MED' ? (r.note || 'In stock') : r.qty > 0 ? `${r.qty} in stock` : `none${r.next ? `, next ${r.next}` : ''}`;
      const age = r.stale ? `${ago(r.updatedAt, now)}, call to confirm` : ago(r.updatedAt, now);
      return `${r.shopName}: ${have} (${age})`;
    });
    return {
      reply: `HimSetu ${label} near ${centre.name}: ${lines.join('; ')}. Reply WRONG if this is not right.`,
      results: ranked.map((r) => ({ shop: r.shopName, village: r.village.name, lat: r.village.lat, lon: r.village.lon, qty: r.qty, next: r.next, note: r.note, updatedAt: r.updatedAt, stale: r.stale, km: Math.round(r.dist) })),
    };
  }

  async stockPost(from, item, qty, next) {
    const shop = shopByPhone(from);
    if (!shop) return { reply: 'HimSetu: This number is not registered as a shop. Ask the district office to add it.' };
    const now = this.now();
    const key = `${item}#${shop.id}`;
    const cur = (await this.s.get('STOCK', key)) || { pk: 'STOCK', sk: key, item, shop: shop.id, flags: 0 };
    Object.assign(cur, { qty, next: next || cur.next || '', updatedAt: now, flags: 0 });
    await this.s.put(cur);
    return { reply: `HimSetu: Saved. ${item} ${qty} at ${shop.name}.${next ? ` Next refill ${next}.` : ''} Thank you.` };
  }

  async wrong(from) {
    const last = await this.s.get('LAST', from);
    if (!last || !last.shops?.length) return { reply: 'HimSetu: Send a stock search first, then WRONG if it was not right.' };
    const row = await this.s.get('STOCK', last.shops[0]);
    if (!row) return { reply: 'HimSetu: Thank you. Noted.' };
    row.flags = (row.flags || 0) + 1;
    await this.s.put(row);
    const shop = shopById(row.shop);
    return { reply: `HimSetu: Thank you. We marked ${shop.name} for a check.${row.flags >= 3 ? ' An official will call the shop.' : ''}` };
  }

  // ---------- roads and flights ----------
  async road(key, asked) {
    const now = this.now();
    const roads = await this.s.query('ROAD');
    const word = { open: 'OPEN', closed: 'CLOSED', oneway: 'ONE-WAY' };
    if (!key) {
      if (asked) return { reply: `HimSetu: Road "${asked}" not known. Try ROAD ZOJILA, ROAD KHARDUNGLA, ROAD CHADAR.` };
      return { reply: `HimSetu roads: ${roads.map((r) => `${r.key} ${word[r.status]}`).join(', ')}.` };
    }
    const r = roads.find((x) => x.key === key);
    return { reply: `HimSetu: ${r.name} is ${word[r.status]}. ${r.note} (${r.by}, ${ago(r.updatedAt, now)})`, road: r };
  }

  async roadSet(from, key, status, note) {
    const by = VERIFIED[from];
    if (!by) return { reply: 'HimSetu: Only verified officials can change road status.' };
    const r = await this.s.get('ROAD', key);
    Object.assign(r, { status, note: note || '', by, updatedAt: this.now() });
    await this.s.put(r);
    return { reply: `HimSetu: ${r.name} set to ${status}.` };
  }

  async flight() {
    const now = this.now();
    const fl = await this.s.query('FLIGHT');
    return { reply: `HimSetu flights: ${fl.map((f) => `${f.name} ${f.status}`).join('; ')}. (${ago(Math.max(...fl.map((f) => f.updatedAt)), now)})` };
  }

  // ---------- outages ----------
  async outage(from, kind, village, channel) {
    if (!village && PHONES[from]) village = PHONES[from].village;
    if (!village) return { reply: `HimSetu: Add your village code. Example: ${kind} DSK` };
    const now = this.now();
    const key = `${kind}#${village}`;
    const inc = (await this.s.get('INC', key)) || { pk: 'INC', sk: key, kind, village, phones: [], reports: 0, first: now, status: 'open' };
    if (inc.status === 'fixed') Object.assign(inc, { phones: [], reports: 0, first: now, status: 'open' });
    inc.reports += 1;
    if (!inc.phones.includes(from)) inc.phones.push(from);
    inc.last = now;
    inc.channels = [...new Set([...(inc.channels || []), channel])];
    await this.s.put(inc);
    const v = villageByCode(village);
    const what = kind === 'POWER' ? 'Power cut' : 'Water problem';
    return { reply: `HimSetu: ${what} in ${v.name} noted. ${inc.phones.length} households have reported it. The department can see it now.` };
  }

  async incidentAction(key, action) {
    const inc = await this.s.get('INC', key);
    if (!inc) return { error: 'No incident.' };
    if (action === 'fixed') {
      inc.status = 'fixed';
      inc.fixedAt = this.now();
      const v = villageByCode(inc.village);
      for (const p of inc.phones) await this.sms(p, `HimSetu: ${inc.kind === 'POWER' ? 'Power' : 'Water'} in ${v.name} is marked fixed. Reply ${inc.kind} ${inc.village} if it is not.`, 'update');
    }
    await this.s.put(inc);
    return { incident: inc };
  }

  // ---------- alerts ----------
  async sub(from, area) {
    await this.s.put({ pk: 'SUB', sk: `${area}#${from}`, area, phone: from, at: this.now() });
    return { reply: `HimSetu: You will get alerts for ${AREAS[area].name}. Send UNSUB to stop.` };
  }

  async unsub(from) {
    const subs = (await this.s.query('SUB')).filter((s) => s.phone === from);
    for (const s of subs) await this.s.del('SUB', s.sk);
    return { reply: 'HimSetu: Alerts stopped.' };
  }

  async alert(area, text) {
    const now = this.now();
    const subs = (await this.s.query('SUB')).filter((s) => area === 'ALL' || s.area === area);
    const phones = [...new Set(subs.map((s) => s.phone))];
    const body = `HimSetu alert ${area === 'ALL' ? 'Ladakh' : AREAS[area].name}: ${text}`;
    for (const p of phones) await this.sms(p, body, 'alert');
    await this.s.put({ pk: 'ALERT', sk: `${ts(now)}#${rid()}`, at: now, area, text, sent: phones.length });
    await this.notify({ subject: `HimSetu alert ${area}`, message: body });
    return { sent: phones.length };
  }

  // ---------- dashboard ----------
  async state() {
    const now = this.now();
    const [cases, incs, stock, roads, flights, flags, logs, alerts, subs] = await Promise.all(
      ['CASE', 'INC', 'STOCK', 'ROAD', 'FLIGHT', 'FLAG', 'LOG', 'ALERT', 'SUB'].map((p) => this.s.query(p)),
    );
    return {
      now,
      cases: cases.sort((a, b) => b.receivedAt - a.receivedAt).map(({ pk, sk, ...c }) => c),
      incidents: incs.map(({ pk, ...i }) => ({ key: i.sk, ...i, households: i.phones.length, phones: undefined })),
      stock: stock.map(({ pk, ...r }) => {
        const shop = shopById(r.shop);
        const v = villageByCode(shop.village);
        return { key: r.sk, item: r.item, qty: r.qty, next: r.next, note: r.note, flags: r.flags || 0, updatedAt: r.updatedAt, stale: now - r.updatedAt > STALE_AFTER, shop: shop.name, village: v.code };
      }),
      roads: roads.map(({ pk, sk, ...r }) => r),
      flights: flights.map(({ pk, sk, ...f }) => f),
      flags: flags.slice(-20).reverse().map(({ pk, sk, ...f }) => f),
      messages: logs.slice(-40).reverse().map(({ pk, sk, ttl, ...l }) => l),
      alerts: alerts.slice(-10).reverse().map(({ pk, sk, ...a }) => a),
      subscribers: subs.length,
      villages: VILLAGES,
      areas: AREAS,
    };
  }

  // ---------- demo seed ----------
  async reset() {
    await this.s.clear();
    const now = this.now();
    for (const r of ROADS) await this.s.put({ pk: 'ROAD', sk: r.key, ...r, updatedAt: now - 40 * 60e3 });
    for (const f of FLIGHTS) await this.s.put({ pk: 'FLIGHT', sk: f.key, ...f, updatedAt: now - 25 * 60e3 });
    for (const st of STOCK) await this.s.put({ pk: 'STOCK', sk: `${st.item}#${st.shop}`, item: st.item, shop: st.shop, qty: st.qty, next: st.next, note: st.note || '', updatedAt: now - st.hoursAgo * H, flags: 0 });
    let n = 1030;
    for (const c of SEED_CASES) {
      n += 1;
      const at = now - c.minsAgo * 60e3;
      await this.s.put({
        pk: 'CASE', sk: `CH-${n}`, ref: `CH-${n}`, phone: c.phone, village: c.village, code: c.code, channels: [c.channel], reqIds: [],
        writtenAt: at, receivedAt: at, late: false, status: c.status, assignee: c.assignee, summary: null, text: null,
        history: [{ at, what: `SOS received by ${c.channel}.` }, ...(c.status === 'forwarded' ? [{ at: at + 9 * 60e3, what: 'Forwarded to the Army desk for evacuation.' }] : [{ at: at + 6 * 60e3, what: `Assigned to ${c.assignee}.` }])],
      });
    }
    for (const o of SEED_OUTAGES) {
      const at = now - o.minsAgo * 60e3;
      const phones = Array.from({ length: o.reports }, (_, i) => `+91980000${(100 + i).toString()}${o.kind === 'POWER' ? '1' : '2'}`);
      await this.s.put({ pk: 'INC', sk: `${o.kind}#${o.village}`, kind: o.kind, village: o.village, phones, reports: o.reports, first: at, last: now - 10 * 60e3, status: 'open', channels: ['sms', 'app'] });
    }
    for (const area of ['NUBRA', 'KARGIL']) {
      for (const p of ['+919800000002', '+919800000004', '+919800000021', '+919800000022']) {
        await this.s.put({ pk: 'SUB', sk: `${area}#${p}`, area, phone: p, at: now });
      }
    }
    await this.s.put({ pk: 'COUNTER', sk: 'case', n: 1040 });
    return { ok: true };
  }
}

export { SOS_CODES, VILLAGES, findVillage };
