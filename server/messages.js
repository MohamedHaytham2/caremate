// رسائل بين صاحب التطبيق وأي حساب، جوه التطبيق نفسه. كل حساب ليه خيط واحد مع الإدارة،
// ومحدش يشوف خيط حد تاني، والإدارة بس اللي تفتح قائمة الخيوط وتقرا الردود.
import { get, set } from './store.js';
import { send, readJson, limited } from './http.js';
import { currentUser } from './auth.js';
import { isAdmin } from './admin.js';
import { logEvent } from './audit.js';
import { notifyUser } from './push.js';

const MAX_TEXT = 2000;
const MAX_MSGS = 200;
const threadKey = (userId) => `cm:msg:${userId}`;
const str = (v, max = MAX_TEXT) => (typeof v === 'string' ? v.slice(0, max).trim() : '');
const iso = () => new Date().toISOString();

async function readThread(userId) {
  const t = await get(threadKey(userId));
  return t && Array.isArray(t.messages) ? t : { messages: [] };
}

async function writeThread(userId, thread) {
  await set(threadKey(userId), { messages: thread.messages.slice(-MAX_MSGS), updatedAt: Date.now() });
}

const unreadFor = (thread, side) => (thread.messages || []).filter((m) => (side === 'admin' ? m.from === 'user' && !m.readByAdmin : m.from === 'admin' && !m.readByUser)).length;

export async function handleMessages(req, res) {
  try {
    const user = await currentUser(req);
    if (!user) return send(res, 401, { error: 'auth' });
    const admin = await isAdmin(user);
    const url = new URL(req.url || '/', 'https://x');

    if (req.method === 'GET') {
      // الإدارة: قائمة كل الخيوط
      if (url.searchParams.get('list')) {
        if (!admin) return send(res, 403, { error: 'forbidden' });
        const ids = (await get('cm:users')) || [];
        const rows = [];
        for (const id of ids) {
          const u = await get(`cm:user:${id}`);
          if (!u) continue;
          const t = await readThread(id);
          const last = t.messages[t.messages.length - 1] || null;
          rows.push({ id, name: String(u.name || ''), email: String(u.email || ''), unread: unreadFor(t, 'admin'), lastAt: last ? last.at : null, lastText: last ? last.text.slice(0, 80) : '', lastFrom: last ? last.from : null, count: t.messages.length });
        }
        rows.sort((a, b) => String(b.lastAt || '').localeCompare(String(a.lastAt || '')));
        return send(res, 200, { admin: true, threads: rows });
      }

      const target = str(url.searchParams.get('user'), 60) || user.id;
      // حساب عادي: خيطه هو بس. الإدارة: أي خيط
      if (target !== user.id && !admin) return send(res, 403, { error: 'forbidden' });
      const thread = await readThread(target);
      const side = admin && target !== user.id ? 'admin' : 'user';
      // peek: قراءة بدون تعليم مقروء (للعدّاد بس)
      if (url.searchParams.get('peek')) {
        return send(res, 200, { messages: thread.messages, unread: unreadFor(thread, side), admin: side === 'admin' });
      }
      let changed = false;
      thread.messages = thread.messages.map((m) => {
        if (side === 'admin' && m.from === 'user' && !m.readByAdmin) { changed = true; return { ...m, readByAdmin: true }; }
        if (side === 'user' && m.from === 'admin' && !m.readByUser) { changed = true; return { ...m, readByUser: true }; }
        return m;
      });
      if (changed) await writeThread(target, thread);
      return send(res, 200, { messages: thread.messages, admin: side === 'admin' });
    }

    if (req.method !== 'POST') return send(res, 405, { error: 'bad_request' });
    if (!String(req.headers['content-type'] || '').startsWith('application/json')) return send(res, 415, { error: 'bad_request' });

    const body = await readJson(req, 8 * 1024);
    const text = str(body.text);
    if (text.length < 1) return send(res, 400, { error: 'invalid_input' });
    if (limited(`msg:${user.id}`, 20, 60_000)) return send(res, 429, { error: 'too_many' });

    // مين المرسل: الإدارة بتبعت لحساب معيّن، والحساب بيبعت لخيطه هو
    const asked = str(body.user, 60);
    // حساب عادي بيحاول يبعت لحساب تاني: مرفوض صريح
    if (!admin && asked && asked !== user.id) return send(res, 403, { error: 'forbidden' });
    const target = admin ? asked : user.id;
    if (!target) return send(res, 400, { error: 'invalid_input' });
    if (target !== user.id) {
      const exists = await get(`cm:user:${target}`);
      if (!exists) return send(res, 404, { error: 'not_found' });
    }

    const from = target === user.id ? 'user' : 'admin';
    const thread = await readThread(target);
    const msg = { id: `m_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`, from, text, at: iso(), readByAdmin: from === 'admin', readByUser: from === 'user' };
    thread.messages = [...thread.messages, msg];
    await writeThread(target, thread);

    // في سجل الحساب: الرسائل بتتسجل على الطرفين
    await logEvent(target, from === 'admin' ? 'message.from_admin' : 'message.from_user', { id: msg.id });
    if (admin && target !== user.id) await logEvent(user.id, 'message.sent', { to: String((await get(`cm:user:${target}`))?.email || '').slice(0, 80) });

    // إشعار على الجهاز (بدون أي إيميل)
    if (from === 'admin') {
      await notifyUser(target, { title: 'رسالة من CareMate', body: text.slice(0, 120), tag: 'admin-msg', url: '/?messages=1' }).catch(() => {});
    } else {
      // الرد بيروح لصاحب التطبيق كإشعار على جهازه هو
      const admins = (await get('cm:users')) || [];
      for (const id of admins) {
        const u = await get(`cm:user:${id}`);
        if (!u) continue;
        const email = String(u.email || '').toLowerCase();
        const list = String(process.env.ADMIN_EMAILS || '').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);
        if (list.includes(email)) await notifyUser(id, { title: 'رد جديد من حساب', body: `${u.name ? '' : ''}${text.slice(0, 100)}`, tag: 'admin-reply', url: '/?messages=1' }).catch(() => {});
      }
    }
    return send(res, 201, { message: msg });
  } catch (e) {
    if (e.code === 'no_store') return send(res, 503, { error: 'store' });
    console.error('messages', e);
    return send(res, 500, { error: 'server' });
  }
}
