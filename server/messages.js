// رسائل بين الحسابات جوه التطبيق: أي حساب مسجّل يقدر يبعت لأي حساب تاني،
// وكل خيط بيتقرا بس من طرفيه. المسؤول بيشوف كل الخيوط ويقدر يمسح رسالة أو يوقف حساب.
// مفيش إيميل في المسار ده خالص.
import { get, set } from './store.js';
import { send, readJson, limited } from './http.js';
import { currentUser } from './auth.js';
import { isAdmin } from './admin.js';
import { noteMessage } from './stats.js';
import { logEvent } from './audit.js';
import { notifyUser } from './push.js';

const MAX_TEXT = 2000;
const MAX_MSGS = 300;
const MAX_DIR = 6;
const MAX_AUDIO_BYTES = 600 * 1024;
const MAX_AUDIO_SEC = 120;
const AUDIO_MIMES = ['audio/webm', 'audio/ogg', 'audio/mp4', 'audio/aac', 'audio/mpeg'];
const audioKey = (id) => `cm:aud:${id}`;
const seenKey = (id) => `cm:admseen:${id}`;

// صوت الرسالة: بيتخزن في مفتاح لوحده، والرسالة بتحتفظ بالمعرّف والمدة بس
async function saveAudio(userId, audio, where) {
  if (!audio || typeof audio !== 'object') return null;
  const mime = String(audio.mime || '').split(';')[0].trim().toLowerCase();
  const b64 = String(audio.data || '');
  const dur = Math.min(Math.max(Number(audio.dur) || 0, 0), MAX_AUDIO_SEC);
  if (!AUDIO_MIMES.includes(mime) || !b64) return { error: 'invalid_input' };
  const bytes = Math.floor((b64.length * 3) / 4);
  if (bytes > MAX_AUDIO_BYTES) return { error: 'too_large' };
  if (dur > MAX_AUDIO_SEC) return { error: 'too_long' };
  const id = newId('a');
  await set(audioKey(id), { ...where, from: userId, mime, dur, b64 });
  return { id, mime, dur, size: bytes };
}

