# Video script (under 3 minutes)

The published video (2:25) was recorded from the live site with Playwright and narrated with Gemini TTS. The table below is the plan it follows.

| Time | Screen | Voice |
|---|---|---|
| 0:00 to 0:20 | Home page, hero | In winter, Ladakh's roads close, power fails and mobile data drops. A family in Hemis may need gas, medicine or a helicopter, with only 2G or no signal. Chadar is a winter lifeline that works on any phone, on any network. |
| 0:20 to 0:40 | Android app on 4G: Stock tab, LPG, Nubra | On 4G, the app works like any app. Here is LPG near Nubra, nearest first, with the age of each entry. Old entries say "call to confirm". |
| 0:40 to 1:05 | Network switch to "SMS only". Press SOS, Breathing, Send. Show the SMS line and the case on the map. | Now the phone loses data. I press SOS. The app sends it as one SMS, 23 characters, with a request ID and the time it was written. The control room sees it on the map within seconds, with a reference number. |
| 1:05 to 1:25 | Control room: "Assign local team". Phone gets the SMS. | The officer assigns the local health centre. The villager gets an SMS: help is assigned. |
| 1:25 to 1:45 | Network "No signal". SOS again. Then "2G". Show toast "No duplicate SOS". | With no signal at all, the SOS is saved on the phone. When signal returns, it goes first. The same request ID means the server never makes a second SOS. |
| 1:45 to 2:10 | Feature phone: ROAD ZOJILA, then "papa ko saans nahi aa rahi, Diskit". Messages tab shows the Bedrock line. | Most villagers have a feature phone. They text ROAD ZOJILA and get the status. If they write in Hinglish, Amazon Bedrock turns it into an SOS for Diskit, in under a second. |
| 2:10 to 2:30 | Control room: "Send to Army for evacuation". Army liaison page shows only that case. | Some cases need the Army. The liaison sees only the cases sent to them: village, emergency, contact, helipad. No GPS, no unit details, and every view is logged. |
| 2:30 to 2:50 | How it works page, architecture diagram | It runs on AWS in Mumbai: API Gateway and Lambda, DynamoDB, Bedrock, SNS for duty officers, Amazon Location for the map, and Amplify for the web app. |
| 2:50 to 2:58 | Home page | Chadar. Julley. You are not cut off. |
