// سجل التغييرات: كل حدث مهم في الحساب بيتسجل في قائمة قصيرة، وصاحب الحساب يقدر يشوفها.
// السجل بيتكتب على السيرفر مش على الجهاز، عشان ما يتمسحش لو المستخدم مسح بيانات المتصفح.
import { get, set } from './store.js';
import { send } from './http.js';
import { currentUser } from './auth.js';

const CAP = 200;
const key = (userId) => `cm:audit:${userId}`;

export async function logEvent(userId, event, detail = {}) {
  if (!userId) return;
  try {
    const list = (await get(key(userId))) || [];
    list.unshift({ at: new Date().toISOString(), event, ...detail });
    await set(key(userId), list.slice(0, CAP));
  } catch {}
}

export async function readAudit(userId, limit = 80) {
  const list = (await get(key(userId))) || [];
  return list.slice(0, limit);
}

// GET /api/audit — صاحب الحساب بس، بيشوف سجل التغييرات بتاعه
export async function handleAudit(req, res) {
  try {
    const user = await currentUser(req);
    if (!user) return send(res, 401, { error: 'auth' });
    if (req.method !== 'GET') return send(res, 405, { error: 'bad_request' });
    const events = await readAudit(user.id);
    return send(res, 200, { events });
  } catch (e) {
    if (e.code === 'no_store') return send(res, 503, { error: 'store' });
    console.error('audit', e);
    return send(res, 500, { error: 'server' });
  }
}
