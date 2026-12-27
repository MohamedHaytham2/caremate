// مؤقت: نفس مسار الجرد، ملف صغير بيلفّ handleInventory
import { Readable } from 'node:stream';
import { handleInventory } from '../server/inventory.js';
export default async function handler(req, res) {
  const stream = Readable.from([Buffer.from('')]);
  stream.method = req.method; stream.url = req.url; stream.headers = { ...req.headers }; stream.socket = req.socket;
  return handleInventory(stream, res);
}
