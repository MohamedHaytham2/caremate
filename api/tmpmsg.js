// مؤقت: مسار محمي بسر، بيستخدم مسار الرسايل نفسه عشان نبعت رسالة حقيقية ونشوف نتيجة خدمة الإشعارات.
// بيتشال بعد الاختبار.
import { get } from '../server/store.js';
import { sendDirectMessage } from '../server/messages.js';

const SECRET = 'cm-msgcheck-4d17b2';
const reply = (res, code, body) => {
  res.writeHead(code, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
  res.end(JSON.stringify(body));
};

export default async function handler(req, res) {
  const url = new URL(req.url || '/', 'https://x');
  if (url.searchParams.get('key') !== SECRET) return reply(res, 403, { error: 'forbidden' });
  try {
    const fromEmail = String(url.searchParams.get('from') || 'mkmeeehhh@gmail.com');
    const only = url.searchParams.get('to');
    const text = String(url.searchParams.get('text') || 'test');
    const ids = (await get('cm:users')) || [];
    const users = (await Promise.all(ids.map((id) => get(`cm:user:${id}`)))).filter(Boolean);
    const from = users.find((u) => String(u.email || '').toLowerCase() === fromEmail.toLowerCase());
    if (!from) return reply(res, 404, { error: 'sender_not_found', emails: users.map((u) => String(u.email)) });
    let targets = users.filter((u) => u.id !== from.id);
    if (only) targets = targets.filter((u) => String(u.email || '').toLowerCase() === String(only).toLowerCase());
    const rows = [];
    for (const t of targets) {
      const report = {};
      try {
        const msg = await sendDirectMessage(from.id, t.id, text, report);
        rows.push({ to: String(t.email), messageId: msg && msg.id, at: msg && msg.at, push: report });
      } catch (e) {
        rows.push({ to: String(t.email), error: String((e && e.message) || e).slice(0, 140) });
      }
    }
    return reply(res, 200, { from: String(from.email), text, count: rows.length, rows });
  } catch (e) {
    return reply(res, 500, { error: String((e && e.message) || e).slice(0, 200) });
  }
}