async function canPlay(user, admin, rec) {
  if (admin) return true;
  if (rec.pair) return String(rec.pair).split('|').includes(user.id);
  if (rec.group) {
    const g = await readGroup(rec.group);
    return !!(g && g.members.includes(user.id));
  }
  return false;
}
const str = (v, max = MAX_TEXT) => (typeof v === 'string' ? v.slice(0, max).trim() : '');
const iso = () => new Date().toISOString();
const pairOf = (a, b) => [String(a), String(b)].sort().join('|');
const threadKey = (pair) => `cm:dm:${pair}`;
const INDEX = 'cm:dm:index';
const GINDEX = 'cm:grp:index';
const grpKey = (id) => `cm:grp:${id}`;
const newId = (p) => `${p}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;

async function readGroup(id) {
  const g = await get(grpKey(id));
  if (!g || !Array.isArray(g.members)) return null;
  if (Array.isArray(g.messages)) g.messages = [...g.messages].sort((a, b) => String(a.at || '').localeCompare(String(b.at || '')));
  return g;
}
async function saveGroup(g) {
  await set(grpKey(g.id), { ...g, updatedAt: Date.now() });
  const idx = (await get(GINDEX)) || [];
  if (!idx.includes(g.id)) await set(GINDEX, [...idx, g.id].slice(-1000));
}
const groupUnread = (g, me) => (g.messages || []).filter((m) => m.from !== me && !(m.readBy || []).includes(me)).length;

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
  if (!t || !Array.isArray(t.messages)) return { messages: [] };
  // الترتيب مضمون بالأقدم الأول مهما كان ترتيب التخزين
  t.messages = [...t.messages].sort((a, b) => String(a.at || '').localeCompare(String(b.at || '')));
  return t;
}
async function writeThread(pair, thread) {
  await set(threadKey(pair), { messages: thread.messages.slice(-MAX_MSGS), updatedAt: Date.now() });
  const idx = (await get(INDEX)) || [];
  if (!idx.includes(pair)) await set(INDEX, [...idx, pair].slice(-2000));
}
const unreadFor = (thread, me) => (thread.messages || []).filter((m) => m.from !== me && !(m.readBy || []).includes(me)).length;


// رسالة خاصة بين حسابين، في نفس المسار اللي التطبيق بيستخدمه: نفس الخيط ونفس الإشعار.
// report اختياري، بيتحط فيه نتيجة خدمة الإشعارات (اتنين 201) عشان نقدر نقول إيه اللي حصل بالظبط.
export async function sendDirectMessage(fromId, toId, text, report, savedAudio) {
  const me = await get(`cm:user:${fromId}`);
  const other = await get(`cm:user:${toId}`);
  if (!other) { const e = new Error('not_found'); e.code = 'not_found'; throw e; }
  const pair = pairOf(fromId, toId);
  const t = await readThread(pair);
  const msg = { id: `m_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`, from: fromId, text, at: iso(), readBy: [fromId], deliveredBy: [fromId], ...(savedAudio ? { audio: savedAudio } : {}) };
  t.messages = [...t.messages, msg];
  await writeThread(pair, t);
  await noteMessage(fromId, msg.at);
  await logEvent(fromId, 'message.sent', { to: String(other.email || '').slice(0, 80), id: msg.id });
  await logEvent(toId, 'message.received', { from: String(me?.email || '').slice(0, 80), id: msg.id });
  // الإشعار بيتبعت بعد ما الرسالة تتحفظ، من غير ما نستنى خدمة الإشعارات: الرسالة تظهر للمرسل فورًا
  notifyUser(toId, { title: String(me?.name || 'CareMate'), body: text ? text.slice(0, 120) : '🎤 رسالة صوتية', tag: `dm-${pair}`, url: `/?dm=${fromId}`, dir: 'rtl' }, report).catch(() => {});
  return msg;
}

export async function handleMessages(req, res) {
  try {
    const user = await currentUser(req);
    if (!user) return send(res, 401, { error: 'auth' });
    const admin = await isAdmin(user);
    const url = new URL(req.url || '/', 'https://x');
    const q = url.searchParams;

    if (req.method === 'GET') {
      // مجموعاتي أنا
      if (q.get('groups')) {
        const idx = (await get(GINDEX)) || [];
        const rows = [];
        for (const gid of idx) {
          const g = await readGroup(gid);
          if (!g || !g.members.includes(user.id)) continue;
          const last = g.messages[g.messages.length - 1];
          const lastFrom = last ? await get(`cm:user:${last.from}`) : null;
          rows.push({ id: g.id, name: g.name, owner: g.owner === user.id, members: g.members.length, last: last ? { text: last.text.slice(0, 120), at: last.at, from: last.from, fromName: String(lastFrom?.name || lastFrom?.email || ''), mine: last.from === user.id } : null, unread: groupUnread(g, user.id) });
        }
        rows.sort((a, b) => String(b.last?.at || '').localeCompare(String(a.last?.at || '')));
        return send(res, 200, { groups: rows });
      }

      // مجموعة واحدة: للأعضاء أو المسؤول بس
      if (q.get('group')) {
        const g = await readGroup(str(q.get('group'), 60));
        if (!g) return send(res, 404, { error: 'not_found' });
        const isMember = g.members.includes(user.id);
        if (!isMember && !admin) return send(res, 403, { error: 'forbidden' });
        const members = [];
        for (const id of g.members) { const u = await get(`cm:user:${id}`); if (u) members.push(brief(u)); }
        if (q.get('peek')) return send(res, 200, { group: { id: g.id, name: g.name, owner: g.owner, members }, messages: g.messages, unread: groupUnread(g, user.id), me: user.id, admin });
        if (admin && !isMember) {
          const lastG = g.messages[g.messages.length - 1];
          if (lastG) await set(seenKey(g.id), lastG.at);
          return send(res, 200, { group: { id: g.id, name: g.name, owner: g.owner, members }, messages: g.messages, me: user.id, admin, readOnly: true });
        }
        let changed = false;
        g.messages = g.messages.map((m) => {
          if (m.from !== user.id && !(m.readBy || []).includes(user.id)) { changed = true; return { ...m, readBy: [...(m.readBy || []), user.id] }; }
          return m;
        });
        if (changed) await set(grpKey(g.id), { ...g, updatedAt: Date.now() });
        return send(res, 200, { group: { id: g.id, name: g.name, owner: g.owner, members }, messages: g.messages, me: user.id, admin });
      }

      // صوت رسالة: نفس قواعد الوصول بتاعة الرسالة نفسها
      if (q.get('audio')) {
        const rec = await get(audioKey(str(q.get('audio'), 60)));
        if (!rec) return send(res, 404, { error: 'not_found' });
        if (!(await canPlay(user, admin, rec))) return send(res, 403, { error: 'forbidden' });
        res.writeHead(200, { 'content-type': rec.mime, 'cache-control': 'private, max-age=3600', 'content-length': Buffer.from(rec.b64, 'base64').length });
        return res.end(Buffer.from(rec.b64, 'base64'));
      }

      // دليل الحسابات: الاسم والإيميل بس، ومحدش يشوف نفسه
      if (q.get('dir')) {
        // البحث بيرجّع نتايج الكلمة اللي اتكتبت بس، ومفيش قائمة كاملة لأي حد
        const term = str(q.get('q'), 60).toLowerCase();
        if (term.length < 2) return send(res, 200, { accounts: [] });
        const all = (await accounts()).filter((u) => u.id !== user.id);
        const hits = all
          .filter((u) => String(u.name || '').toLowerCase().includes(term) || String(u.email || '').toLowerCase().includes(term))
          .slice(0, MAX_DIR)
          .map((u) => ({ id: u.id, name: String(u.name || ''), email: String(u.email || '') }));
        return send(res, 200, { accounts: hits });
      }

      // آخر ناس اتكلمت معاهم: من خيوطي أنا وأعضاء جروباتي، مش كل الحسابات
      if (q.get('recent')) {
        const seen = new Map();
        const idx = (await get(INDEX)) || [];
        for (const pair of idx) {
          const parts = pair.split('|');
          if (!parts.includes(user.id)) continue;
          const other = parts.find((x) => x !== user.id);
          const t = await readThread(pair);
          const last = t.messages[t.messages.length - 1];
          if (last) seen.set(other, Math.max(seen.get(other) || 0, Date.parse(last.at) || 0));
        }
        const gidx = (await get(GINDEX)) || [];
        for (const gid of gidx) {
          const g = await readGroup(gid);
          if (!g || !g.members.includes(user.id)) continue;
          const last = g.messages[g.messages.length - 1];
          const at = last ? Date.parse(last.at) || 0 : 0;
          for (const id of g.members) {
            if (id === user.id) continue;
            seen.set(id, Math.max(seen.get(id) || 0, at));
          }
        }
        const rows = [];
        for (const [id, at] of seen) {
          const u = await get(`cm:user:${id}`);
          if (!u || u.suspended) continue;
          rows.push({ id, name: String(u.name || ''), email: String(u.email || ''), at });
        }
        rows.sort((a, b) => b.at - a.at);
        return send(res, 200, { accounts: rows.slice(0, 12).map(({ at, ...r }) => r) });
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
          // القائمة مفتوحة عند الطرف التاني = الرسايل وصلت جهازه، فبنعلّمها "وصلت"
          let touched = false;
          t.messages = t.messages.map((m) => {
            if (m.from === user.id || (m.deliveredBy || []).includes(user.id)) return m;
            touched = true;
            return { ...m, deliveredBy: [...(m.deliveredBy || []), user.id] };
          });
          if (touched) await set(threadKey(pair), { messages: t.messages, updatedAt: Date.now() });
          const mineLast = last.from === user.id;
          rows.push({
            pair, with: u ? brief(u) : { id: other, name: '', email: '' },
            last: {
              text: last.text.slice(0, 120), at: last.at, from: last.from, mine: mineLast,
              read: mineLast ? (last.readBy || []).some((x) => x !== user.id) : false,
              delivered: mineLast ? (last.deliveredBy || []).some((x) => x !== user.id) : false,
            },
            unread: unreadFor(t, user.id), count: t.messages.length,
          });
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
          // خيط من غير رسايل (أو كل رسايله اتمسحت) بيفضل ظاهر في المتصفح،
          // مش بيتشال، عشان المسؤول يشوف إن المحادثة موجودة أصلاً
          const seen = await get(seenKey(pair));
          const fromU = last ? (last.from === a ? ua : ub) : null;
          rows.push({
            pair,
            a: ua ? brief(ua) : { id: a },
            b: ub ? brief(ub) : { id: b },
            last: last ? { text: last.text.slice(0, 120), at: last.at, from: last.from, fromName: String(fromU?.name || fromU?.email || '') } : null,
            count: t.messages.length,
            unseen: !!(last && (!seen || String(last.at) > String(seen))),
            unreadA: unreadFor(t, a),
            unreadB: unreadFor(t, b),
          });
        }
        rows.sort((x, y) => String(y.last?.at || '').localeCompare(String(x.last?.at || '')));
        // كل المجموعات كمان، بنفس الشكل
        const gidx = (await get(GINDEX)) || [];
        const groups = [];
        for (const gid of gidx) {
          const g = await readGroup(gid);
          if (!g) continue;
          const members = [];
          for (const id of g.members) { const u = await get(`cm:user:${id}`); if (u) members.push(brief(u)); }
          const last = g.messages[g.messages.length - 1];
          const seenG = await get(seenKey(g.id));
          const lastU = last ? members.find((m) => m.id === last.from) : null;
          groups.push({ id: g.id, name: g.name, owner: g.owner, members, last: last ? { text: last.text.slice(0, 120), at: last.at, from: last.from, fromName: String(lastU?.name || lastU?.email || '') } : null, count: g.messages.length, unseen: !!(last && (!seenG || String(last.at) > String(seenG))) });
        }
        groups.sort((x, y) => String(y.last?.at || '').localeCompare(String(x.last?.at || '')));
        return send(res, 200, { admin: true, conversations: rows, groups, accounts: (await accounts()).map(brief) });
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
      // المسؤول فتح المحادثة: قراءة بس. بنسجل إنه شافها في مفتاح خاص بيه،
      // ومن غير أي تغيير على حالة قراءة الطرفين
      if (admin && !isParty) {
        const last = thread.messages[thread.messages.length - 1];
        if (last) await set(seenKey(pair), last.at);
        const people = {};
        for (const p of parts) { const u = await get(`cm:user:${p}`); if (u) people[p] = brief(u); }
        return send(res, 200, { pair, messages: thread.messages, people, me: user.id, admin, readOnly: true });
      }
      // تعليم الوصول والمقروء لنفسي: وصلت (✓✓ رمادي) وقرأتها (✓✓ أزرق)
      let changed = false;
      thread.messages = thread.messages.map((m) => {
        if (m.from === user.id) return m;
        const got = (m.deliveredBy || []).includes(user.id);
        const read = (m.readBy || []).includes(user.id);
        if (got && read) return m;
        changed = true;
        return { ...m, deliveredBy: got ? m.deliveredBy : [...(m.deliveredBy || []), user.id], readBy: [...(m.readBy || []), user.id] };
      });
      if (changed) await set(threadKey(pair), { messages: thread.messages, updatedAt: Date.now() });
      const people = {};
      for (const p of parts) { const u = await get(`cm:user:${p}`); if (u) people[p] = brief(u); }
      return send(res, 200, { pair, messages: thread.messages, people, me: user.id, admin });
    }

    if (req.method !== 'POST') return send(res, 405, { error: 'bad_request' });
    if (!String(req.headers['content-type'] || '').startsWith('application/json')) return send(res, 415, { error: 'bad_request' });
    const body = await readJson(req, 1200 * 1024);
    const action = str(body.action, 40) || 'send';

    // إجراءات المجموعات
    if (action === 'group-create') {
      const name = str(body.name, 60);
      const list = Array.isArray(body.members) ? body.members.map((x) => str(x, 60)).filter(Boolean).filter((x) => x !== user.id) : [];
      const uniq = [...new Set(list)];
      if (!name || uniq.length < 2) return send(res, 400, { error: 'invalid_input' });
      const me = await get(`cm:user:${user.id}`);
      if (me && me.suspended) return send(res, 403, { error: 'suspended' });
      const members = [user.id];
      for (const id of uniq) {
        const u = await get(`cm:user:${id}`);
        if (!u || u.suspended) continue;
        members.push(id);
      }
      if (members.length < 3) return send(res, 400, { error: 'invalid_input' });
      const g = { id: newId('g'), name, owner: user.id, members, createdAt: iso(), messages: [] };
      await saveGroup(g);
      for (const id of members) await logEvent(id, 'group.create', { group: g.id, name });
      return send(res, 201, { group: { id: g.id, name: g.name, owner: g.owner, members } });
    }

    if (action === 'group-send') {
      const g = await readGroup(str(body.group, 60));
      if (!g) return send(res, 404, { error: 'not_found' });
      if (!g.members.includes(user.id)) return send(res, 403, { error: 'forbidden' });
      const me = await get(`cm:user:${user.id}`);
      if (me && me.suspended) return send(res, 403, { error: 'suspended' });
      const text = str(body.text);
      if (!text && !body.audio) return send(res, 400, { error: 'invalid_input' });
      if (limited(`grp:${user.id}`, 30, 60_000)) return send(res, 429, { error: 'too_many' });
      const savedG = body.audio ? await saveAudio(user.id, body.audio, { group: g.id }) : null;
      if (savedG && savedG.error) return send(res, 400, { error: savedG.error });
      const msg = { id: newId('m'), from: user.id, text, at: iso(), readBy: [user.id], ...(savedG ? { audio: savedG } : {}) };
      g.messages = [...g.messages, msg];
      await saveGroup(g);
      await noteMessage(user.id, msg.at);
      await logEvent(user.id, 'message.sent', { group: g.name.slice(0, 40), id: msg.id });
      for (const id of g.members) {
        if (id === user.id) continue;
        await logEvent(id, 'message.received', { group: g.name.slice(0, 40), id: msg.id });
        await notifyUser(id, { title: `${me?.name ? me.name + ' · ' : ''}${g.name}`.slice(0, 60), body: text ? text.slice(0, 110) : '🎤 رسالة صوتية', tag: `grp-${g.id}`, url: `/?grp=${g.id}`, dir: 'rtl' }).catch(() => {});
      }
      return send(res, 201, { message: msg });
    }

    if (action === 'group-leave') {
      const g = await readGroup(str(body.group, 60));
      if (!g) return send(res, 404, { error: 'not_found' });
      if (!g.members.includes(user.id)) return send(res, 403, { error: 'forbidden' });
      g.members = g.members.filter((x) => x !== user.id);
      if (g.members.length === 0) {
        await set(grpKey(g.id), { ...g, members: [], messages: [], deleted: true, updatedAt: Date.now() });
        const idx = (await get(GINDEX)) || [];
        await set(GINDEX, idx.filter((x) => x !== g.id));
      } else {
        if (g.owner === user.id) g.owner = g.members[0];
        await saveGroup(g);
      }
      await logEvent(user.id, 'group.leave', { group: g.name.slice(0, 40) });
      return send(res, 200, { left: true });
    }

    if (action === 'group-add' || action === 'group-remove') {
      const g = await readGroup(str(body.group, 60));
      if (!g) return send(res, 404, { error: 'not_found' });
      if (g.owner !== user.id) return send(res, 403, { error: 'forbidden' });
      const target = str(body.id, 60);
      const u = await get(`cm:user:${target}`);
      if (!target || !u) return send(res, 404, { error: 'not_found' });
      if (action === 'group-add') {
        if (u.suspended) return send(res, 403, { error: 'suspended' });
        if (!g.members.includes(target)) g.members = [...g.members, target];
      } else {
        if (target === g.owner) return send(res, 400, { error: 'invalid_input' });
        g.members = g.members.filter((x) => x !== target);
      }
      await saveGroup(g);
      await logEvent(target, action === 'group-add' ? 'group.added' : 'group.removed', { group: g.name.slice(0, 40), by: String(user.email || '') });
      await logEvent(user.id, action === 'group-add' ? 'group.add' : 'group.remove', { group: g.name.slice(0, 40), target: String(u.email || '') });
      return send(res, 200, { group: { id: g.id, name: g.name, owner: g.owner, members: g.members } });
    }

    // إجراءات المسؤول
    if (action === 'delete-message' || action === 'suspend' || action === 'unsuspend') {
      if (!admin) return send(res, 403, { error: 'forbidden' });
      if (action === 'delete-message' && str(body.group, 60)) {
        const g = await readGroup(str(body.group, 60));
        if (!g) return send(res, 404, { error: 'not_found' });
        const msgId = str(body.id, 80);
        const gone = g.messages.find((m) => m.id === msgId);
        if (!gone) return send(res, 404, { error: 'not_found' });
        g.messages = g.messages.filter((m) => m.id !== msgId);
        await saveGroup(g);
        for (const id of g.members) await logEvent(id, 'admin.message_delete', { group: g.name.slice(0, 40), id: msgId, by: user.email });
        await logEvent(user.id, 'admin.message_delete', { group: g.name.slice(0, 40), id: msgId });
        return send(res, 200, { deleted: msgId });
      }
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
    if (!to) return send(res, 400, { error: 'invalid_input' });
    if (!text && !body.audio) return send(res, 400, { error: 'invalid_input' });
    if (to === user.id) return send(res, 400, { error: 'invalid_input' });
    const other = await get(`cm:user:${to}`);
    if (!other) return send(res, 404, { error: 'not_found' });
    if (other.suspended) return send(res, 403, { error: 'suspended' });
    if (limited(`dm:${user.id}`, 30, 60_000)) return send(res, 429, { error: 'too_many' });

    const saved = body.audio ? await saveAudio(user.id, body.audio, { pair: pairOf(user.id, to) }) : null;
    if (saved && saved.error) return send(res, 400, { error: saved.error });
    const msg = await sendDirectMessage(user.id, to, text, null, saved);
    return send(res, 201, { message: msg, pair: pairOf(user.id, to) });
  } catch (e) {
    if (e.code === 'no_store') return send(res, 503, { error: 'store' });
    console.error('messages', e);
    return send(res, 500, { error: 'server' });
  }
}
