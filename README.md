# HimSetu (हिम सेतु)

Winter help for Ladakh that works on any phone, on any network. People send an SOS, find LPG or medicine and check roads by app, SMS or a missed call. When the road is shut, the district control room sends the case to the Army desk. The desk gets a flight plan and texts the family at every step.

*Him* means snow and *setu* means bridge. The project started as Chadar, so the code and the AWS resources still use that name.

- Demo video (2:43): [himsetu-demo.mp4](https://github.com/piyushk-dev/chadar/releases/download/demo-video/himsetu-demo.mp4)
- Live demo: https://main.d1vvqc61y01ltr.amplifyapp.com
- Army desk: https://main.d1vvqc61y01ltr.amplifyapp.com/#/liaison (demo key `liaison-demo`)
- Built for AWS Winter Hacks 2026 (WeMakeDevs x AWS Builder Center)

![Demo page: Android app, feature phone and the Leh control room](docs/screenshot.png)

## The problem

Snow closes Zojila for days at a time and the roads to Zanskar for months. Power fails, and many villages have only 2G or no signal at all. To get gas, medicine or a helicopter, people phone whoever they know. When someone is seriously ill and the road is shut, an Army helicopter is often the only way out.

## How one SOS moves

This is what the demo video shows. Every step runs on the live AWS stack.

1. A family in Hemis has signal but no mobile data. They press SOS and pick "Breathing". The app sends one SMS of 23 characters: `SOS B HMS #AM878H @1801` (emergency code, village code, request ID, time written).
2. Lambda reads it, opens case CH-1041 and replies with the reference by SMS. SNS copies the SOS to duty officers. The control room map moves to Hemis.
3. The signal drops and the family presses SOS again. The app saves it on the phone. When signal returns, it sends the SOS first. The server sees a request ID it already has and does not open a second case.
4. The officer sends the case to the Army desk. The desk sees a flight plan: Leh air base, 29 km, about 23 minutes, Karu helipad, SNM Hospital Leh.
5. The officer clicks Accept, then Helicopter airborne, then Patient on board. Each click sends the family an SMS, for example: "A helicopter from Leh air base will land at Karu helipad in about 23 min."

![Army desk: flight plan, evacuation steps and map](docs/army-desk.png)

## Features

| Feature | Example | Notes |
|---|---|---|
| SOS | App button, `SOS B HMS`, or a missed call | Codes: B breathing, P pregnancy, I injury, C cold, F fire, O other |
| Stock search | `LPG NUBRA`, `MED LEH`, `KEROSENE ZANSKAR` | Nearest places with stock first. Entries older than 48 hours say "call to confirm". `WRONG` flags a bad answer. |
| Stock update | `STOCK LPG 40 NEXT 28DEC` | Registered shop numbers only |
| Roads and flights | `ROAD ZOJILA`, `FLIGHT LEH` | Only verified numbers (control room, BRO, police) can change road status |
| Outages | `POWER DSK`, `WATER DSK` | Reports from one village merge into one incident. "Mark fixed" texts every reporter. |
| Area alerts | `SUB NUBRA` | The control room texts every subscriber in an area |
| Free text | "papa ko saans nahi aa rahi, Diskit" | Amazon Bedrock (Nova 2 Lite) rewrites it as `SOS B DSK`. The keyword parser checks the result, so the model cannot start an action of its own. |
| Army desk | Accept, airborne, on board, handed to hospital | Flight plan from the nearest of Leh, Thoise and Kargil. "Cannot fly: weather" tells the family the Army will try at first light. |

Hindi words work too: `MADAD`, `GAS`, `DAWAI`, `BIJLI`, `PANI`, `SADAK`.

## Network tiers

The app checks the network before each send and uses the best tier that works. No feature needs mobile data.

| Phone has | HimSetu does |
|---|---|
| 4G or Wi-Fi | Normal API call |
| 2G | Text-only mode, about 110 bytes per request |
| Signal, no data | Sends the command as one SMS with a request ID and the time it was written |
| Calls only | A missed call to the SOS line logs an SOS from the phone's home village |
| No signal | Saves the request on the phone and sends it when signal returns, SOS first |

Two SOS from one phone within 30 minutes merge into one case. An SMS that arrives more than 15 minutes after it was written is marked late, and both times are shown.

## Architecture

```
HimSetu app ─┐
SMS gateway ─┼─> API Gateway (HTTP API) ─> Lambda (Node.js 22) ─┬─> DynamoDB
Missed call ─┘                                                  ├─> Amazon Bedrock (Nova 2 Lite)
                                                                └─> Amazon SNS (duty officers)
Web app on AWS Amplify ─> API Gateway
                       └─> Amazon Location Service (satellite map, India political view)
```

Everything runs in ap-south-1 (Mumbai), so data stays in India. One Lambda handles every channel, so an SOS follows the same steps whether it came by app, SMS or missed call.

| AWS service | Job |
|---|---|
| AWS Lambda | Parses commands, removes duplicates by request ID, merges cases, plans Army flights, writes SMS replies |
| Amazon API Gateway | HTTP API for the app, the SMS webhook and the missed-call webhook |
| Amazon DynamoDB | One table for cases, stock, roads, outages, subscriptions, the SMS outbox and the audit log. TTL deletes closed cases after 7 days. |
| Amazon Bedrock | Nova 2 Lite reads free text and flags military details |
| Amazon SNS | Copies every SOS and alert to duty officers, so an SOS still reaches them if the dashboard is down |
| Amazon Location Service | Satellite map for the control room and the Army desk |
| AWS Amplify Hosting | Hosts the web app |
| AWS SAM | The whole backend is one template, [`template.yaml`](template.yaml) |

## Safety and privacy

- No GPS and no contact upload. A case's location is its village code.
- No fields for unit, rank, post or regiment. Messages that mention units, convoys or movements are hidden from every feed and listed for an official.
- Road status is only open, closed or one-way. No convoy or timing details.
- The Army desk sees only the cases sent to it, and only the village, emergency, contact and flight plan. Every view and every action goes into an audit log.
- Only the emergency code is stored, not health details. Closed cases are deleted after 7 days (DPDP Act 2023).

## What the demo simulates

- **SMS and missed calls.** Real SMS in India needs DLT registration and a gateway number. The on-screen feature phone posts to the same webhook a gateway would call. `POST /sms` already accepts Twilio and Exotel form posts.
- **The network switch** sets the tier of the on-screen Android phone. On a real phone, `#/app` follows the browser's online and offline state.
- **Shops, people and phone numbers** are sample data. Villages, roads, passes and airfields are real. Flight times are rough estimates (10 minutes to start, then 130 km/h).

## Run it

Backend tests, no AWS needed:

```
cd backend
node --test test/chadar.test.mjs
```

Local API with an in-memory store, and the web app:

```
node backend/local.mjs
cd web && npm install && npm run dev
```

Deploy with the AWS SAM CLI and the AWS CLI, region ap-south-1:

```
sam build && sam deploy
bash scripts/deploy_web.sh
curl -X POST <ApiUrl>/demo/reset
```

## API

| Method and path | Does |
|---|---|
| `POST /message` | App request: `{from, text, reqId, writtenAt}` |
| `POST /sms` | SMS webhook: JSON `{from, text}`, or a Twilio or Exotel form |
| `POST /missed-call` | Missed-call webhook: `{from}` |
| `GET /outbox?phone=` | SMS sent to a phone (used by the on-screen phones) |
| `GET /state` | Everything the control room shows |
| `POST /cases/{ref}/assign`, `/forward`, `/close` | Control room actions |
| `POST /incidents/{key}/fixed` | Close an outage and text the reporters |
| `POST /alerts` | `{area, text}` to every subscriber |
| `GET /liaison` | Army desk cases with flight plans. Needs `x-liaison-key`. |
| `POST /liaison/{ref}/{step}` | Army desk step: `accept`, `airborne`, `picked`, `handed` or `weather` |
| `POST /demo/reset` | Reload the sample data |

## Project layout

```
backend/src/parse.mjs    SMS commands, Hindi words, request ID and time
backend/src/chadar.mjs   Cases, stock, roads, outages, alerts, Army desk
backend/src/ai.mjs       Bedrock free-text reader
backend/src/router.mjs   HTTP routes, shared by Lambda and the local server
backend/src/seed.mjs     Sample villages, roads, shops and Army airfields
web/src/                 Android app, feature phone, control room, Army desk
template.yaml            AWS SAM template
scripts/deploy_web.sh    Build and upload the web app to Amplify
```

## Next

1. Real SMS and missed calls through Exotel or MSG91, with DLT templates
2. A voice menu in Ladakhi, Hindi and Urdu with Amazon Connect and Amazon Polly
3. Live weather for the Army desk, so "Cannot fly" comes from data
4. Bluetooth and Wi-Fi Direct relay between phones
5. Shortage forecasts from past winters' stock data

## Team

- [Utkarsh Srivastava](https://github.com/Utkarsh-Srivastava29) (team lead)
- [Piyush Kumar](https://github.com/piyushk-dev)
- [Lakshya Agarwal](https://github.com/Lakshya0000)
- [Amritanshu Priyadarshi](https://github.com/Amritanshu05)

## AI tools used

- Claude Code (Claude Opus 5.5) helped write the code, the tests and these docs.
- Amazon Bedrock (Nova 2 Lite) reads free-text SMS inside the product.
- Amazon Polly (generative voice Kajal) read the video voiceover. Playwright recorded the video from the live site.

HimSetu is an independent hackathon project. It is not an official Indian Army or Government of India service.
