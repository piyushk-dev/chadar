# HimSetu (हिम सेतु)

**Army and people, together through Ladakh's winter.** Jai Hind. 🇮🇳

In winter, snow closes the passes to Ladakh, power fails and mobile data drops. The soldiers posted there, their families and the local people are cut off together, and in deep winter the Indian Army is often the only way to reach a village. HimSetu connects them. People send an SOS, find LPG or medicine, check passes and report outages by app, SMS or a missed call. The district control room sends serious cases to the Army desk for rescue and evacuation. When data drops, the app sends an SMS. With no signal, it saves the request and sends it later.

The name: *him* is snow and *setu* is a bridge. HimSetu is the bridge over the snow between the Army and the people it serves.

HimSetu is an independent hackathon project. It is not an official Indian Army or Government of India service.

- Live demo: https://main.d1vvqc61y01ltr.amplifyapp.com
- API: https://005sg5loua.execute-api.ap-south-1.amazonaws.com/health
- Built for AWS Winter Hacks 2026 (WeMakeDevs x AWS Builder Center)

![HimSetu demo: Android app, feature phone and control room](docs/screenshot.png)

![Army desk: flight plan and evacuation steps](docs/army-desk.png)

## Who it is for

| Person | Needs | Uses |
|---|---|---|
| Villager, often on a feature phone | SOS, stock news, road status | SMS, missed call |
| ASHA worker or sarpanch | Raise SOS for others, report outages | Android app, SMS when there is no data |
| Shop or LPG agency | Post stock in seconds | SMS keyword |
| District control room | All SOS, outages and shortages on one map | Web dashboard |
| Army desk | Only the cases sent for rescue or evacuation, with a flight plan | Restricted view |
| Soldiers' families, drivers | Road, pass and flight status, area alerts | App or SMS |

## What works

1. **SOS.** By app button, SMS (`SOS B HMS`) or a missed call. The control room sees the village, the emergency type and the number. The sender gets a reference by SMS, then another SMS when help is assigned.
2. **Supply tracker.** Shops send `STOCK LPG 40 NEXT 28DEC`. Anyone sends `LPG NUBRA` and gets the nearest places with stock and the age of each entry. Entries older than 48 hours say "call to confirm". `WRONG` flags a bad answer.
3. **Road, pass and flight status.** `ROAD ZOJILA`, `FLIGHT LEH`. Only verified numbers (control room, BRO, police) can change road status.
4. **Outage reports.** `POWER DSK`, `WATER DSK`. Reports from one village merge into one incident with a household count. "Mark fixed" tells every reporter by SMS.
5. **Area alerts.** `SUB NUBRA`. The control room sends an alert to every subscriber in an area.
6. **Free text.** "papa ko saans nahi aa rahi, Diskit" becomes `SOS B DSK`. Amazon Bedrock (Nova 2 Lite) rewrites Hindi, Hinglish or English into a command. The keyword parser checks the result, so the model cannot start an action of its own.
7. **Army desk.** When the road is shut, the control room sends the case to the Army desk. For each case the desk gets a flight plan: the nearest Army aviation base (Leh, Thoise or Kargil), distance, rough flight time, helipad, hospital, and whether the road is closed. The officer moves the case through four steps: accept, helicopter airborne, patient on board, handed to hospital. Each step sends the family an SMS. "Cannot fly: weather" tells the family the Army will try again at first light. The desk sees only forwarded cases, never GPS, units or posts, and every view and action is written to an audit log.

## Network tiers

The app picks the best tier before each send.

| Phone has | HimSetu does |
|---|---|
| 4G or Wi-Fi | Normal API call |
| 2G | Text-only mode, about 110 bytes per request |
| Signal, no data | Sends the command as one SMS, with a request ID and the time it was written: `SOS B HMS #AM878H @1801` |
| Calls only | Missed call to the SOS line logs an SOS from the phone's home village |
| No signal | Saves the request on the phone. Sends it when signal returns, SOS first. Old searches expire. SOS never expires. |

Each request has an ID made on the phone. The server ignores repeats, so a retry or a second copy by another channel never creates a second SOS. Two SOS from one phone within 30 minutes merge into one case. A late SMS is marked late, with both times shown.

## Architecture

