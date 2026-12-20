// Demo data for the prototype. Villages and roads are real places.
// Shops, phone numbers and people are made up for the demo.

export const AREAS = {
  LEH: { name: 'Leh', lat: 34.1526, lon: 77.5771 },
  NUBRA: { name: 'Nubra', lat: 34.5600, lon: 77.5000 },
  KARGIL: { name: 'Kargil', lat: 34.5539, lon: 76.1349 },
  ZANSKAR: { name: 'Zanskar', lat: 33.4667, lon: 76.8833 },
};

export const VILLAGES = [
  { code: 'LEH', name: 'Leh', area: 'LEH', lat: 34.1526, lon: 77.5771, network: '4G', asha: 'Dolma Angmo', phc: 'SNM Hospital, Leh', police: 'Leh police station', helipad: 'Leh airport', road: null },
  { code: 'CHG', name: 'Choglamsar', area: 'LEH', lat: 34.0985, lon: 77.5850, network: '4G', asha: 'Tsering Dolkar', phc: 'PHC Choglamsar', police: 'Choglamsar police post', helipad: 'Leh airport', road: null },
  { code: 'HMS', name: 'Hemis', area: 'LEH', lat: 33.9125, lon: 77.7031, network: '2G', asha: 'Padma Chorol', phc: 'PHC Karu', police: 'Karu police post', helipad: 'Karu', road: null },
  { code: 'LNG', name: 'Lingshed', area: 'LEH', lat: 34.1320, lon: 76.8150, network: 'none', asha: 'Yangchen Dolma', phc: 'Sub-centre Lingshed', police: 'Army post (HimSetu point)', helipad: 'Lingshed', road: 'CHADAR' },
  { code: 'PTK', name: 'Photoksar', area: 'LEH', lat: 34.1810, lon: 76.6250, network: 'none', asha: 'Rigzin Lhamo', phc: 'Sub-centre Photoksar', police: 'Panchayat office (HimSetu point)', helipad: 'Photoksar', road: 'CHADAR' },
  { code: 'DSK', name: 'Diskit', area: 'NUBRA', lat: 34.5417, lon: 77.5600, network: '4G', asha: 'Stanzin Dolma', phc: 'CHC Diskit', police: 'Diskit police station', helipad: 'Diskit', road: 'KHARDUNGLA' },
  { code: 'HDR', name: 'Hunder', area: 'NUBRA', lat: 34.5833, lon: 77.4833, network: '2G', asha: 'Sonam Palmo', phc: 'CHC Diskit', police: 'Diskit police station', helipad: 'Diskit', road: 'KHARDUNGLA' },
  { code: 'TRT', name: 'Turtuk', area: 'NUBRA', lat: 34.8461, lon: 76.8278, network: '2G', asha: 'Fatima Bano', phc: 'PHC Turtuk', police: 'Turtuk police post', helipad: 'Thoise', road: 'KHARDUNGLA' },
  { code: 'KGL', name: 'Kargil', area: 'KARGIL', lat: 34.5539, lon: 76.1349, network: '4G', asha: 'Zainab Bano', phc: 'District Hospital Kargil', police: 'Kargil police station', helipad: 'Kargil airport', road: null },
  { code: 'DRS', name: 'Drass', area: 'KARGIL', lat: 34.4314, lon: 75.7570, network: '2G', asha: 'Rehana Bano', phc: 'PHC Drass', police: 'Drass police station', helipad: 'Drass', road: null },
  { code: 'PDM', name: 'Padum', area: 'ZANSKAR', lat: 33.4667, lon: 76.8833, network: '2G', asha: 'Tsewang Dolma', phc: 'CHC Padum', police: 'Padum police station', helipad: 'Padum', road: 'PENSILA' },
];

// Army aviation bases that fly casualty evacuation in winter. Real airfields.
// The flight time is a rough estimate: 10 min to start up, then about 130 km/h.
export const ARMY_BASES = [
  { code: 'LEH', name: 'Leh air base', lat: 34.1359, lon: 77.5465, hospital: 'SNM Hospital, Leh' },
  { code: 'TOI', name: 'Thoise', lat: 34.6526, lon: 77.3751, hospital: 'SNM Hospital, Leh' },
  { code: 'KGL', name: 'Kargil airfield', lat: 34.5243, lon: 76.1557, hospital: 'District Hospital Kargil' },
];

