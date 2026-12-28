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
    const payload = {
      title: 'إشعار تجربة من CareMate',
      body: 'دي تجربة إشعار بس. مفيش رسالة اتبعتت ولا محادثة اتغيرت.',
      tag: 'caremate-test-notify',
      url: '/',
      dir: 'rtl',
    };
    // كل الأجهزة المسجلة على السيرفر: بنشوف مين عنده اشتراك إشعارات، وبنبعتله
    const rows = [];
    const targets = email ? users.filter((x) => String(x.email || '').toLowerCase() === email.toLowerCase()) : users;
    if (email && !targets.length) return reply(res, 404, { error: 'not_found' });
    for (const u of targets) {
      const sub = await get(`cm:push:${u.id}`);
      if (!email && !sub) { rows.push({ email: String(u.email || ''), device: false }); continue; }
      const report = {};
      const ok = await notifyUser(u.id, payload, report);
      rows.push({ email: String(u.email || ''), device: !!sub, ok, push: report });
    }
    const devices = rows.filter((r) => r.device).length;
    return reply(res, 200, { accounts: users.length, devices, rows, wroteMessage: false });
  } catch (e) {
    return reply(res, 500, { error: String((e && e.message) || e).slice(0, 200) });
  }
}
