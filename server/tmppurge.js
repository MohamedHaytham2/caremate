// مسار مؤقت لمرة واحدة: بيعرض الحسابات وبيمسح حسابات الاختبار اللي اتحددت بالاسم.
// بيتشال بعد الاستخدام.
import { get, set, del } from './store.js';
import { send, readJson } from './http.js';
import { purgeAccount } from './purge.js';

const TOKEN = 'cm-purge-7f3a91d2c4e8b6';
const PROTECTED = ['mkmeeehhh@gmail.com', 'mohamed.haitham2077@gmail.com', 'bm45780956@gmail.com', 'hager.fadila@gmail.com', 'nwrhanbdr06@gmail.com'];
const TESTABLE = ['ahmed.demo@caremate.app', 'audit.demo@caremate.test', 'audit.doctor@caremate.test', 'msg.one@caremate.app', 'msg.two@caremate.app', 'msg.three@caremate.app'];

async function cleanMessages(id) {
  const idx = (await get('cm:dm:index')) || [];
  const keep = [];
  for (const pair of idx) {
    if (!pair.split('|').includes(id)) { keep.push(pair); continue; }
    const t = (await get(`cm:dm:${pair}`)) || { messages: [] };
    for (const m of t.messages || []) if (m.audio && m.audio.id) await del(`cm:aud:${m.audio.id}`);
    await del(`cm:dm:${pair}`);
  }
  await set('cm:dm:index', keep);
  const gidx = (await get('cm:grp:index')) || [];
  const gkeep = [];
  for (const gid of gidx) {
    const g = await get(`cm:grp:${gid}`);
    if (!g || !g.members.includes(id)) { gkeep.push(gid); continue; }
    g.members = g.members.filter((x) => x !== id);
    if (g.owner === id) g.owner = g.members[0] || null;
    if (g.members.length === 0) {
      for (const m of g.messages || []) if (m.audio && m.audio.id) await del(`cm:aud:${m.audio.id}`);
      await del(`cm:grp:${gid}`);
    } else { await set(`cm:grp:${gid}`, g); gkeep.push(gid); }
  }
  await set('cm:grp:index', gkeep);
}

export async function handleTempPurge(req, res) {
  try {
    const url = new URL(req.url || '/', 'https://x');
    if (url.searchParams.get('key') !== TOKEN) return send(res, 404, { error: 'not_found' });
    const ids = (await get('cm:users')) || [];
    const rows = [];
    for (const id of ids) {
      const u = await get(`cm:user:${id}`);
      if (u) rows.push({ id, email: String(u.email || ''), name: String(u.name || ''), role: u.role || 'patient', createdAt: u.createdAt || '' });
    }
    if (req.method === 'GET') return send(res, 200, { total: rows.length, rows });
    const body = await readJson(req, 8 * 1024);
    const emails = (Array.isArray(body.emails) ? body.emails : []).map((e) => String(e).toLowerCase());
    const deleted = [];
    const skipped = [];
    for (const row of rows) {
      const email = row.email.toLowerCase();
      if (!emails.includes(email)) continue;
      if (PROTECTED.includes(email) || !TESTABLE.includes(email)) { skipped.push(email); continue; }
      await cleanMessages(row.id);
      await purgeAccount(row.id);
      deleted.push(email);
    }
    const after = [];
    for (const id of (await get('cm:users')) || []) {
      const u = await get(`cm:user:${id}`);
      if (u) after.push({ email: String(u.email || ''), name: String(u.name || ''), role: u.role || 'patient', createdAt: u.createdAt || '' });
    }
    return send(res, 200, { deleted, skipped, remaining: after.length, rows: after });
  } catch (e) {
    console.error('tmppurge', e);
    return send(res, 500, { error: 'server' });
  }
}
