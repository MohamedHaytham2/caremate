// رسائل بين الحسابات جوه التطبيق: أي حساب مسجّل يقدر يبعت لأي حساب تاني،
// وكل خيط بيتقرا بس من طرفيه. المسؤول بيشوف كل الخيوط ويقدر يمسح رسالة أو يوقف حساب.
// مفيش إيميل في المسار ده خالص.
import { get, set } from './store.js';
import { send, readJson, limited } from './http.js';
import { currentUser } from './auth.js';
import { isAdmin } from './admin.js';
import { logEvent } from './audit.js';
import { notifyUser } from './push.js';

const MAX_TEXT = 2000;
const MAX_MSGS = 300;
const MAX_DIR = 20;
const str = (v, max = MAX_TEXT) => (typeof v === 'string' ? v.slice(0, max).trim() : '');
const iso = () => new Date().toISOString();
const pairOf = (a, b) => [String(a), String(b)].sort().join('|');
const threadKey = (pair) => `cm:dm:${pair}`;
const INDEX = 'cm:dm:index';

async function accounts() {
  const ids = (await get('cm:users')) || [];
  const out = [];
  for (const id of ids) {
    const u = await get(`cm:user:${id}`);
    if (u) out.push(u);
  }
  return out;
}
const brief = (u) => ({ id: u.id, name: String(u.name || ''), email: String(u.email || ''), role: u.role || 'patient', suspended: !!u.suspended });

async function readThread(pair) {
  const t = await get(threadKey(pair));
  return t && Array.isArray(t.messages) ? t : { messages: [] };
}
async function writeThread(pair, thread) {
  await set(threadKey(pair), { messages: thread.messages.slice(-MAX_MSGS), updatedAt: Date.now() });
  const idx = (await get(INDEX)) || [];
  if (!idx.includes(pair)) await set(INDEX, [...idx, pair].slice(-2000));
}
const unreadFor = (thread, me) => (thread.messages || []).filter((m) => m.from !== me && !(m.readBy || []).includes(me)).length;

