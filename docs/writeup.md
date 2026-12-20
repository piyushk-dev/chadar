# HimSetu: submission writeup

## The problem

Ladakh's winter cuts people off without warning. Snow and avalanches close Zojila for days. The 12 December 2026 closure lasted three days. Zanskar and the villages past Lingshed and Photoksar are cut off for months. LPG, kerosene and medicine come by road or air, so people travel far in −20°C to find an empty shop. A patient in a far village depends on who the family can phone. Many villages have only 2G, some have no signal, and towers lose power in the cold.

No one place tells a villager what is open, what is in stock, or how to get help, on the phone they actually own.

## What we built

HimSetu is a winter lifeline for Ladakh that brings the Army and the people together, and keeps working as the network gets worse. The Army desk gets the cases that need a rescue team or a helicopter, so the soldiers posted in Ladakh can help the local people through the winter. Every feature works over plain SMS. The app only adds a richer view.

- **SOS** by app, SMS or missed call. The control room sees it on a map within seconds. The sender gets a reference number by SMS, and another SMS when help is assigned or the case is sent to the Army for evacuation.
- **Stock:** shops post LPG, kerosene and medicine stock by SMS. Villagers text `LPG NUBRA` and get the nearest places with stock and the age of each entry.
- **Roads, passes and flights,** set only by verified officials.
- **Power and water outages,** merged per village so officials see one incident with a household count.
- **Area alerts** by SMS to subscribers.
- **Free text** in Hindi, Hinglish or English, read by Amazon Bedrock.

The app steps down by itself: 4G, then 2G text-only mode, then one SMS, then a queue on the phone. Each request has an ID made on the phone, so retries and copies by other channels never create a second SOS.

Soldiers use HimSetu for road and flight status and their families use it for alerts. The Army is also a responder. When the road is shut, the control room sends the case to the Army desk. The desk gets a flight plan for each case: the nearest Army aviation base, distance, flight time, helipad, hospital and road status. The officer moves the case through accept, airborne, patient on board and handed to hospital, and each step texts the family. If weather stops flying, the family is told and the ASHA worker stays in touch. The desk sees only the cases sent to it. HimSetu collects no GPS, has no unit or rank fields, and hides messages that mention units or movements.

## Where AWS fits

Everything runs in ap-south-1 (Mumbai), so data stays in India.

- **API Gateway + Lambda (Node.js 22):** one handler for the app, the SMS webhook and the missed-call webhook. It parses commands, dedupes by request ID, merges cases and writes SMS replies.
- **DynamoDB:** cases, stock, roads, outages, subscriptions and the SMS outbox. TTL deletes closed cases after 7 days, in line with the DPDP Act 2023.
- **Amazon Bedrock (Nova 2 Lite):** turns free-text SMS into a HimSetu command in under a second, and flags military details. The keyword parser checks the model's output, so the model cannot start an action on its own.
- **Amazon SNS:** copies every SOS and alert to duty officers, so an SOS still reaches them if the control room's internet is down.
- **Amazon Location Service:** satellite map of Ladakh for the control room, with India's political view.
- **AWS Amplify Hosting:** the web app and dashboard.
- **AWS SAM:** the backend is one template.

## What is simulated

Real SMS in India needs DLT registration and a gateway number, which we could not get in four days. The demo shows a feature phone on screen that posts to the same webhook a gateway would call. The webhook already accepts Twilio and Exotel formats. Shops, people and phone numbers are sample data. Villages, roads and passes are real.

## AI tools used

- Claude Code (Claude Opus 5.5) for code, tests and docs.
- Amazon Polly (generative voice Kajal) for the video voiceover. Playwright recorded the video from the live site.
- Amazon Bedrock Nova 2 Lite inside the product.

## Links

- Live: https://main.d1vvqc61y01ltr.amplifyapp.com
- Code: https://github.com/piyushk-dev/chadar
