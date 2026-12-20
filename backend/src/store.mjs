// A small key-value layer over DynamoDB (pk + sk).
// MemoryStore has the same methods, for tests and local runs.

export class MemoryStore {
  constructor() { this.m = new Map(); }
  k(pk, sk) { return `${pk}\u0000${sk}`; }
  async get(pk, sk) { const v = this.m.get(this.k(pk, sk)); return v ? structuredClone(v) : null; }
  async put(item) { this.m.set(this.k(item.pk, item.sk), structuredClone(item)); }
  async putIfAbsent(item) {
    const key = this.k(item.pk, item.sk);
    if (this.m.has(key)) return false;
    this.m.set(key, structuredClone(item));
    return true;
  }
  async query(pk) {
    return [...this.m.values()].filter((v) => v.pk === pk).sort((a, b) => (a.sk < b.sk ? -1 : 1)).map((v) => structuredClone(v));
  }
  async del(pk, sk) { this.m.delete(this.k(pk, sk)); }
  async incr(pk, sk, start = 1000) {
    const cur = (await this.get(pk, sk)) || { pk, sk, n: start };
    cur.n += 1;
    await this.put(cur);
    return cur.n;
  }
  async clear() { this.m.clear(); }
}

export async function dynamoStore(table) {
  const { DynamoDBClient } = await import('@aws-sdk/client-dynamodb');
  const { DynamoDBDocumentClient, GetCommand, PutCommand, QueryCommand, DeleteCommand, UpdateCommand, ScanCommand, BatchWriteCommand } =
    await import('@aws-sdk/lib-dynamodb');
  const db = DynamoDBDocumentClient.from(new DynamoDBClient({}), { marshallOptions: { removeUndefinedValues: true } });
  return {
    async get(pk, sk) { return (await db.send(new GetCommand({ TableName: table, Key: { pk, sk } }))).Item || null; },
    async put(item) { await db.send(new PutCommand({ TableName: table, Item: item })); },
    async putIfAbsent(item) {
      try {
        await db.send(new PutCommand({ TableName: table, Item: item, ConditionExpression: 'attribute_not_exists(pk)' }));
        return true;
      } catch (e) {
        if (e.name === 'ConditionalCheckFailedException') return false;
        throw e;
      }
    },
    async query(pk) {
      const out = [];
      let ExclusiveStartKey;
      do {
        const r = await db.send(new QueryCommand({ TableName: table, KeyConditionExpression: 'pk = :p', ExpressionAttributeValues: { ':p': pk }, ExclusiveStartKey }));
        out.push(...(r.Items || []));
        ExclusiveStartKey = r.LastEvaluatedKey;
      } while (ExclusiveStartKey);
      return out;
    },
    async del(pk, sk) { await db.send(new DeleteCommand({ TableName: table, Key: { pk, sk } })); },
    async incr(pk, sk, start = 1000) {
      const r = await db.send(new UpdateCommand({
        TableName: table, Key: { pk, sk },
        UpdateExpression: 'SET n = if_not_exists(n, :s) + :one',
        ExpressionAttributeValues: { ':s': start, ':one': 1 }, ReturnValues: 'UPDATED_NEW',
      }));
      return r.Attributes.n;
    },
    async clear() {
      let ExclusiveStartKey;
      do {
        const r = await db.send(new ScanCommand({ TableName: table, ProjectionExpression: 'pk, sk', ExclusiveStartKey }));
        const items = r.Items || [];
        for (let i = 0; i < items.length; i += 25) {
          const chunk = items.slice(i, i + 25).map((k) => ({ DeleteRequest: { Key: { pk: k.pk, sk: k.sk } } }));
          if (chunk.length) await db.send(new BatchWriteCommand({ RequestItems: { [table]: chunk } }));
        }
        ExclusiveStartKey = r.LastEvaluatedKey;
      } while (ExclusiveStartKey);
    },
  };
}
