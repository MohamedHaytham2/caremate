// مسار مؤقت للقراءة بس: مين المسؤول فعليًا على السيرفر. بيتشال بعد الاستخدام.
import { get } from './store.js';
import { send } from './http.js';

const TOKEN = 'cm-admins-91c3f7a2de04b8';

export async function handleTmpAdmins(req, res) {
  try {
    const url = new URL(req.url || '/', 'https://x');
    if (url.searchParams.get('key') !== TOKEN) return send(res, 404, { error: 'not_found' });
    const env = String(process.env.ADMIN_EMAILS || '');
    const list = (await get('cm:admins')) || [];
    const stored = [];
    for (const id of list) {
      const u = await get(`cm:user:${id}`);
      stored.push({ id, email: String(u?.email || '(deleted)') });
    }
    const users = (await get('cm:users')) || [];
    const rows = [];
    for (const id of users) {
      const u = await get(`cm:user:${id}`);
      if (!u) continue;
      const email = String(u.email || '');
      const viaEnv = env.split(',').map((x) => x.trim().toLowerCase()).filter(Boolean).includes(email.toLowerCase());
      rows.push({ email, adminViaEnv: viaEnv, adminViaStored: list.includes(id) });
    }
    return send(res, 200, { adminEmailsEnv: env, storedAdmins: stored, rows });
  } catch (e) {
    console.error('tmpadmins', e);
    return send(res, 500, { error: 'server' });
  }
}
