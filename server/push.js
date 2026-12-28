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
export function dueDoses(map, now) {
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
    // أي جرعة فات ميعادها بتتنبه: أول تنبيه (slot 0) في أول نص ساعة، وبعدها كل نص ساعة.
    // قبل كده كان في فراغ بين 6 و29 دقيقة مفيش فيه أي تنبيه خالص.
    const slot = overdue ? Math.floor(late / 30) : 0;
    out.push({ id: String(m.id), name: m.name || '', dosage: m.dosage || '', late, overdue, slot, key: `${m.id}@${day}@${slot}` });
  }
  return out;
}


// تذكير قياس (ضغط، سكر، وزن): نفس محرك الإشعارات، بس مش مربوط بدوا.
// بيظهر لو الميعاد عدّى خلال ٣ ساعات، وبيقف لما المستخدم يقول "تم" للنهارده.
export function dueChecks(map, now) {
  let list = [];
  try { list = JSON.parse(map.checks || '[]'); } catch { return []; }
  if (!Array.isArray(list)) return [];
  let done = {};
  try { done = JSON.parse(map.checkLog || '{}'); } catch {}
  const day = ymd(now);
  const mins = now.getHours() * 60 + now.getMinutes();
  const out = [];
  for (const c of list) {
    if (!c || !c.time || !c.id) continue;
    if (done[`${c.id}@${day}`]) continue;
    const [h, min] = String(c.time).split(':').map(Number);
    const late = mins - (h * 60 + min);
    if (late < 0 || late > 3 * 60) continue;
    const slot = Math.floor(Math.max(0, late) / 60);
    out.push({ id: String(c.id), kind: String(c.kind || 'bp'), check: true, late, overdue: late >= 60, slot, key: `check:${c.id}@${day}@${slot}` });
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

// /api/tick?key=... : بيبعت الإشعارات المستحقة. بيتنادى من GitHub Actions، ومن التطبيق لما يفتح.
export async function handleTick(req, res) {
  try {
    const url = new URL(req.url || '/', 'https://x');
    const want = await tickKey();
    if (String(url.searchParams.get('key') || '') !== want) return send(res, 403, { error: 'forbidden' });

    const ids = (await get(SUBS)) || [];
    const now = new Date();
    let sent = 0, pruned = 0, checked = 0, due = 0, failed = 0;
    const log = [];

    for (const userId of ids) {
      const sub = await get(subKey(userId));
      if (!sub) continue;
      checked += 1;
      // كل الجرعات المستحقة بتتبعت في نفس الفحص، مش أول واحدة بس
      const r = await sendDueFor(userId, now);
      sent += r.sent; due += r.due; failed += r.failed;
      if (r.pruned) pruned += 1;
      if (r.sent) log.push({ user: userId, sent: r.sent });
    }
    return send(res, 200, { checked, due, sent, failed, pruned, at: now.toISOString(), log });
  } catch (e) {
    if (e.code === 'no_store') return send(res, 503, { error: 'store' });
    console.error('tick', e);
    return send(res, 500, { error: 'server' });
  }
}

// بيبعت كل الجرعات المستحقة لحساب واحد. بيرجع عدد اللي اتبعت، ولو الاشتراك مات بيتشال.
async function sendDueFor(userId, now) {
  const sub = await get(subKey(userId));
  if (!sub) return { sent: 0, due: 0, failed: 0, pruned: false };
  const doc = await readData(userId);
  const dueList = doc && doc.data ? [...dueDoses(doc.data, now), ...dueChecks(doc.data, now)] : [];
  const fresh = dueList.filter((d) => !sub.sent?.[d.key]);
  if (!fresh.length) return { sent: 0, due: dueList.length, failed: 0, pruned: false };
  const { publicKey, privateKey } = await keys();
  webpush.setVapidDetails('mailto:caremate@example.com', publicKey, privateKey);
  let sent = 0, failed = 0;
  const day = ymd(now);
  for (const dose of fresh.slice(0, 6)) {
    const label = dose.kind === 'sugar' ? 'قياس السكر' : dose.kind === 'weight' ? 'قياس الوزن' : 'قياس الضغط';
    const body = dose.check
      ? (dose.overdue ? `فايت عليك ${label} · دوس وسجّله` : `ميعاد ${label} دلوقتي`)
      : (dose.overdue
        ? `${dose.dosage} · متأخرة ${Math.floor(dose.late / 60)} س ${dose.late % 60} د`
        : `${dose.dosage} · ميعادها الآن`);
    const payload = JSON.stringify({
      title: dose.check ? (dose.overdue ? `فايت عليك ${label}` : `ميعاد ${label}`) : `${dose.overdue ? 'جرعة متأخرة' : 'ميعاد الدوا'}: ${dose.name}`,
      body,
      ...(dose.check ? { checkId: dose.id } : { medId: dose.id }),
      tag: dose.check ? `check-${dose.id}` : `dose-${dose.id}`,
    });
    try {
      await webpush.sendNotification({ endpoint: sub.endpoint, keys: sub.keys }, payload, { TTL: 3600, urgency: 'high' });
      sent += 1;
      // بنحتفظ بمفاتيح النهارده بس، عشان السجل ميكبرش مع الشهور
      const kept = {};
      for (const [k, v] of Object.entries({ ...(sub.sent || {}), [dose.key]: Date.now() })) {
        if (k.split('@')[1] === day) kept[k] = v;
      }
      sub.sent = kept;
      await set(subKey(userId), sub);
    } catch (e) {
      if (e.statusCode === 404 || e.statusCode === 410) {
        await del(subKey(userId));
        await set(SUBS, ((await get(SUBS)) || []).filter((id) => id !== userId));
        return { sent, due: dueList.length, failed, pruned: true };
      }
      failed += 1;
      console.error('push send', e.statusCode, e.body || e.message);
    }
  }
  return { sent, due: dueList.length, failed, pruned: false };
}

// إشعار واحد لحساب واحد، بيستخدمه أي مسار محتاج ينبه صاحب الحساب (زي الرسائل)
export async function notifyUser(userId, payload, report) {
  const sub = await get(subKey(userId));
  if (report) report.subscription = !!sub;
  if (!sub) return false;
  const { publicKey, privateKey } = await keys();
  webpush.setVapidDetails('mailto:caremate@example.com', publicKey, privateKey);
  try {
    const r = await webpush.sendNotification({ endpoint: sub.endpoint, keys: sub.keys }, JSON.stringify(payload), { TTL: 3600, urgency: 'high' });
    // بنسجل نتيجة خدمة الإشعارات عشان تبان في اللوج
    console.log('push accepted', userId, (r && r.statusCode) || 'ok');
    if (report) { report.attempted = true; report.status = (r && r.statusCode) || 0; report.ok = true; }
    return true;
  } catch (e) {
    // بنسجل سبب الفشل عشان يبان في اللوج بدل ما يضيع
    console.error('push failed', userId, e.statusCode || e.message || 'error');
    if (report) { report.attempted = true; report.status = e.statusCode || 0; report.ok = false; report.error = String(e.body || e.message || 'error').slice(0, 200); }
    if (e.statusCode === 404 || e.statusCode === 410) {
      await del(subKey(userId));
      await set(SUBS, ((await get(SUBS)) || []).filter((id) => id !== userId));
    }
    return false;
  }
}
