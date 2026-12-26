// Vercel: /api/audit — سجل التغييرات بتاع صاحب الحساب
import { Readable } from 'node:stream';
import { handleAudit } from '../server/audit.js';

export const config = { maxDuration: 15 };

export default async function handler(req, res) {
  const chunks = [];
  for await (const c of req) chunks.push(typeof c === 'string' ? Buffer.from(c) : c);
  const stream = Readable.from([Buffer.concat(chunks)]);
  stream.method = req.method;
  stream.url = req.url;
  stream.headers = { ...req.headers, 'content-type': 'application/json' };
  stream.socket = req.socket;
  return handleAudit(stream, res);
}
