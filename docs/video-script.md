# Video script (HimSetu, 2:43)

Recorded from the live site with Playwright (Chrome screencast). Voiceover by Amazon Polly, generative voice Kajal (Indian English). The captions show the same words. The intro and end cards are drawn on the page.

| Time | Screen | Voice |
|---|---|---|
| 0:00 to 0:25 | Title card, then home page | Every winter, snow cuts Ladakh off. Zojila closes for days, and Zanskar for months. Power fails, and many villages have only 2G, or no signal at all. When someone is seriously ill and the road is shut, often only an Army helicopter can reach them. HimSetu links the village, the district control room and the Army, on any phone, on any network. |
| 0:25 to 0:37 | App on 4G, Stock tab | On 4G, HimSetu works like any app. Shops post their stock by SMS, so this family in Hemis can find the nearest LPG, and see how old each entry is. |
| 0:37 to 0:55 | SMS only, SOS, Breathing, Send. Case on the map | Now the phone loses mobile data. The family presses SOS for a breathing problem. The app sends it as one short SMS, with a request ID and the time it was written. Within seconds, the control room in Leh sees it on the map. |
| 0:55 to 1:08 | No signal, SOS queued, then 2G. "No duplicate SOS" | With no signal at all, the SOS is saved on the phone. When signal comes back, it goes first. Every request carries the same ID, so the server never creates a second SOS. |
| 1:08 to 1:18 | Control room: Send to Army for evacuation | The patient needs a hospital, fast. The officer sends the case to the Army desk, and the family gets an SMS. |
| 1:18 to 1:49 | Army desk: flight plans, Accept, Helicopter airborne, Patient on board | The Army desk sees only the cases sent to it. For each one, HimSetu plans the flight: the nearest Army aviation base, the flight time, the helipad and the hospital. Here, Pensi La is closed, so Padum is air only. The officer accepts the Hemis case. The helicopter takes off. The patient is on board. Every step goes to the family as an SMS. The desk never sees GPS, units or posts, and every view is logged. |
| 1:49 to 1:57 | App Messages tab with the Army updates | Back in Hemis, the family got every update by SMS, with no mobile data. |
| 1:57 to 2:14 | Feature phone: FLIGHT LEH, then Hinglish SOS. Messages tab shows Bedrock | Many people have a basic phone. A soldier's family texts FLIGHT LEH to check flights. Someone in Diskit writes in Hinglish that their father cannot breathe. Amazon Bedrock reads it in under a second, and turns it into an SOS for Diskit. |
| 2:14 to 2:43 | How it works, architecture. End card | HimSetu runs on AWS in Mumbai, so data stays in India. API Gateway and one Lambda function handle the app, SMS and missed calls. DynamoDB stores cases and stock. Bedrock reads free text. SNS copies every SOS to duty officers. Amazon Location draws the map, and Amplify hosts the app. HimSetu. Julley. You are not cut off. |
