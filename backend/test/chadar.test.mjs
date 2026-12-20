import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseSms, hasMilitaryInfo, writtenToMs } from '../src/parse.mjs';
import { MemoryStore } from '../src/store.mjs';
import { Chadar } from '../src/chadar.mjs';

async function fresh(now = Date.UTC(2026, 11, 20, 12, 0)) {
  const clock = { t: now };
  const app = new Chadar({ store: new MemoryStore(), now: () => clock.t });
  await app.reset();
  return { app, clock };
}

test('parses SOS with code and village', () => {
  assert.deepEqual(parseSms('sos b hms'), { intent: 'sos', code: 'B', village: 'HMS', reqId: null, written: null });
  assert.equal(parseSms('SOS P Padum').village, 'PDM');
  assert.equal(parseSms('MADAD').intent, 'sos');
});

test('parses app SMS with request ID and written time', () => {
  const p = parseSms('SOS B HMS #K3F9X2 @1742');
  assert.equal(p.reqId, 'K3F9X2');
  assert.equal(p.written, '1742');
});

test('parses stock, road, outage, sub keywords and Hindi words', () => {
  assert.deepEqual(parseSms('STOCK LPG 40 NEXT 28DEC'), { intent: 'stock_post', item: 'LPG', qty: 40, next: '28 Dec', reqId: null, written: null });
  assert.equal(parseSms('gas nubra').item, 'LPG');
  assert.equal(parseSms('gas nubra').area, 'NUBRA');
  assert.equal(parseSms('dawai diskit').area, 'NUBRA');
  assert.equal(parseSms('ROAD ZOJILA').road, 'ZOJILA');
  assert.equal(parseSms('sadak khardung la').road, 'KHARDUNGLA');
  assert.deepEqual(parseSms('bijli dsk'), { intent: 'outage', kind: 'POWER', village: 'DSK', reqId: null, written: null });
  assert.equal(parseSms('SUB KARGIL').area, 'KARGIL');
  assert.equal(parseSms('my grandmother is not well').intent, 'unknown');
});

test('flags military details', () => {
  assert.ok(hasMilitaryInfo('convoy of 3 battalion moving to Drass tonight'));
  assert.ok(!hasMilitaryInfo('LPG NUBRA'));
});

test('written time maps to the same day, or yesterday if in the future', () => {
  const recv = Date.UTC(2026, 11, 20, 12, 30); // 18:00 IST
  assert.equal(new Date(writtenToMs('1742', recv)).toISOString(), '2026-12-20T12:12:00.000Z');
  assert.equal(new Date(writtenToMs('2300', recv)).toISOString(), '2026-12-19T17:30:00.000Z');
});

test('SOS creates a case and an SMS reply with a reference', async () => {
  const { app } = await fresh();
  const r = await app.handleMessage({ from: '+911', text: 'SOS B HMS', channel: 'sms' });
  assert.equal(r.intent, 'sos');
  assert.match(r.reply, /Ref CH-1041/);
  const out = await app.outbox('+911');
  assert.equal(out.length, 1);
});

test('retry with the same request ID never makes a second case', async () => {
  const { app } = await fresh();
  await app.handleMessage({ from: '+912', text: 'SOS B HMS', channel: 'app', reqId: 'abc123' });
  const again = await app.handleMessage({ from: '+912', text: 'SOS B HMS #ABC123', channel: 'sms' });
  assert.equal(again.duplicate, true);
  const st = await app.state();
  const mine = st.cases.filter((c) => c.phone === '+912');
  assert.equal(mine.length, 1);
  assert.deepEqual(mine[0].channels.sort(), ['app', 'sms']);
});

test('second SOS from the same phone within 30 min merges', async () => {
  const { app, clock } = await fresh();
  await app.handleMessage({ from: '+913', text: 'SOS HMS', channel: 'sms' });
  clock.t += 10 * 60e3;
  await app.missedCall('+913');
  const st = await app.state();
  assert.equal(st.cases.filter((c) => c.phone === '+913').length, 1);
  clock.t += 40 * 60e3;
  await app.handleMessage({ from: '+913', text: 'SOS HMS', channel: 'sms' });
  assert.equal((await app.state()).cases.filter((c) => c.phone === '+913').length, 2);
});

