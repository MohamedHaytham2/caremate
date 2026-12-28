// مؤقت: إشعار تجربة على جهاز واحد بس. مابيكتبش أي رسالة ولا بيمس أي خيط.
import { get } from '../server/store.js';
import { notifyUser } from '../server/push.js';

const SECRET = 'cm-notify-2c8e14';
const reply = (res, code, body) => {
  res.writeHead(code, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
  res.end(JSON.stringify(body));
};

export default async function handler(req, res) {
  const url = new URL(req.url || '/', 'https://x');
  if (url.searchParams.get('key') !== SECRET) return reply(res, 403, { error: 'forbidden' });
  try {
    const email = String(url.searchParams.get('email') || 'mkmeeehhh@gmail.com');
    const ids = (await get('cm:users')) || [];
    const users = (await Promise.all(ids.map((id) => get(`cm:user:${id}`)))).filter(Boolean);
    const u = users.find((x) => String(x.email || '').toLowerCase() === email.toLowerCase());
    if (!u) return reply(res, 404, { error: 'not_found' });
    const report = {};
    const ok = await notifyUser(u.id, {
      title: 'إشعار تجربة من CareMate',
      body: 'دي تجربة إشعار بس. مفيش رسالة اتبعتت ولا محادثة اتغيرت.',
      tag: 'caremate-test-notify',
      url: '/',
      dir: 'rtl',
    }, report);
    return reply(res, 200, { to: String(u.email), ok, push: report, wroteMessage: false });
  } catch (e) {
    return reply(res, 500, { error: String((e && e.message) || e).slice(0, 200) });
  }
}
