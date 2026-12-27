// سيرفر الإنتاج: بيقدم فولدر dist ومسارات /api/ai و /api/auth و /api/data
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { join, normalize, extname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { handleAI, loadEnv } from './server/ai.js';
import { handleAuth } from './server/auth.js';
import { handleData } from './server/data.js';
import { handleShare } from './server/share.js';
import { handleDoctor } from './server/doctor.js';
import { handleAdmin } from './server/admin.js';
import { handleAudit } from './server/audit.js';
import { handlePush, handleTick } from './server/push.js';
import { handleMessages } from './server/messages.js';
import { handleTmpAdmins } from './server/tmpadmins.js';

loadEnv();
const root = fileURLToPath(new URL('./dist', import.meta.url));
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json; charset=utf-8' };
const port = process.env.PORT || 3000;

createServer(async (req, res) => {
  const path = req.url.split('?')[0];
  if (path === '/api/ai') return handleAI(req, res);
  if (path === '/api/auth') return handleAuth(req, res);
  if (path === '/api/data') return handleData(req, res);
  if (path === '/api/share') return handleShare(req, res);
  if (path === '/api/doctor') return handleDoctor(req, res);
  if (path === '/api/admin') return handleAdmin(req, res);
  if (path === '/api/audit') return handleAudit(req, res);
  if (path === '/api/push') return handlePush(req, res);
  if (path === '/api/tick') return handleTick(req, res);
  if (path === '/api/messages') return handleMessages(req, res);
  if (path === '/api/tmpadmins') return handleTmpAdmins(req, res);
  let file = join(root, normalize(path));
  if (!file.startsWith(root + sep) || !extname(file)) file = join(root, 'index.html');
  try {
    const data = await readFile(file);
    const ext = extname(file);
    res.writeHead(200, {
      'content-type': types[ext] || 'application/octet-stream',
      'cache-control': ext === '.html' || ext === '.webmanifest' || ext === '.js' ? 'no-cache' : 'public, max-age=31536000, immutable',
      'x-content-type-options': 'nosniff'
    });
    res.end(data);
  } catch {
    res.writeHead(404);
    res.end('Not found');
  }
}).listen(port, () => console.log(`CareMate on http://localhost:${port}`));