export async function handleMessages(req, res) {
  try {
    const user = await currentUser(req);
    if (!user) return send(res, 401, { error: 'auth' });
    const admin = await isAdmin(user);
    const url = new URL(req.url || '/', 'https://x');
    const q = url.searchParams;

    if (req.method === 'GET') {
      // دليل الحسابات: الاسم والإيميل بس، ومحدش يشوف نفسه
      if (q.get('dir')) {
        const term = str(q.get('q'), 60).toLowerCase();
        const all = (await accounts()).filter((u) => u.id !== user.id);
        const hits = (term ? all.filter((u) => String(u.name || '').toLowerCase().includes(term) || String(u.email || '').toLowerCase().includes(term)) : all)
          .sort((a, b) => String(a.name || '').localeCompare(String(b.name || '')))
          .slice(0, MAX_DIR)
          .map((u) => ({ id: u.id, name: String(u.name || ''), email: String(u.email || '') }));
        return send(res, 200, { accounts: hits });
      }

      // خيوطي أنا
      if (q.get('list')) {
        const idx = (await get(INDEX)) || [];
        const mine = idx.filter((p) => p.split('|').includes(user.id));
        const rows = [];
        for (const pair of mine) {
          const other = pair.split('|').find((x) => x !== user.id);
          const u = await get(`cm:user:${other}`);
          const t = await readThread(pair);
          const last = t.messages[t.messages.length - 1];
          if (!last) continue;
          rows.push({ pair, with: u ? brief(u) : { id: other, name: '', email: '' }, last: { text: last.text.slice(0, 120), at: last.at, from: last.from, mine: last.from === user.id }, unread: unreadFor(t, user.id), count: t.messages.length });
        }
        rows.sort((a, b) => String(b.last.at).localeCompare(String(a.last.at)));
        return send(res, 200, { conversations: rows, me: brief(user) });
      }

      // المسؤول: كل المحادثات بين أي حسابين
      if (q.get('all')) {
        if (!admin) return send(res, 403, { error: 'forbidden' });
        const idx = (await get(INDEX)) || [];
        const rows = [];
        for (const pair of idx) {
          const [a, b] = pair.split('|');
          const ua = await get(`cm:user:${a}`);
          const ub = await get(`cm:user:${b}`);
          const t = await readThread(pair);
          const last = t.messages[t.messages.length - 1];
          if (!last) continue;
          rows.push({ pair, a: ua ? brief(ua) : { id: a }, b: ub ? brief(ub) : { id: b }, last: { text: last.text.slice(0, 120), at: last.at, from: last.from }, count: t.messages.length, unreadA: unreadFor(t, a), unreadB: unreadFor(t, b) });
        }
        rows.sort((x, y) => String(y.last.at).localeCompare(String(x.last.at)));
        return send(res, 200, { admin: true, conversations: rows, accounts: (await accounts()).map(brief) });
      }

      // خيط واحد: بالحساب التاني، أو المسؤول بالـ pair
      let pair;
      if (q.get('pair')) {
        if (!admin) return send(res, 403, { error: 'forbidden' });
        pair = str(q.get('pair'), 120);
      } else {
        const other = str(q.get('with'), 60);
        if (!other) return send(res, 400, { error: 'invalid_input' });
        if (other !== user.id && !admin) {
          // مسموح لو هو طرف في الخيط، وممنوع لو مش طرف
          pair = pairOf(user.id, other);
        } else pair = pairOf(user.id, other);
        if (other !== user.id && !pair.split('|').includes(user.id)) return send(res, 403, { error: 'forbidden' });
      }
      if (!pair) return send(res, 400, { error: 'invalid_input' });
      const parts = pair.split('|');
      const isParty = parts.includes(user.id);
      if (!isParty && !admin) return send(res, 403, { error: 'forbidden' });
      const thread = await readThread(pair);
      if (q.get('peek')) return send(res, 200, { messages: thread.messages, unread: unreadFor(thread, user.id), admin });
      // تعليم المقروء لنفسي
      let changed = false;
      thread.messages = thread.messages.map((m) => {
        if (m.from !== user.id && !(m.readBy || []).includes(user.id)) { changed = true; return { ...m, readBy: [...(m.readBy || []), user.id] }; }
        return m;
      });
      if (changed) await set(threadKey(pair), { messages: thread.messages, updatedAt: Date.now() });
      const people = {};
      for (const p of parts) { const u = await get(`cm:user:${p}`); if (u) people[p] = brief(u); }
      return send(res, 200, { pair, messages: thread.messages, people, me: user.id, admin });
    }

    if (req.method !== 'POST') return send(res, 405, { error: 'bad_request' });
    if (!String(req.headers['content-type'] || '').startsWith('application/json')) return send(res, 415, { error: 'bad_request' });
    const body = await readJson(req, 8 * 1024);
    const action = str(body.action, 40) || 'send';

    // إجراءات المسؤول
    if (action === 'delete-message' || action === 'suspend' || action === 'unsuspend') {
      if (!admin) return send(res, 403, { error: 'forbidden' });
      if (action === 'delete-message') {
        const pair = str(body.pair, 120);
        const msgId = str(body.id, 80);
        if (!pair || !msgId) return send(res, 400, { error: 'invalid_input' });
        const t = await readThread(pair);
        const gone = t.messages.find((m) => m.id === msgId);
        if (!gone) return send(res, 404, { error: 'not_found' });
        t.messages = t.messages.filter((m) => m.id !== msgId);
        await set(threadKey(pair), { messages: t.messages, updatedAt: Date.now() });
        for (const p of pair.split('|')) await logEvent(p, 'admin.message_delete', { id: msgId, by: user.email });
        await logEvent(user.id, 'admin.message_delete', { id: msgId, pair });
        return send(res, 200, { deleted: msgId });
      }
      const target = str(body.id, 60);
      if (!target) return send(res, 400, { error: 'invalid_input' });
      const u = await get(`cm:user:${target}`);
      if (!u) return send(res, 404, { error: 'not_found' });
      if (target === user.id) return send(res, 400, { error: 'invalid_input' });
      const suspended = action === 'suspend';
      await set(`cm:user:${target}`, { ...u, suspended });
      await logEvent(target, suspended ? 'admin.suspend' : 'admin.unsuspend', { by: user.email });
      await logEvent(user.id, suspended ? 'admin.suspend' : 'admin.unsuspend', { target: String(u.email || '') });
      return send(res, 200, { id: target, suspended });
    }

    if (action !== 'send') return send(res, 400, { error: 'invalid_input' });

    // إرسال رسالة: من الحساب ده لأي حساب تاني
    const me = await get(`cm:user:${user.id}`);
    if (me && me.suspended) return send(res, 403, { error: 'suspended' });
    const to = str(body.to, 60);
    const text = str(body.text);
    if (!to || !text) return send(res, 400, { error: 'invalid_input' });
    if (to === user.id) return send(res, 400, { error: 'invalid_input' });
    const other = await get(`cm:user:${to}`);
    if (!other) return send(res, 404, { error: 'not_found' });
    if (other.suspended) return send(res, 403, { error: 'suspended' });
    if (limited(`dm:${user.id}`, 30, 60_000)) return send(res, 429, { error: 'too_many' });

    const pair = pairOf(user.id, to);
    const t = await readThread(pair);
    const msg = { id: `m_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`, from: user.id, text, at: iso(), readBy: [user.id] };
    t.messages = [...t.messages, msg];
    await writeThread(pair, t);
    await logEvent(user.id, 'message.sent', { to: String(other.email || '').slice(0, 80), id: msg.id });
    await logEvent(to, 'message.received', { from: String(me?.email || '').slice(0, 80), id: msg.id });
    await notifyUser(to, { title: String(me?.name || 'CareMate'), body: text.slice(0, 120), tag: `dm-${pair}`, url: '/?messages=1' }).catch(() => {});
    return send(res, 201, { message: msg, pair });
  } catch (e) {
    if (e.code === 'no_store') return send(res, 503, { error: 'store' });
    console.error('messages', e);
    return send(res, 500, { error: 'server' });
  }
}
