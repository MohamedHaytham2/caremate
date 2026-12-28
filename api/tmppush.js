// مسار مؤقت للتشخيص: بيبعت إشعار واحد للجهاز المسجل ويرجّع حالة خدمة الإشعارات.
// محمي بمفتاح سري، ومابيرجعش أي بيانات صحية. بيتشال بعد الاستخدام.
import { Readable } from 'node:stream';
import { get } from '../server/store.js';
import * as webpush from 'web-push';

const KEY = 'cm-push-7f3a91c2e5d84b06';
const SUBS = 'cm:pushall';
const subKey = (id) => 'cm:push:' + id;

async function run(send) {
  const ids = (await get(SUBS)) || [];
  const rows = [];
  const vapid = (await get('cm:vapid')) || null;
  for (const id of ids) {
    const sub = await get(subKey(id));
    const u = await get('cm:user:' + id);
    let host = '';
    try { host = new URL(sub.endpoint).host; } catch {}
    rows.push({
      userId: id,
      email: u ? String(u.email || '') : '',
      endpointHost: host,
      createdAt: sub.at ? new Date(sub.at).toISOString() : null,
      hasKeys: !!(sub.keys && sub.keys.p256dh && sub.keys.auth),
    });
    if (send && vapid && sub.keys) {
      webpush.setVapidDetails('mailto:caremate@example.com', vapid.publicKey, vapid.privateKey);
      const payload = JSON.stringify({ title: 'CareMate', body: 'الإشعارات شغالة ✔', tag: 'cm-test', url: '/', dir: 'rtl' });
      try {
        const r = await webpush.sendNotification({ endpoint: sub.endpoint, keys: sub.keys }, payload, { TTL: 3600, urgency: 'high' });
        rows[rows.length - 1].result = { status: (r && r.statusCode) || 201, ok: true };
      } catch (e) {
        rows[rows.length - 1].result = { status: e.statusCode || 0, ok: false, body: String(e.body || e.message || '').slice(0, 200) };
      }
    }
  }
  return { at: new Date().toISOString(), devices: ids.length, rows, vapid: vapid ? { hasPublic: !!vapid.publicKey, hasPrivate: !!vapid.privateKey } : null };
}

export default async function handler(req, res) {
  const url = new URL(req.url || '/', 'https://x');
  if (String(url.searchParams.get('key') || '') !== KEY) { res.statusCode = 403; res.end('{"error":"forbidden"}'); return; }
  const out = await run(url.searchParams.get('send') === '1');
  res.setHeader('content-type', 'application/json');
  res.end(JSON.stringify(out));
}
