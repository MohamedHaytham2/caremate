// بيانات المريض على السيرفر: كل حساب ليه نسخة واحدة بتتحفظ وتتحمل.
// الواجهة بتبعت خريطة مفاتيح caremate2:* زي ما هي، والسيرفر مش بيفهم محتواها.
import { get, set } from './store.js';
import { send, readJson } from './http.js';
import { currentUser } from './auth.js';

const MAX_DATA = 4 * 1024 * 1024;

export async function handleData(req, res) {
  try {
    const user = await currentUser(req);
    if (!user) return send(res, 401, { error: 'auth' });
    const key = `cm:data:${user.id}`;

    if (req.method === 'GET') {
      const doc = await get(key);
      return send(res, 200, doc || { data: null, updatedAt: 0 });
    }

    if (req.method === 'PUT') {
      const body = await readJson(req, MAX_DATA);
      const data = body?.data;
      if (!data || typeof data !== 'object' || Array.isArray(data)) return send(res, 400, { error: 'bad_request' });
      const updatedAt = Date.now();
      await set(key, { data, updatedAt });
      return send(res, 200, { updatedAt });
    }

    return send(res, 405, { error: 'bad_request' });
  } catch (e) {
    const status = e.status || 500;
    if (status >= 500) console.error('data', e);
    if (e.code === 'no_store') return send(res, 503, { error: 'store' });
    return send(res, status, { error: status === 413 ? 'too_large' : 'server' });
  }
}
