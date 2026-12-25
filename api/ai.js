// Vercel: نفس مسار /api/ai، ملف صغير بيلفّ handleAI اللي في server/ai.js
import { Readable } from 'node:stream';
import { handleAI } from '../server/ai.js';

// قراءة الروشتة والصوت ممكن تاخد وقت، فبنرفع مدة التنفيذ
export const config = { maxDuration: 60 };

// Vercel ممكن يكون قرأ الـ JSON body قبل كده، فبنرجّعه stream لـ handleAI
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
  stream.headers = req.headers;
  stream.socket = req.socket;
  return handleAI(stream, res);
}
