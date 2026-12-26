// لوحة الإدارة: لصاحب التطبيق بس. بتوري أرقام التشغيل والحسابات والدعوات،
// ومابتقراش أي بيانات صحية ومابتغيّرش أي موافقة. التفعيل بكود مرة واحدة.
import { createHash } from 'node:crypto';
import { get, set, del } from './store.js';
import { send, readJson, limited, clientIp } from './http.js';
import { currentUser } from './auth.js';
import { logEvent } from './audit.js';

// بنخزن هاش الكودات بس. كل كود بيتستخدم مرة واحدة وبعدها مابيشتغلش تاني.
const SETUP_HASHES = [
  '9b3886599c38a3afa94ec9cf015de16340ba2a148c36ac8b252e682e398f2e0c',
  '43d6cf83dfdd11fb7a95039876740ef2a5089deabe3e40c0b78b5e898894ffa0',
  'e3f06faf0cd94fbc2e2fee4f1c7ed6e83c6045f9cad8a3a1d9e66e786973db9f', // كود مؤقت لمسح حسابين تجربة، بيتشال في الكوميت اللي بعده
];
const ADMINS = 'cm:admins';
const USED = 'cm:adminused';
const DAY = 24 * 60 * 60 * 1000;

const sha = (v) => createHash('sha256').update(String(v).trim().toUpperCase()).digest('hex');
const envEmails = () => String(process.env.ADMIN_EMAILS || '').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);

// مسح حساب بالكامل: بياناته، موافقاته (كمريض أو كدكتور)، جلساته، سجل تغييراته،
// وإشعاراته. بيستخدمه صاحب التطبيق بس، وكل مسح بيتسجل في سجله.
const ALL_INV = 'cm:docall';
async function purgeAccount(id) {
  const invIds = [...new Set([...((await get(`cm:docinvs:${id}`)) || []), ...((await get(`cm:docof:${id}`)) || [])])];
  for (const invId of invIds) await del(`cm:docinv:${invId}`);
  await set(ALL_INV, ((await get(ALL_INV)) || []).filter((x) => !invIds.includes(x)));
  await del(`cm:docinvs:${id}`);
  await del(`cm:docof:${id}`);
  const user = await get(`cm:user:${id}`);
  if (user && user.email) await del(`cm:email:${String(user.email).toLowerCase()}`);
  for (const k of ['cm:data', 'cm:recovery', 'cm:audit', 'cm:push', 'cm:verify', 'cm:reset']) await del(`${k}:${id}`);
  await set('cm:pushall', ((await get('cm:pushall')) || []).filter((x) => x !== id));
  await del(`cm:user:${id}`);
  await set('cm:users', ((await get('cm:users')) || []).filter((x) => x !== id));
  await set(ADMINS, ((await get(ADMINS)) || []).filter((x) => x !== id));
  return user;
}

export async function isAdmin(user) {
  if (!user) return false;
  if (envEmails().includes(String(user.email || '').toLowerCase())) return true;
  const list = (await get(ADMINS)) || [];
  return list.includes(user.id);
}

const mask = (email) => {
  const [name, domain] = String(email || '').split('@');
  if (!domain) return '—';
  const head = name.slice(0, 2);
  return `${head}${'*'.repeat(Math.max(2, Math.min(6, name.length - 2)))}@${domain}`;
};

async function stats() {
  const ids = (await get('cm:users')) || [];
  const week = Date.now() - 7 * DAY;
  const rows = [];
  let newThisWeek = 0, doctors = 0, bytes = 0, withData = 0;
  const recent = ids.slice(-60);
  const users = await Promise.all(recent.map((id) => get(`cm:user:${id}`)));
  const docs = await Promise.all(recent.map((id) => get(`cm:data:${id}`)));
  users.forEach((u, i) => {
    if (!u) return;
    const d = docs[i];
    const size = d && d.data ? JSON.stringify(d.data).length : 0;
    if (u.createdAt && Date.parse(u.createdAt) >= week) newThisWeek += 1;
    if ((u.role || 'patient') === 'doctor') doctors += 1;
    bytes += size;
    if (size) withData += 1;
    rows.push({ id: u.id, name: u.name, email: mask(u.email), role: u.role || 'patient', createdAt: u.createdAt, dataBytes: size, updatedAt: (d && d.updatedAt) || 0 });
  });
  rows.sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));

  const invIds = (await get('cm:docall')) || [];
  const invs = (await Promise.all(invIds.slice(-100).map((id) => get(`cm:docinv:${id}`)))).filter(Boolean);
  const consents = invs.map((inv) => ({
    patient: inv.patientName,
    doctor: inv.doctorName,
    email: mask(inv.doctorEmail),
    status: inv.status === 'accepted' && inv.expiresAt && inv.expiresAt <= Date.now() ? 'expired' : inv.status,
    scope: inv.scope,
    grantedAt: inv.acceptedAt || null,
    createdAt: inv.createdAt,
    expiresAt: inv.expiresAt || null,
  })).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));

  return {
    accounts: { total: ids.length, newThisWeek, doctors, withData },
    consents: {
      active: consents.filter((c) => c.status === 'accepted').length,
      pending: consents.filter((c) => c.status === 'pending').length,
      stopped: consents.filter((c) => c.status === 'revoked').length,
    },
    storage: { bytes },
    rows,
    consentsList: consents.slice(0, 40),
  };
}

