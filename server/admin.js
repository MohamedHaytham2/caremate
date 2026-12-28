// لوحة الإدارة: لصاحب التطبيق بس. بتوري أرقام التشغيل والحسابات والدعوات،
// ومابتقراش أي بيانات صحية ومابتغيّرش أي موافقة. التفعيل بكود مرة واحدة.
import { createHash } from 'node:crypto';
import { get, set, del } from './store.js';
import { send, readJson, limited, countHit, clientIp } from './http.js';
import { currentUser } from './auth.js';
import { logEvent } from './audit.js';
import { purgeAccount } from './purge.js';
import { messageStats, messagesToday, backfillStats } from './stats.js';

// بنخزن هاش الكودات بس. كل كود بيتستخدم مرة واحدة وبعدها مابيشتغلش تاني.
const SETUP_HASHES = [
  '9b3886599c38a3afa94ec9cf015de16340ba2a148c36ac8b252e682e398f2e0c',
  '43d6cf83dfdd11fb7a95039876740ef2a5089deabe3e40c0b78b5e898894ffa0',
];
const ADMINS = 'cm:admins';
const USED = 'cm:adminused';
const DAY = 24 * 60 * 60 * 1000;

const sha = (v) => createHash('sha256').update(String(v).trim().toUpperCase()).digest('hex');
const envEmails = () => String(process.env.ADMIN_EMAILS || '').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);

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
    rows.push({
      id: u.id,
      name: u.name,
      email: String(u.email || ''),
      role: u.role || 'patient',
      createdAt: u.createdAt,
      lastLoginAt: u.lastLoginAt || null,
      lastActiveAt: u.lastActiveAt || null,
      suspended: !!u.suspended,
      dataBytes: size,
      updatedAt: (d && d.updatedAt) || 0,
    });
  });
  rows.sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));

  // آخر دخول: لو الحساب مش مسجّل عليه، بنجيبه من سجل التغييرات (auth.login) - دليل حقيقي مش تخمين.
  // حسابات دخلت قبل ما نسجّل الحقل ده ومفيش عندها حدث login في السجل تفضل بشرطة، وده مقصود.
  await Promise.all(rows.map(async (r) => {
    if (r.lastLoginAt) return;
    try {
      const log = (await get(`cm:audit:${r.id}`)) || [];
      const hit = log.find((e) => e && e.event === 'auth.login' && e.at);
      if (hit) r.lastLoginAt = hit.at;
    } catch {}
  }));

  // عدد الرسايل وآخر رسالة لكل حساب، ورسايل النهاردة
  await backfillStats();
  const stats = await messageStats(rows.map((r) => r.id));
  // نافذة واحدة واضحة بدل حدود اليوم: جديد = اتعمل خلال ٤٨ ساعة، نشط = فيه نشاط خلال ٧ أيام،
  // مش نشط = آخر نشاط أقدم من كده. مفيش منطقة زمنية داخلة في الحساب، فالحكم واحد في أي وقت.
  const now = Date.now();
  const NEW_MS = 48 * 60 * 60 * 1000;
  const ACTIVE_MS = 7 * DAY;
  let activeToday = 0;
  rows.forEach((r) => {
    const m = stats[r.id] || { sent: null, lastSentAt: null };
    r.sent = m.sent;
    r.lastSentAt = m.lastSentAt;
    const seen = Math.max(
      Date.parse(r.lastActiveAt || '') || 0,
      Date.parse(r.lastLoginAt || '') || 0,
      Date.parse(r.lastSentAt || '') || 0,
    );
    r.seenAt = seen ? new Date(seen).toISOString() : null;
    r.activeToday = seen >= now - DAY;
    if (r.activeToday) activeToday += 1;
    const created = Date.parse(r.createdAt || '') || 0;
    r.state = r.suspended ? 'suspended' : created && now - created < NEW_MS ? 'new' : seen && now - seen < ACTIVE_MS ? 'active' : 'idle';
  });
  const todayMessages = await messagesToday();

  const invIds = (await get('cm:docall')) || [];
  const invs = (await Promise.all(invIds.slice(-100).map((id) => get(`cm:docinv:${id}`)))).filter(Boolean);
  const consents = invs.map((inv) => ({
    patient: inv.patientName,
    doctor: inv.doctorName,
    email: String(inv.doctorEmail || ''),
    status: inv.status === 'accepted' && inv.expiresAt && inv.expiresAt <= Date.now() ? 'expired' : inv.status,
    scope: inv.scope,
    grantedAt: inv.acceptedAt || null,
    createdAt: inv.createdAt,
    expiresAt: inv.expiresAt || null,
  })).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));

  return {
    accounts: { total: ids.length, newThisWeek, doctors, withData, activeToday, messagesToday: todayMessages },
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
      // كل فتح للوحة بيتسجل في سجل صاحب التطبيق نفسه
      await logEvent(user.id, 'admin.view', {});
      return send(res, 200, { admin: true, viaEnv, ...(await stats()) });
    }
    if (req.method !== 'POST') return send(res, 405, { error: 'bad_request' });
    if (!String(req.headers['content-type'] || '').startsWith('application/json')) return send(res, 415, { error: 'bad_request' });

    const body = await readJson(req, 8 * 1024);
    const action = String(body.action || '');

    if (action === 'activate') {
      if (countHit(`admin:${clientIp(req)}`, 5, 10 * 60_000)) return send(res, 429, { error: 'rate_limit' });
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
