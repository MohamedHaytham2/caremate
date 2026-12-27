// أرقام الحسابات اللي بتظهر في لوحة الإدارة: آخر دخول، آخر نشاط، عدد الرسايل،
// ورسايل النهاردة. كلها بتتكتب وقت الحدث نفسه، ومفيش رقم بيتحسب بالتخمين.
import { get, set } from './store.js';

const sentKey = (id) => `cm:sent:${id}`;
const lastSentKey = (id) => `cm:lastsent:${id}`;
export const dayStr = (d = new Date()) => d.toISOString().slice(0, 10);
const dayCountKey = (day = dayStr()) => `cm:msgs:${day}`;
const BACKFILL = 'cm:stats:backfill';
const BACKFILL_EVERY = 6 * 60 * 60 * 1000;

// بيتنده مع كل رسالة بتتبعت
export async function noteMessage(fromId, at) {
  try {
    const n = Number(await get(sentKey(fromId))) || 0;
    await set(sentKey(fromId), n + 1);
    await set(lastSentKey(fromId), at);
    const dn = Number(await get(dayCountKey())) || 0;
    await set(dayCountKey(), dn + 1);
  } catch {}
}

export async function messageStats(ids) {
  const out = {};
  for (const id of ids) {
    const sent = await get(sentKey(id));
    out[id] = { sent: sent === null || sent === undefined ? null : Number(sent), lastSentAt: (await get(lastSentKey(id))) || null };
  }
  return out;
}

export async function messagesToday() {
  const n = await get(dayCountKey());
  return n === null || n === undefined ? null : Number(n);
}

// مرة كل ٦ ساعات: بنعد الرسايل القديمة اللي اتكتبت قبل ما الإحصاء يشتغل،
// عشان الحساب القديم يظهر برقمه الحقيقي مش صفر. العدد محدود عشان الوقت.
export async function backfillStats() {
  const last = Number(await get(BACKFILL)) || 0;
  if (Date.now() - last < BACKFILL_EVERY) return;
  try {
    const today = dayStr();
    const sent = {};
    const lastSent = {};
    let todayCount = 0;
    const bump = (from, at) => {
      if (!from) return;
      sent[from] = (sent[from] || 0) + 1;
      if (!lastSent[from] || String(at) > String(lastSent[from])) lastSent[from] = at;
      if (String(at || '').slice(0, 10) === today) todayCount += 1;
    };
    const pairs = ((await get('cm:dm:index')) || []).slice(-400);
    for (const pair of pairs) {
      const t = await get(`cm:dm:${pair}`);
      (t && Array.isArray(t.messages) ? t.messages : []).forEach((m) => bump(m.from, m.at));
    }
    const gids = ((await get('cm:grp:index')) || []).slice(-200);
    for (const gid of gids) {
      const g = await get(`cm:grp:${gid}`);
      (g && Array.isArray(g.messages) ? g.messages : []).forEach((m) => bump(m.from, m.at));
    }
    // الحسابات اللي مبعتناش خالص بتاخد صفر صريح، عشان يبان الفرق بين
    // "مفيش رسايل" و"الرقم مش متسجل"
    for (const id of ((await get('cm:users')) || [])) {
      if (sent[id] === undefined && (await get(sentKey(id))) === null) await set(sentKey(id), 0);
    }
    for (const [id, n] of Object.entries(sent)) {
      const known = await get(sentKey(id));
      if (known === null || known === undefined) await set(sentKey(id), n);
      if (!(await get(lastSentKey(id)))) await set(lastSentKey(id), lastSent[id]);
    }
    if ((await get(dayCountKey())) === null) await set(dayCountKey(), todayCount);
    await set(BACKFILL, Date.now());
  } catch {}
}
