// Free-text SMS to a HimSetu command, with Amazon Bedrock (Nova 2 Lite).
// The model only rewrites the message into the keyword format. The keyword
// parser then checks the result, so the model cannot invent a new action.
import { VILLAGES, AREAS, ROADS } from './seed.mjs';

const MODELS = (process.env.BEDROCK_MODELS || 'global.amazon.nova-2-lite-v1:0,apac.amazon.nova-lite-v1:0').split(',');

const SYSTEM = `You read SMS messages sent to HimSetu, a winter help line in Ladakh, India, run with Army support for local people and soldiers' families.
Messages can be in English, Hindi, Hinglish (Hindi in English letters), Ladakhi or Urdu.
Rewrite the message as ONE HimSetu command. Reply with JSON only:
{"command": "<command or NONE>", "military": true|false, "language": "<language name>", "summary": "<max 12 words in English>"}

Commands:
- SOS <code> <village code>   codes: B breathing, P pregnancy or childbirth, I injury or accident, C cold injury or frostbite, F fire, O other
- LPG <area or village code>   gas cylinder stock
- MED <area or village code>   medicine stock
- KEROSENE <area or village code>
- ROAD <road key>   road keys: ${ROADS.map((r) => r.key).join(', ')}
- FLIGHT LEH
- POWER <village code>   power cut
- WATER <village code>   no water or frozen pipe
- SUB <area>   subscribe to alerts

Village codes: ${VILLAGES.map((v) => `${v.code}=${v.name}`).join(', ')}
Areas: ${Object.keys(AREAS).join(', ')}

Rules:
- If someone is ill, hurt, in labour, freezing, or asks for rescue, it is SOS. Leave out the village if the message does not name one.
- "military" is true only if the message gives army unit names, troop or convoy movements, or post details.
- If nothing fits, command is NONE.`;

let client;
async function bedrock() {
  if (!client) {
    const { BedrockRuntimeClient } = await import('@aws-sdk/client-bedrock-runtime');
    client = new BedrockRuntimeClient({ region: process.env.BEDROCK_REGION || process.env.AWS_REGION || 'ap-south-1' });
  }
  return client;
}

export async function aiParse(text) {
  if (process.env.CHADAR_NO_AI === '1') return null;
  const { ConverseCommand } = await import('@aws-sdk/client-bedrock-runtime');
  const c = await bedrock();
  for (const modelId of MODELS) {
    try {
      const t0 = Date.now();
      const r = await c.send(new ConverseCommand({
        modelId,
        system: [{ text: SYSTEM }],
        messages: [{ role: 'user', content: [{ text: String(text).slice(0, 600) }] }],
        inferenceConfig: { maxTokens: 200, temperature: 0 },
      }));
      const out = r.output?.message?.content?.map((p) => p.text || '').join('') || '';
      const m = out.match(/\{[\s\S]*\}/);
      if (!m) continue;
      const j = JSON.parse(m[0]);
      return {
        command: String(j.command || 'NONE').toUpperCase().trim(),
        military: Boolean(j.military),
        language: j.language || '',
        summary: j.summary || '',
        model: modelId,
        ms: Date.now() - t0,
      };
    } catch (e) {
      console.warn('bedrock', modelId, e.name, e.message);
    }
  }
  return null;
}
