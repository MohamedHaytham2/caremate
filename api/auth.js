// Vercel: /api/auth — ملف صغير بيلفّ handleAuth اللي في server/auth.js
import { Readable } from 'node:stream';
import { handleAuth } from '../server/auth.js';

export const config = { maxDuration: 15 };

// Vercel ممكن يكون قرأ الـ JSON body قبل كده، فبنرجّعه stream لـ handleAuth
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
  stream.headers = { ...req.headers, 'content-type': 'application/json' };
  stream.socket = req.socket;
  return handleAuth(stream, res);
}