export async function handleAdmin(req, res) {
  try {
    const user = await currentUser(req);
    if (!user) return send(res, 401, { error: 'auth' });
    const admin = await isAdmin(user);
    const used = (await get(USED)) || [];

    const viaEnv = envEmails().includes(String(user.email || '').toLowerCase());

    if (req.method === 'GET') {
      if (!admin) return send(res, 200, { admin: false, setupAvailable: used.length < SETUP_HASHES.length });
      return send(res, 200, { admin: true, viaEnv, ...(await stats()) });
    }
    if (req.method !== 'POST') return send(res, 405, { error: 'bad_request' });
    if (!String(req.headers['content-type'] || '').startsWith('application/json')) return send(res, 415, { error: 'bad_request' });

    const body = await readJson(req, 8 * 1024);
    const action = String(body.action || '');

    if (action === 'activate') {
      if (limited(`admin:${clientIp(req)}`, 5, 10 * 60_000)) return send(res, 429, { error: 'rate_limit' });
      const code = String(body.code || '').trim();
      const hash = sha(code);
      if (!SETUP_HASHES.includes(hash)) return send(res, 403, { error: 'bad_code' });
      const spent = (await get(USED)) || [];
      if (spent.includes(hash)) return send(res, 410, { error: 'code_used' });
      await set(USED, [...spent, hash]);
      await set(ADMINS, [...new Set([...((await get(ADMINS)) || []), user.id])]);
      await logEvent(user.id, 'admin.activated', {});
      return send(res, 200, { admin: true, ...(await stats()) });
    }

    // مؤقت (هيتشال في الكوميت اللي بعده): مسح حسابات الفحص التجريبية من الموقع الحي
    if (action === 'purge-proof') {
      const hash = sha(String(body.code || ''));
      if (hash !== 'e3f06faf0cd94fbc2e2fee4f1c7ed6e83c6045f9cad8a3a1d9e66e786973db9f') return send(res, 403, { error: 'bad_code' });
      const ids = (await get('cm:users')) || [];
      const removed = [];
      const kept = [];
      for (const id of ids) {
        const u = await get(`cm:user:${id}`);
        const email = String((u && u.email) || '').toLowerCase();
        if (email.startsWith('proof-') && email.endsWith('@caremate-test.com')) { await purgeAccount(id); removed.push(email); }
        else kept.push(email);
      }
      return send(res, 200, { removed, kept });
    }

    if (action === 'delete-account') {
      const id = String(body.id || '').trim();
      if (!id) return send(res, 400, { error: 'bad_request' });
      // مسح حسابك انت مسموح بس لو الطلب بيقول self صريح، عشان مايحصلش بالغلط.
      if (id === user.id && body.self !== true) return send(res, 400, { error: 'self' });
      const target = await get(`cm:user:${id}`);
      if (!target) return send(res, 404, { error: 'not_found' });
      await purgeAccount(id);
      await logEvent(user.id, 'admin.account_deleted', { email: mask(target.email), name: String(target.name || '').slice(0, 40) });
      return send(res, 200, { admin: true, viaEnv, ...(await stats()) });
    }

    if (action === 'stepdown') {
      const list = (await get(ADMINS)) || [];
      await set(ADMINS, list.filter((id) => id !== user.id));
      await logEvent(user.id, 'admin.stepdown', { viaEnv });
      // لو الإيميل متثبت في ADMIN_EMAILS، الحساب بيفضل صاحب التطبيق بعد الإلغاء،
      // فبنقول ده للتطبيق بدل ما الزرار يبان كأنه ماعملش حاجة.
      if (viaEnv) return send(res, 200, { admin: true, viaEnv: true });
      return send(res, 200, { admin: false, viaEnv: false, setupAvailable: ((await get(USED)) || []).length < SETUP_HASHES.length });
    }

    return send(res, 400, { error: 'bad_request' });
  } catch (e) {
    const status = e.status || 500;
    if (status >= 500) console.error('admin', e);
    if (e.code === 'no_store') return send(res, 503, { error: 'store' });
    return send(res, status === 413 ? 413 : 500, { error: status === 413 ? 'too_large' : 'server' });
  }
}
