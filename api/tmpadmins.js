import { Readable } from 'node:stream';
import { handleTmpAdmins } from '../server/tmpadmins.js';
export const config = { maxDuration: 30 };
export default async function handler(req, res) {
  const stream = Readable.from([Buffer.from('')]);
  stream.method = req.method; stream.url = req.url; stream.headers = { ...req.headers }; stream.socket = req.socket;
  return handleTmpAdmins(stream, res);
}
