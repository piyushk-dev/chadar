function Box({ x, y, w = 190, h = 56, title, sub, aws }) {
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx="8" fill={aws ? '#eaf1f5' : '#fff'} stroke={aws ? '#0b2a6f' : '#c9d6df'} strokeWidth="1.5" />
      <text x={x + 12} y={y + 23} fontSize="15" fontWeight="700" fill="#16202b">{title}</text>
      {sub && <text x={x + 12} y={y + 42} fontSize="12.5" fill="#4a5a6a">{sub}</text>}
    </g>
  );
}
const A = ({ d }) => <path d={d} fill="none" stroke="#4a5a6a" strokeWidth="1.6" markerEnd="url(#ah)" />;

export default function How() {
  return (
    <main className="page">
      <h1>How HimSetu works</h1>
      <p>Every channel sends the same short command, such as SOS B HMS or LPG NUBRA. One backend on AWS handles them all, so an SOS follows the same steps whether it came from the app, an SMS or a missed call.</p>

      <h2>Architecture</h2>
      <svg className="arch" viewBox="0 0 1000 380" role="img" aria-label="Architecture: app, SMS and missed call go to API Gateway and one Lambda function, which uses DynamoDB, Bedrock and SNS. The dashboard on Amplify reads the API and Amazon Location maps.">
        <defs>
          <marker id="ah" viewBox="0 0 10 10" refX="10" refY="5" markerWidth="8" markerHeight="8" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="#4a5a6a" /></marker>
        </defs>
        <Box x={20} y={40} title="HimSetu app" sub="4G, 2G text-only, queue" />
        <Box x={20} y={130} title="SMS gateway" sub="Exotel, MSG91 or Twilio" />
        <Box x={20} y={220} title="Missed call" sub="Logs an SOS, free to user" />
        <Box x={300} y={130} w={170} title="API Gateway" sub="HTTP API" aws />
        <Box x={540} y={110} w={180} h={96} title="AWS Lambda" sub="Node.js 22, one handler" aws />
        <text x={552} y={175} fontSize="12.5" fill="#4a5a6a">Parse, dedupe by request ID,</text>
        <text x={552} y={192} fontSize="12.5" fill="#4a5a6a">merge, reply by SMS</text>
        <Box x={790} y={20} title="DynamoDB" sub="Cases, stock, roads, TTL" aws />
        <Box x={790} y={110} title="Amazon Bedrock" sub="Nova 2 Lite reads free text" aws />
        <Box x={790} y={200} title="Amazon SNS" sub="SOS copy to duty officers" aws />
        <Box x={790} y={300} title="Amazon Location" sub="Map tiles, India view" aws />
        <Box x={300} y={300} w={170} title="Dashboard" sub="React on AWS Amplify" aws />
        <A d="M210 68 L300 150" />
        <A d="M210 158 L300 158" />
        <A d="M210 248 L300 166" />
        <A d="M470 158 L540 158" />
        <A d="M720 140 L790 48" />
        <A d="M720 150 L790 138" />
        <A d="M720 176 L790 228" />
        <A d="M385 300 L385 186" />
        <A d="M470 328 L790 328" />
        <text x={540} y={232} fontSize="12.5" fill="#4a5a6a">All in ap-south-1 (Mumbai).</text>
        <text x={540} y={249} fontSize="12.5" fill="#4a5a6a">Data stays in India.</text>
      </svg>

      <h2>Network tiers</h2>
      <p>The app checks the network before each send and uses the best tier that works. No feature needs mobile data.</p>
      <table className="grid">
        <thead><tr><th>Phone has</th><th>What HimSetu does</th><th>Size</th></tr></thead>
        <tbody>
          <tr><td>4G or Wi-Fi</td><td>Full app, live map</td><td>Normal</td></tr>
          <tr><td>2G</td><td>Text-only mode, compact requests, retries</td><td>Under 2 KB</td></tr>
          <tr><td>Signal, no data</td><td>Sends the command as one SMS with a request ID and the time it was written</td><td>1 SMS</td></tr>
          <tr><td>Calls only</td><td>Missed call to the SOS line logs an SOS from the phone's home village</td><td>Free</td></tr>
          <tr><td>No signal</td><td>Saves the request on the phone. Sends it when signal returns, SOS first. Old searches expire. SOS never expires.</td><td>Queue</td></tr>
        </tbody>
      </table>

      <h2>SMS commands</h2>
      <table className="grid">
        <thead><tr><th>Send</th><th>To</th></tr></thead>
        <tbody>
          <tr><td><code>SOS B HMS</code></td><td>Ask for help. B breathing, P pregnancy, I injury, C cold, F fire. HMS is the village code.</td></tr>
          <tr><td><code>LPG NUBRA</code>, <code>MED LEH</code>, <code>KEROSENE ZANSKAR</code></td><td>Find the nearest places with stock, with the time of the last update.</td></tr>
          <tr><td><code>ROAD ZOJILA</code>, <code>FLIGHT LEH</code></td><td>Road, pass and flight status.</td></tr>
          <tr><td><code>POWER DSK</code>, <code>WATER DSK</code></td><td>Report an outage. Reports from one village merge into one incident.</td></tr>
          <tr><td><code>SUB NUBRA</code>, <code>UNSUB</code></td><td>Get area alerts by SMS, or stop them.</td></tr>
          <tr><td><code>STOCK LPG 40 NEXT 28DEC</code></td><td>Shops post stock. Only registered shop numbers.</td></tr>
          <tr><td><code>WRONG</code></td><td>Tell officials the last stock answer was wrong.</td></tr>
          <tr><td>Any other text</td><td>Amazon Bedrock rewrites Hindi, Hinglish or English text into one of these commands. The keyword parser checks the result before anything happens.</td></tr>
        </tbody>
      </table>
      <p>Hindi words typed in English letters work too: <code>GAS</code>, <code>DAWAI</code>, <code>BIJLI</code>, <code>PANI</code>, <code>SADAK</code>, <code>MADAD</code>.</p>

      <h2>Safety rules</h2>
      <table className="grid">
        <tbody>
          <tr><td>Same request sent twice</td><td>Each request has an ID made on the phone. The server ignores repeats, so a retry never makes a second SOS.</td></tr>
          <tr><td>Same SOS by app and by SMS</td><td>Merged by request ID, or by phone number within 30 minutes.</td></tr>
          <tr><td>SMS delayed by hours</td><td>The SMS carries the time it was written. The dashboard shows both times and marks late messages.</td></tr>
          <tr><td>Soldiers and army details</td><td>No GPS, no unit, rank or post fields. Messages that mention units or movements are hidden and flagged for an official. Road status shows only open, closed or one-way.</td></tr>
          <tr><td>Army desk</td><td>Sees only cases forwarded for rescue or evacuation. Each view is written to an audit log.</td></tr>
          <tr><td>Health data</td><td>Only the emergency type code is stored. Closed cases are deleted after 7 days by DynamoDB TTL (DPDP Act 2023).</td></tr>
          <tr><td>Fake road status</td><td>Only verified numbers (control room, BRO, police) can change it.</td></tr>
        </tbody>
      </table>
    </main>
  );
}
