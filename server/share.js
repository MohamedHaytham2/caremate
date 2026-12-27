// مشاركة التقرير مع الدكتور: المريض بيعمل رابط مقروء (توكن عشوائي) فيه نسخة من بياناته،
// الدكتور يفتحه من غير حساب ويقدر يكتب تعليمات ترجع للمريض. صاحب الرابط بس يقدر يلغيه.
// النسخة اللي بتتحفظ هي صورة وقت المشاركة، مش الحساب الحقيقي، ومحدش يقدر يعدّل بيانات المريض منها.
import { randomBytes } from 'node:crypto';
import { get, set, del } from './store.js';
import { send, readJson, limited, countHit, clientIp } from './http.js';
import { currentUser } from './auth.js';

const MAX_SNAPSHOT = 400 * 1024;
const MAX_REPLY = 4000;
const MAX_REPLIES = 20;
const MAX_SHARES = 30;
const DAY = 24 * 60 * 60 * 1000;
const docKey = (t) => `cm:share:${t}`;
const listKey = (uid) => `cm:sharelist:${uid}`;
const str = (v, max = 200) => (typeof v === 'string' ? v.slice(0, max).trim() : '');

const alive = (doc) => doc && !doc.revoked && doc.expiresAt > Date.now();
const summary = (doc) => ({
  token: doc.token, createdAt: doc.createdAt, expiresAt: doc.expiresAt, doctor: doc.doctor,
  include: doc.include, views: doc.views, revoked: !!doc.revoked,
  replies: doc.replies || [], expired: doc.expiresAt <= Date.now(),
});

export async function handleShare(req, res) {
  try {
    const url = new URL(req.url, 'https://x');
    const token = str(url.searchParams.get('token'), 60);

    // ---- جانب الدكتور: بدون حساب، بالتوكن بس ----
    if (token) {
      const doc = await get(docKey(token));
      if (!doc) return send(res, 404, { error: 'not_found' });
      if (req.method === 'GET') {
        if (!alive(doc)) return send(res, 410, { error: doc.revoked ? 'revoked' : 'expired' });
        doc.views = (doc.views || 0) + 1;
        doc.lastViewAt = Date.now();
        await set(docKey(token), doc);
        return send(res, 200, { share: { ...doc, replies: doc.replies || [] } });
      }
      if (req.method === 'POST') {
        if (!alive(doc)) return send(res, 410, { error: doc.revoked ? 'revoked' : 'expired' });
        if (countHit(`share:${clientIp(req)}`, 10, 60_000)) return send(res, 429, { error: 'rate_limit' });
        const body = await readJson(req, 16 * 1024);
        const text = str(body?.text, MAX_REPLY);
        const doctor = str(body?.doctor, 120);
        if (text.length < 2) return send(res, 400, { error: 'bad_request' });
        if ((doc.replies || []).length >= MAX_REPLIES) return send(res, 409, { error: 'too_many' });
        doc.replies = [...(doc.replies || []), { at: Date.now(), doctor, text }];
        await set(docKey(token), doc);
        return send(res, 200, { ok: true, count: doc.replies.length });
      }
      return send(res, 405, { error: 'bad_request' });
    }

    // ---- جانب المريض: لازم يكون داخل بحسابه ----
    const user = await currentUser(req);
    if (!user) return send(res, 401, { error: 'auth' });

    if (req.method === 'GET') {
      const tokens = (await get(listKey(user.id))) || [];
      const docs = await Promise.all(tokens.map((t) => get(docKey(t))));
      return send(res, 200, { shares: docs.filter(Boolean).map(summary) });
    }

    if (req.method === 'POST') {
      if (countHit(`sharecreate:${user.id}`, 20, 60_000)) return send(res, 429, { error: 'rate_limit' });
      const body = await readJson(req, MAX_SNAPSHOT);
      const snapshot = body?.snapshot;
      if (!snapshot || typeof snapshot !== 'object') return send(res, 400, { error: 'bad_request' });
      const days = [1, 7, 30].includes(Number(body?.days)) ? Number(body.days) : 7;
      const t = randomBytes(18).toString('base64url');
      const doc = {
        token: t,
        ownerId: user.id,
        ownerName: str(body?.ownerName, 120) || str(user.name, 120),
        doctor: str(body?.doctor, 120),
        include: { report: body?.include?.report !== false, meds: body?.include?.meds !== false },
        createdAt: Date.now(),
        expiresAt: Date.now() + days * DAY,
        views: 0,
        revoked: false,
        snapshot,
        replies: [],
      };
      await set(docKey(t), doc);
      const tokens = (await get(listKey(user.id))) || [];
      const next = [t, ...tokens].slice(0, MAX_SHARES);
      await set(listKey(user.id), next);
      return send(res, 200, { share: summary(doc) });
    }

    if (req.method === 'DELETE') {
      const t = str(url.searchParams.get('revoke'), 60);
      const doc = t ? await get(docKey(t)) : null;
      if (!doc || doc.ownerId !== user.id) return send(res, 404, { error: 'not_found' });
      doc.revoked = true;
      doc.revokedAt = Date.now();
      await set(docKey(t), doc);
      return send(res, 200, { ok: true });
    }

    return send(res, 405, { error: 'bad_request' });
  } catch (e) {
    const status = e.status || 500;
    if (status >= 500) console.error('share', e);
    if (e.code === 'no_store') return send(res, 503, { error: 'store' });
    return send(res, status, { error: status === 413 ? 'too_large' : 'server' });
  }
}

// تنظيف رابط واحد من قائمة صاحبه (لو حب يشيله من السجل)
export async function forgetShare(uid, token) {
  const tokens = (await get(listKey(uid))) || [];
  await set(listKey(uid), tokens.filter((t) => t !== token));
  await del(docKey(token));
}
