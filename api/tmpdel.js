// مؤقت: مسح رسايل اختبار معيّنة من الخيوط الخاصة، ومن السجل، ومن العدادات.
// بيتشال بعد ما نخلص.
import { get, set } from '../server/store.js';

const SECRET = 'cm-msgdel-9a3f55';
const IDS = [
  'm_my7i7tjt_6dbur', 'm_my7i7unm_5z2ng', 'm_my7i7vu2_m9csw',
  'm_my7i7x0e_6c3kz', 'm_my7i7y46_56z53', 'm_my7i7zan_9cbe9',
  'm_my7i82fs_nlpjq',
];
const reply = (res, code, body) => {
  res.writeHead(code, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
  res.end(JSON.stringify(body));
};

export default async function handler(req, res) {
  const url = new URL(req.url || '/', 'https://x');
  if (url.searchParams.get('key') !== SECRET) return reply(res, 403, { error: 'forbidden' });
  const dry = url.searchParams.get('dry') === '1';
  try {
    const idx = (await get('cm:dm:index')) || [];
    const removed = [];
    const threads = {};
    for (const pair of idx) {
      const t = await get(`cm:dm:${pair}`);
      if (!t || !Array.isArray(t.messages)) continue;
      const keep = t.messages.filter((m) => !IDS.includes(String(m && m.id)));
      threads[pair] = keep;
      if (keep.length !== t.messages.length) {
        removed.push({ pair, gone: t.messages.filter((m) => IDS.includes(String(m && m.id))).map((m) => m.id), left: keep.length });
        if (!dry) await set(`cm:dm:${pair}`, { messages: keep, updatedAt: Date.now() });
      }
    }
    // سجل التغييرات: نشيل الأحداث اللي بتشاور على الرسايل دي
    const userIds = (await get('cm:users')) || [];
    let auditCleaned = 0;
    for (const id of userIds) {
      const log = await get(`cm:audit:${id}`);
      if (!Array.isArray(log)) continue;
      const keep = log.filter((e) => !(e && e.id && IDS.includes(String(e.id))));
      if (keep.length !== log.length) {
        auditCleaned += log.length - keep.length;
        if (!dry) await set(`cm:audit:${id}`, keep);
      }
    }
    // العدادات: بنعيد حسابها من الخيوط نفسها، فمفيش رقم بيفضل مبالغ فيه
    const sent = {}, last = {};
    let today = 0;
    const day = new Date().toISOString().slice(0, 10);
    for (const pair of Object.keys(threads)) {
      for (const m of threads[pair]) {
        if (!m || !m.from) continue;
        sent[m.from] = (sent[m.from] || 0) + 1;
        if (!last[m.from] || String(m.at) > String(last[m.from])) last[m.from] = m.at;
        if (String(m.at || '').slice(0, 10) === day) today += 1;
      }
    }
    const counters = [];
    for (const id of userIds) {
      const n = sent[id] || 0;
      const l = last[id] || null;
      const before = { sent: await get(`cm:sent:${id}`), last: await get(`cm:lastsent:${id}`) };
      counters.push({ id, before, after: { sent: n, last: l } });
      if (!dry) {
        await set(`cm:sent:${id}`, n);
        if (l) await set(`cm:lastsent:${id}`, l);
      }
    }
    const dayBefore = await get(`cm:msgs:${day}`);
    if (!dry) await set(`cm:msgs:${day}`, today);
    return reply(res, 200, { dry, removed, auditCleaned, counters: counters.filter((c) => String(c.before.sent) !== String(c.after.sent) || String(c.before.last) !== String(c.after.last)), todayMessages: { before: dayBefore, after: today } });
  } catch (e) {
    return reply(res, 500, { error: String((e && e.message) || e).slice(0, 200) });
  }
}
