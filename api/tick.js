// Vercel: /api/tick — بيبعت إشعارات الجرعات المستحقة (بيتنادى من GitHub Actions كل 5 دقايق)
import { Readable } from 'node:stream';
import { handleTick } from '../server/push.js';

export const config = { maxDuration: 60 };

export default async function handler(req, res) {
  const stream = Readable.from([Buffer.from('')]);
  stream.method = req.method;
  stream.url = req.url;
  stream.headers = { ...req.headers };
  stream.socket = req.socket;
  return handleTick(stream, res);
}