```
HimSetu app ─┐
SMS gateway ─┼─> API Gateway (HTTP API) ─> Lambda (Node.js 22) ─┬─> DynamoDB (cases, stock, roads, TTL)
Missed call ─┘                                                  ├─> Amazon Bedrock (Nova 2 Lite, free text)
                                                                └─> Amazon SNS (SOS copy to duty officers)
Dashboard on AWS Amplify ─> API Gateway
                         └─> Amazon Location Service (satellite map, India political view)
```

Everything runs in ap-south-1 (Mumbai). One Lambda handles every channel, so an SOS follows the same steps whether it came by app, SMS or missed call.

| AWS service | What it does in HimSetu |
|---|---|
| AWS Lambda | Parses commands, dedupes by request ID, merges cases, writes SMS replies |
| Amazon API Gateway | HTTP API for the app, the SMS webhook and the missed-call webhook |
| Amazon DynamoDB | Cases, stock, roads, flights, outages, subscriptions, outbox. TTL deletes closed cases after 7 days |
| Amazon Bedrock | Nova 2 Lite turns free text into a command and flags military details |
| Amazon SNS | Copies every SOS and alert to duty officers, so an SOS still reaches them if the dashboard is down |
| Amazon Location Service | Satellite map tiles for the control room, with India's political view |
| AWS Amplify Hosting | Hosts the web app and dashboard |
| AWS SAM | The whole backend is one template: `template.yaml` |

## Safety rules for the soldier side

- No GPS, no location history, no contact upload. Location comes from a village code.
- No fields for unit, rank, post or regiment. Messages that mention units, convoys or movements are hidden from every feed and listed for an official.
- Road status shows only open, closed or one-way. No convoy or timing details.
- Only the emergency type code is stored, not health details.

## Patriotic theme

The site uses the tricolour: saffron and India green as accents, Ashoka Chakra navy for actions, a tricolour strip at the top and bottom of every page, and a spinning chakra with "जय हिन्द" on the home page. It does not use the State Emblem or any Army insignia.

## What is simulated in the demo

- **SMS and missed calls.** Real SMS in India needs DLT registration and a gateway number. The demo has a feature phone on screen that posts to the same webhook a gateway would call. `POST /sms` already accepts Twilio and Exotel form posts and answers Twilio with TwiML.
- **The network switch** on the demo page sets the tier of the on-screen Android phone. On a real phone, `#/app` follows the browser's online and offline state.
- **Shops, people and phone numbers** are sample data. Villages, roads and passes are real places.

## Run it

Backend tests (no AWS needed):

```
cd backend
npm test
```

Local API with an in-memory store, and the web app:

```
node backend/local.mjs
cd web && npm install && npm run dev
```

Deploy (AWS SAM CLI and AWS CLI, region ap-south-1):

```
sam build && sam deploy
bash scripts/deploy_web.sh
curl -X POST <ApiUrl>/demo/reset
```

## API

| Method and path | Does |
|---|---|
| `POST /message` | App request: `{from, text, reqId, writtenAt}` |
| `POST /sms` | SMS webhook: JSON `{from, text}` or Twilio / Exotel form |
| `POST /missed-call` | Missed-call webhook: `{from}` |
| `GET /outbox?phone=` | SMS sent to a phone (used by the on-screen phones) |
| `GET /state` | Everything the dashboard shows |
| `POST /cases/{ref}/assign`, `/forward`, `/close` | Control room actions |
| `POST /incidents/{key}/fixed` | Close an outage and tell reporters |
| `POST /alerts` | `{area, text}` to every subscriber |
| `GET /liaison` | Army desk view with flight plans, needs `x-liaison-key` |
| `POST /liaison/{ref}/{accept\|airborne\|picked\|handed\|weather}` | Army desk steps. Each one texts the family |

## Next

1. Real SMS and missed calls through Exotel or MSG91, with DLT templates
2. Voice menu in Ladakhi, Hindi and Urdu with Amazon Polly and Amazon Connect
3. USSD menu with BSNL
4. Bluetooth and Wi-Fi Direct relay between phones
5. Shortage forecasts from past winters' stock data

## AI tools used

- Claude Code (Claude Opus 5.5) helped write the code, the tests and these docs.
- Amazon Bedrock (Nova 2 Lite) runs inside the product to read free-text SMS.
- The demo video was recorded from the live site with Playwright. Amazon Polly (generative voice Kajal, Indian English) made the voiceover.