test('late SMS is flagged', async () => {
  const now = Date.UTC(2026, 11, 20, 12, 30); // 18:00 IST
  const { app } = await fresh(now);
  const r = await app.handleMessage({ from: '+914', text: 'SOS C LNG #LATE01 @1500', channel: 'sms' });
  assert.equal(r.late, true);
});

test('missed call from a known phone uses its village', async () => {
  const { app } = await fresh();
  const r = await app.missedCall('+919800000003');
  assert.match(r.reply, /Lingshed/);
});

test('stock lookup puts places with stock first and marks old entries', async () => {
  const { app } = await fresh();
  const r = await app.handleMessage({ from: '+915', text: 'LPG NUBRA', channel: 'sms' });
  assert.match(r.reply, /^HimSetu LPG near Nubra: Hunder ration shop: 14 in stock/);
  const z = await app.handleMessage({ from: '+915', text: 'LPG ZANSKAR', channel: 'sms' });
  assert.match(z.reply, /call to confirm/);
});

test('only shops can post stock, only officials can set roads', async () => {
  const { app } = await fresh();
  assert.match((await app.handleMessage({ from: '+916', text: 'STOCK LPG 5' })).reply, /not registered/);
  assert.match((await app.handleMessage({ from: '+919100000002', text: 'STOCK LPG 40 NEXT 28DEC' })).reply, /Saved. LPG 40 at Diskit/);
  assert.match((await app.handleMessage({ from: '+916', text: 'ROADSET ZOJILA CLOSED snow' })).reply, /Only verified/);
  assert.match((await app.handleMessage({ from: '+919000000002', text: 'ROADSET ZOJILA CLOSED avalanche risk' })).reply, /set to closed/);
  assert.match((await app.handleMessage({ from: '+916', text: 'ROAD ZOJILA' })).reply, /CLOSED. avalanche risk/);
});

test('outage reports from one village merge into one incident', async () => {
  const { app } = await fresh();
  await app.handleMessage({ from: '+917', text: 'POWER DSK' });
  await app.handleMessage({ from: '+918', text: 'BIJLI DSK' });
  await app.handleMessage({ from: '+918', text: 'POWER DSK' });
  const inc = (await app.state()).incidents.find((i) => i.key === 'POWER#DSK');
  assert.equal(inc.households, 2);
  assert.equal(inc.reports, 3);
});

test('alerts go to subscribers of the area only', async () => {
  const { app } = await fresh();
  await app.handleMessage({ from: '+919', text: 'SUB ZANSKAR' });
  const r = await app.alert('ZANSKAR', 'LPG truck reaches Padum at 2 PM.');
  assert.equal(r.sent, 1);
  const out = await app.outbox('+919');
  assert.match(out.at(-1).text, /LPG truck/);
});

test('liaison sees only forwarded cases and limited fields', async () => {
  const { app } = await fresh();
  const r = await app.handleMessage({ from: '+920', text: 'SOS P PDM' });
  let view = await app.liaisonView();
  assert.equal(view.length, 1); // the seeded forwarded case only
  await app.caseAction(r.ref, 'forward');
  view = await app.liaisonView();
  assert.equal(view.length, 2);
  assert.deepEqual(Object.keys(view[0]).sort(), ['asha', 'code', 'contact', 'done', 'emergency', 'history', 'lat', 'lon', 'plan', 'receivedAt', 'ref', 'step', 'village']);
});

test('military details are hidden and flagged', async () => {
  const { app } = await fresh();
  const r = await app.handleMessage({ from: '+921', text: 'convoy of 3 battalion moving to Drass' });
  assert.equal(r.intent, 'flagged');
  const st = await app.state();
  assert.equal(st.flags.length, 1);
  assert.equal(st.messages[0].text, '[hidden: military details]');
});

test('free text goes through the AI parser and back through the keyword parser', async () => {
  const store = new MemoryStore();
  const ai = async () => ({ command: 'SOS B HMS', military: false, language: 'Hinglish', summary: 'Father cannot breathe', model: 'test', ms: 1 });
  const app = new Chadar({ store, ai });
  await app.reset();
  const r = await app.handleMessage({ from: '+922', text: 'papa ko saans nahi aa rahi, Hemis gaon' });
  assert.equal(r.intent, 'sos');
  assert.equal(r.ai.language, 'Hinglish');
  const bad = new Chadar({ store, ai: async () => ({ command: 'DELETE EVERYTHING', military: false }) });
  assert.equal((await bad.handleMessage({ from: '+923', text: 'hello' })).intent, 'unknown');
});
