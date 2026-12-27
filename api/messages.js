// Vercel: /api/messages — رسائل بين صاحب التطبيق وأي حساب
import { Readable } from 'node:stream';
import { handleMessages } from '../server/messages.js';

export const config = { maxDuration: 30 };

async function rawBody(req) {
  if (req.body !== undefined && req.body !== null) {
    return typeof req.body === 'string' ? req.body : JSON.stringify(req.body);
  }
  const chunks = [];
  for await (const c of req) chunks.push(typeof c === 'string' ? Buffer.from(c) : c);
  return Buffer.concat(chunks).toString('utf8');
}

export default async function handler(req, res) {
  const raw = await rawBody(req);
  const stream = Readable.from([Buffer.from(raw)]);
  stream.method = req.method;
  stream.url = req.url;
  stream.headers = { ...req.headers, 'content-type': 'application/json' };
  stream.socket = req.socket;
  return handleMessages(stream, res);
}