export const ROADS = [
  { key: 'ZOJILA', name: 'Zojila (Srinagar to Kargil)', status: 'open', note: 'One lane cleared after the 12 Dec closure. Chains needed.', by: 'BRO' },
  { key: 'KHARDUNGLA', name: 'Khardung La (Leh to Nubra)', status: 'oneway', note: 'Up traffic in the morning, down traffic after noon.', by: 'Traffic police Leh' },
  { key: 'CHANGLA', name: 'Chang La (Leh to Pangong)', status: 'open', note: 'Black ice after 3 PM.', by: 'BRO' },
  { key: 'MANALI', name: 'Manali to Leh', status: 'closed', note: 'Closed for winter.', by: 'BRO' },
  { key: 'PENSILA', name: 'Pensi La (Kargil to Zanskar)', status: 'closed', note: 'Closed for winter.', by: 'District administration Kargil' },
  { key: 'CHADAR', name: 'Chadar ice trail (Zanskar river)', status: 'closed', note: 'Ice not thick enough yet near Nerak.', by: 'District administration Leh' },
];

export const FLIGHTS = [
  { key: 'LEH-DEL', name: 'Leh to Delhi', status: 'on time', note: '4 flights today. First at 7:40 AM.' },
  { key: 'LEH-SXR', name: 'Leh to Srinagar', status: 'delayed', note: 'Fog in Srinagar. Next update 11 AM.' },
  { key: 'LEH-IXJ', name: 'Leh to Jammu', status: 'on time', note: '1 flight today.' },
  { key: 'KGL-SXR', name: 'Kargil to Srinagar', status: 'no flight', note: 'No civil flight today.' },
];

// Phone numbers are fake. Verified numbers can post road status.
export const VERIFIED = {
  '+919000000001': 'Control room Leh',
  '+919000000002': 'BRO Project Himank',
  '+919000000003': 'Traffic police Leh',
};

export const SHOPS = [
  { id: 'S1', name: 'Leh LPG agency', village: 'LEH', phone: '+919100000001' },
  { id: 'S2', name: 'Diskit LPG point', village: 'DSK', phone: '+919100000002' },
  { id: 'S3', name: 'Hunder ration shop', village: 'HDR', phone: '+919100000003' },
  { id: 'S4', name: 'Kargil gas service', village: 'KGL', phone: '+919100000004' },
  { id: 'S5', name: 'Padum ration shop', village: 'PDM', phone: '+919100000005' },
  { id: 'S6', name: 'Main bazaar pharmacy, Leh', village: 'LEH', phone: '+919100000006' },
  { id: 'S7', name: 'CHC Diskit pharmacy', village: 'DSK', phone: '+919100000007' },
  { id: 'S8', name: 'Kargil medical store', village: 'KGL', phone: '+919100000008' },
];

const H = 3600 * 1000;
// hoursAgo lets the demo show fresh and stale entries.
export const STOCK = [
  { shop: 'S1', item: 'LPG', qty: 120, next: '24 Dec', hoursAgo: 2 },
  { shop: 'S2', item: 'LPG', qty: 0, next: '28 Dec', hoursAgo: 5 },
  { shop: 'S3', item: 'LPG', qty: 14, next: '', hoursAgo: 3 },
  { shop: 'S4', item: 'LPG', qty: 60, next: '26 Dec', hoursAgo: 1 },
  { shop: 'S5', item: 'LPG', qty: 8, next: '', hoursAgo: 70 },
  { shop: 'S3', item: 'KEROSENE', qty: 200, next: '', hoursAgo: 6 },
  { shop: 'S5', item: 'KEROSENE', qty: 40, next: '', hoursAgo: 30 },
  { shop: 'S6', item: 'MED', qty: 1, next: '', hoursAgo: 1, note: 'Insulin, paracetamol, ORS' },
  { shop: 'S7', item: 'MED', qty: 1, next: '', hoursAgo: 4, note: 'Paracetamol, ORS. No insulin.' },
  { shop: 'S8', item: 'MED', qty: 1, next: '', hoursAgo: 52, note: 'Insulin, inhalers' },
];

// Known phones and their home village. Lets a missed call find the village.
export const PHONES = {
  '+919800000001': { village: 'HMS', name: 'Demo villager, Hemis' },
  '+919800000002': { village: 'DSK', name: 'Demo villager, Diskit' },
  '+919800000003': { village: 'LNG', name: 'Demo villager, Lingshed' },
  '+919800000004': { village: 'KGL', name: 'Demo villager, Kargil' },
};

export const SEED_CASES = [
  { village: 'TRT', code: 'C', phone: '+919800000011', channel: 'sms', minsAgo: 34, status: 'assigned', assignee: 'PHC Turtuk team' },
  { village: 'PDM', code: 'P', phone: '+919800000012', channel: 'missed call', minsAgo: 75, status: 'forwarded', assignee: 'Army desk, Leh' },
];

export const SEED_OUTAGES = [
  { kind: 'POWER', village: 'HDR', reports: 6, minsAgo: 90 },
  { kind: 'WATER', village: 'CHG', reports: 3, minsAgo: 200 },
];

export const villageByCode = (c) => VILLAGES.find((v) => v.code === c);
export const shopById = (id) => SHOPS.find((s) => s.id === id);
export const shopByPhone = (p) => SHOPS.find((s) => s.phone === p);
export { H };
