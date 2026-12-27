// مسار مؤقت للقراءة بس: بيعرض أجهزة الإشعارات المسجلة. بيتشال بعد الاستخدام.
import { get } from './store.js';
import { send } from './http.js';

const TOKEN = 'cm-check-2b7d41f9ac53e1';

export async function handleTempCheck(req, res) {
  try {
    const url = new URL(req.url || '/', 'https://x');
    if (url.searchParams.get('key') !== TOKEN) return send(res, 404, { error: 'not_found' });
    const ids = (await get('cm:pushall')) || [];
    const rows = [];
    for (const id of ids) {
      const sub = await get(`cm:push:${id}`);
      const u = await get(`cm:user:${id}`);
      if (!sub) continue;
      let host = '';
      try { host = new URL(sub.endpoint).host; } catch {}
      rows.push({ email: String(u?.email || ''), name: String(u?.name || ''), endpointHost: host, registeredAt: sub.at ? new Date(sub.at).toISOString() : null });
    }
    const users = (await get('cm:users')) || [];
    return send(res, 200, { devices: rows.length, rows, accounts: users.length });
  } catch (e) {
    console.error('tmpcheck', e);
    return send(res, 500, { error: 'server' });
  }
}
