// AWS Lambda entry (API Gateway HTTP API, payload v2).
import { dynamoStore } from './store.mjs';
import { makeRouter } from './router.mjs';
import { aiParse } from './ai.mjs';

let routePromise;

async function notify({ subject, message }) {
  const topic = process.env.ALERT_TOPIC_ARN;
  if (!topic) return;
  try {
    const { SNSClient, PublishCommand } = await import('@aws-sdk/client-sns');
    await new SNSClient({}).send(new PublishCommand({ TopicArn: topic, Subject: subject.slice(0, 99), Message: message }));
  } catch (e) {
    console.warn('sns', e.name, e.message);
  }
}

async function getRoute() {
  if (!routePromise) {
    routePromise = (async () => {
      const store = await dynamoStore(process.env.TABLE_NAME);
      return makeRouter({ store, ai: aiParse, notify });
    })();
  }
  return routePromise;
}

export const handler = async (event) => {
  const route = await getRoute();
  const raw = event.body ? (event.isBase64Encoded ? Buffer.from(event.body, 'base64').toString('utf8') : event.body) : '';
  const headers = Object.fromEntries(Object.entries(event.headers || {}).map(([k, v]) => [k.toLowerCase(), v]));
  try {
    const r = await route({
      method: event.requestContext?.http?.method || 'GET',
      path: event.rawPath || '/',
      query: event.queryStringParameters || {},
      rawBody: raw,
      headers,
    });
    return { statusCode: r.status, headers: r.headers, body: r.body };
  } catch (e) {
    console.error(e);
    return { statusCode: 500, headers: { 'content-type': 'application/json' }, body: JSON.stringify({ error: 'Server error. Try again.' }) };
  }
};
