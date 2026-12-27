// إشعارات حقيقية على الجهاز حتى لو التطبيق مقفول: Web Push بمفاتيح VAPID بتتعمل هنا وتتحفظ في المخزن.
// المحرك اللي بيبعت هو /api/tick، وبيتنادى من GitHub Actions كل 5 دقايق (مجاني، من غير حساب جديد).
import { get, set, del } from './store.js';
import { send } from './http.js';
import { currentUser } from './auth.js';
import { readData } from './vault.js';

// استيراد ثابت (named) عشان Vercel يضم المكتبة للـ function bundle
import * as webpush from 'web-push';

const VAPID = 'cm:vapid';
// توكن تنشيط الإشعارات. مش بيدي أي وصول لبيانات حد، وظيفته الوحيدة إنه يشغّل الفحص.
const TICK_TOKEN = 'Bn4HDfc2EbsAocPSdA2xjL4-';
const SUBS = 'cm:pushall';
const subKey = (userId) => `cm:push:${userId}`;
const DAY = 24 * 60 * 60 * 1000;

async function keys() {
  let k = await get(VAPID);
  if (!k) {
    k = webpush.generateVAPIDKeys();
    await set(VAPID, k);
  }
  return k;
}

async function tickKey() {
  if (process.env.PUSH_TICK_KEY) return process.env.PUSH_TICK_KEY;
  return TICK_TOKEN;
}

const ymd = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

// قراءات اليوم: مين عنده جرعة مستحقة أو متأخرة
function dueDoses(map, now) {
  let meds = [];
  try { meds = JSON.parse(map.meds || '[]'); } catch { return []; }
  if (!Array.isArray(meds)) return [];
  const day = ymd(now);
  const mins = now.getHours() * 60 + now.getMinutes();
  const out = [];
  for (const m of meds) {
    if (!m || !m.time || !m.id) continue;
    if (m.freq === 'As needed') continue;
    if (m.freq === 'Weekly' && new Date(Number(m.id)).getDay() !== now.getDay()) continue;
    if (m.done && m.done[day]) continue;
    const [h, min] = String(m.time).split(':').map(Number);
    const late = mins - (h * 60 + min);
    if (late < 0 || late > 12 * 60) continue;
    const overdue = late >= 30;
    // في الميعاد: أول 5 دقايق. متأخرة: كل نص ساعة
    const slot = overdue ? Math.floor(late / 30) : 0;
    if (!overdue && late > 5) continue;
    out.push({ id: String(m.id), name: m.name || '', dosage: m.dosage || '', late, overdue, slot, key: `${m.id}@${day}@${slot}` });
  }
  return out;
}

export async function handlePush(req, res) {
  try {
    const url = new URL(req.url || '/', 'https://x');
    const user = await currentUser(req);
    const { publicKey } = await keys();

    if (req.method === 'GET') {
      return send(res, 200, { publicKey, subscribed: !!(user && (await get(subKey(user.id)))) });
    }
    if (!user) return send(res, 401, { error: 'auth' });
    if (req.method === 'POST') {
      const chunks = [];
      for await (const c of req) chunks.push(c);
      const body = JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
      // فحص فوري للحساب ده بس: بيتنادى لما التطبيق يفتح، عشان الجرعة الفايتة توصل
      // حتى لو الفحص الدوري اتأخر
      if (body.action === 'tick') {
        const r = await sendDueFor(user.id, new Date());
        return send(res, 200, r);
      }
      const s = body.subscription;
      if (!s || !s.endpoint || !s.keys) return send(res, 400, { error: 'bad_request' });
      await set(subKey(user.id), { endpoint: s.endpoint, keys: s.keys, userId: user.id, at: Date.now(), sent: {} });
      await set(SUBS, [...new Set([...((await get(SUBS)) || []), user.id])]);
      return send(res, 201, { ok: true });
    }
    if (req.method === 'DELETE') {
      await del(subKey(user.id));
      await set(SUBS, ((await get(SUBS)) || []).filter((id) => id !== user.id));
      return send(res, 200, { ok: true });
    }
    return send(res, 405, { error: 'bad_request' });
  } catch (e) {
    if (e.code === 'no_store') return send(res, 503, { error: 'store' });
    console.error('push', e);
    return send(res, 500, { error: 'server' });
  }
}

