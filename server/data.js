// بيانات المريض على السيرفر: كل حساب ليه نسخة واحدة بتتحفظ وتتحمل.
// الواجهة بتبعت خريطة مفاتيح caremate2:* زي ما هي، والسيرفر مش بيفهم محتواها.
import { get } from './store.js';
import { readData, writeData, encryptionOn } from './vault.js';
import { send, readJson } from './http.js';
import { currentUser } from './auth.js';
import { logEvent } from './audit.js';

const MAX_DATA = 4 * 1024 * 1024;

export async function handleData(req, res) {
  try {
    const user = await currentUser(req);
    if (!user) return send(res, 401, { error: 'auth' });
    const key = `cm:data:${user.id}`;

    if (req.method === 'GET') {
      const doc = await readData(user.id);
      if (doc.locked) return send(res, 503, { error: 'locked', encrypted: encryptionOn() });
      return send(res, 200, { data: doc.data, updatedAt: doc.updatedAt, encrypted: encryptionOn() });
    }

    if (req.method === 'PUT') {
      const body = await readJson(req, MAX_DATA);
      const data = body?.data;
      if (!data || typeof data !== 'object' || Array.isArray(data)) return send(res, 400, { error: 'bad_request' });
      const prev = await readData(user.id);
      const before = (prev && prev.data) || {};
      const changed = Object.keys(data).filter((k) => before[k] !== data[k]);
      const removed = Object.keys(before).filter((k) => !(k in data));
      const updatedAt = await writeData(user.id, data);
      if (changed.length || removed.length) await logEvent(user.id, 'data.save', { changed: changed.slice(0, 10), removed: removed.slice(0, 10) });
      return send(res, 200, { updatedAt, encrypted: encryptionOn() });
    }

    return send(res, 405, { error: 'bad_request' });
  } catch (e) {
    const status = e.status || 500;
    if (status >= 500) console.error('data', e);
    if (e.code === 'no_store') return send(res, 503, { error: 'store' });
    return send(res, status, { error: status === 413 ? 'too_large' : 'server' });
  }
}