// /api/tick?key=... : بيبعت الإشعارات المستحقة. بيتنادى من GitHub Actions كل 5 دقايق.
export async function handleTick(req, res) {
  try {
    const url = new URL(req.url || '/', 'https://x');
    const want = await tickKey();
    if (String(url.searchParams.get('key') || '') !== want) return send(res, 403, { error: 'forbidden' });

    const { publicKey, privateKey } = await keys();
    webpush.setVapidDetails('mailto:caremate@example.com', publicKey, privateKey);

    const ids = (await get(SUBS)) || [];
    const now = new Date();
    let sent = 0, pruned = 0, checked = 0, due = 0, failed = 0;
    const log = [];

    for (const userId of ids) {
      const sub = await get(subKey(userId));
      if (!sub) continue;
      checked += 1;
      const doc = await readData(userId);
      const dueList = doc && doc.data ? dueDoses(doc.data, now) : [];
      due += dueList.length;
      const fresh = dueList.filter((d) => !sub.sent?.[d.key]);
      if (!fresh.length) continue;
      const first = fresh[0];
      const body = first.overdue
        ? `${first.dosage} · متأخرة ${Math.floor(first.late / 60)} س ${first.late % 60} د`
        : `${first.dosage} · ميعادها الآن`;
      const payload = JSON.stringify({
        title: `${first.overdue ? 'جرعة متأخرة' : 'ميعاد الدوا'}: ${first.name}`,
        body,
        medId: first.id,
        tag: `dose-${first.id}`,
      });
      try {
        await webpush.sendNotification({ endpoint: sub.endpoint, keys: sub.keys }, payload, { TTL: 3600 });
        sent += 1;
        // بنحتفظ بمفاتيح النهارده بس، عشان السجل ميكبرش مع الشهور
        const day = ymd(now);
        const kept = {};
        for (const [k, v] of Object.entries({ ...(sub.sent || {}), [first.key]: Date.now() })) {
          if (k.split('@')[1] === day) kept[k] = v;
        }
        sub.sent = kept;
        await set(subKey(userId), sub);
        log.push({ user: userId, dose: first.name });
      } catch (e) {
        if (e.statusCode === 404 || e.statusCode === 410) {
          await del(subKey(userId));
          await set(SUBS, ((await get(SUBS)) || []).filter((id) => id !== userId));
          pruned += 1;
        } else {
          failed += 1;
          console.error('push send', e.statusCode, e.body || e.message);
        }
      }
    }
    return send(res, 200, { checked, due, sent, failed, pruned, at: now.toISOString(), log });
  } catch (e) {
    if (e.code === 'no_store') return send(res, 503, { error: 'store' });
    console.error('tick', e);
    return send(res, 500, { error: 'server' });
  }
}

// بيبعت المستحق لحساب واحد بس، بنفس منطق الفحص الدوري
async function sendDueFor(userId, now) {
  const sub = await get(subKey(userId));
  if (!sub) return { sent: 0, due: 0, failed: 0 };
  const doc = await readData(userId);
  const dueList = doc && doc.data ? dueDoses(doc.data, now) : [];
  const fresh = dueList.filter((d) => !sub.sent?.[d.key]);
  if (!fresh.length) return { sent: 0, due: dueList.length, failed: 0 };
  const { publicKey, privateKey } = await keys();
  webpush.setVapidDetails('mailto:caremate@example.com', publicKey, privateKey);
  let sent = 0;
  for (const first of fresh.slice(0, 3)) {
    const body = first.overdue
      ? `${first.dosage} · متأخرة ${Math.floor(first.late / 60)} س ${first.late % 60} د`
      : `${first.dosage} · ميعادها الآن`;
    const payload = JSON.stringify({
      title: `${first.overdue ? 'جرعة متأخرة' : 'ميعاد الدوا'}: ${first.name}`,
      body,
      medId: first.id,
      tag: `dose-${first.id}`,
    });
    try {
      await webpush.sendNotification({ endpoint: sub.endpoint, keys: sub.keys }, payload, { TTL: 3600, urgency: 'high' });
      sent += 1;
      const day = ymd(now);
      const kept = {};
      for (const [k, v] of Object.entries({ ...(sub.sent || {}), [first.key]: Date.now() })) {
        if (k.split('@')[1] === day) kept[k] = v;
      }
      sub.sent = kept;
      await set(subKey(userId), sub);
    } catch (e) {
      if (e.statusCode === 404 || e.statusCode === 410) {
        await del(subKey(userId));
        await set(SUBS, ((await get(SUBS)) || []).filter((id) => id !== userId));
        return { sent, due: dueList.length, failed: 0, pruned: true };
      }
      console.error('push send', e.statusCode, e.body || e.message);
      return { sent, due: dueList.length, failed: 1 };
    }
  }
  return { sent, due: dueList.length, failed: 0 };
}
