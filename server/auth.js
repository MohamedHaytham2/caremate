// الحسابات: تسجيل حساب جديد، تسجيل الدخول، الجلسة، والخروج.
// الباسورد بيتخزن مشفّر بـ scrypt مع ملح خاص لكل حساب، والجلسة كوكي HttpOnly
// بيتخزن منها الهاش بس على السيرفر.
import { randomBytes, scryptSync, timingSafeEqual, createHash } from 'node:crypto';
import { get, set, del } from './store.js';
import { send, readJson, cookies, setCookie, clearCookie, clientIp, limited, countHit, noteFailure, resetLimit } from './http.js';
import { purgeAccount } from './purge.js';
import { logEvent } from './audit.js';
import { sendMail, mailOn, codeMail } from './mail.js';

const COOKIE = 'cm_session';
const SESSION_MS = 30 * 24 * 60 * 60 * 1000;
// نافذة قفل تسجيل الدخول بعد الباسورد الغلط
const LOGIN_WINDOW = 10 * 60 * 1000;

const hashPassword = (password) => {
  const salt = randomBytes(16);
  const hash = scryptSync(password, salt, 64, { N: 16384, r: 8, p: 1 });
  return `scrypt$16384$8$1$${salt.toString('base64')}$${hash.toString('base64')}`;
};

const verifyPassword = (password, stored) => {
  try {
    const [algo, N, r, p, salt, hash] = String(stored).split('$');
    if (algo !== 'scrypt') return false;
    const want = Buffer.from(hash, 'base64');
    const got = scryptSync(password, Buffer.from(salt, 'base64'), want.length, { N: Number(N), r: Number(r), p: Number(p) });
    return want.length === got.length && timingSafeEqual(want, got);
  } catch { return false; }
};

// هاش وهمي عشان وقت الرد يبقى قريب من الحالة اللي فيها الإيميل مش موجود
const DUMMY = hashPassword(randomBytes(24).toString('base64'));

const tokenHash = (token) => createHash('sha256').update(token).digest('hex');
const emailKey = (email) => `cm:email:${email.toLowerCase()}`;
const sessionKey = (token) => `cm:sess:${tokenHash(token)}`;

const publicUser = (u) => ({ id: u.id, name: u.name, email: u.email, role: u.role || 'patient' });

// فهرس الحسابات: بيستخدمه سجل التغييرات ولوحة الإدارة، وبيتحدّث مع كل دخول
async function indexUser(id) {
  const list = (await get('cm:users')) || [];
  if (!list.includes(id)) await set('cm:users', [...list, id]);
}

export async function openSession(req, res, userId) {
  const token = randomBytes(32).toString('base64url');
  const exp = Date.now() + SESSION_MS;
  const user = await get(`cm:user:${userId}`);
  await set(sessionKey(token), { userId, exp, epoch: (user && user.sessionEpoch) || 0 });
  res.setHeader('set-cookie', setCookie(req, COOKIE, token, Math.floor(SESSION_MS / 1000)));
}

export async function currentUser(req) {
  const token = cookies(req)[COOKIE];
  if (!token) return null;
  const session = await get(sessionKey(token));
  if (!session) return null;
  if (!session.exp || session.exp < Date.now()) { await del(sessionKey(token)); return null; }
  const user = await get(`cm:user:${session.userId}`);
  if (!user) return null;
  // لو الباسورد اتغير من جهاز تاني، الجلسات القديمة بتقف
  if ((session.epoch || 0) !== (user.sessionEpoch || 0)) { await del(sessionKey(token)); return null; }
  // آخر نشاط: بنكتبه مرة كل ٥ دقايق على الأكثر، مش مع كل طلب
  try {
    const last = Date.parse(user.lastActiveAt || '') || 0;
    if (Date.now() - last > 5 * 60 * 1000) {
      user.lastActiveAt = new Date().toISOString();
      await set(`cm:user:${user.id}`, user);
    }
  } catch {}
  return publicUser(user);
}

const bad = (res, status, error) => send(res, status, { error });

const validEmail = (v) => typeof v === 'string' && v.length <= 200 && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim());
const validName = (v) => typeof v === 'string' && v.trim().length >= 1 && v.trim().length <= 80;
const validPassword = (v) => typeof v === 'string' && v.length >= 8 && v.length <= 200;

// كودات الاسترجاع: 8 كودات مرة واحدة، بنخزن الهاش بس. بيها يقدر يعمل باسورد جديد لو نسيه.
const CODE_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
const recKey = (userId) => `cm:recovery:${userId}`;
const hashRecovery = (code) => createHash('sha256').update(String(code).replace(/[^A-Za-z0-9]/g, '').toUpperCase()).digest('hex');

function makeCodes(count = 8) {
  const out = [];
  for (let i = 0; i < count; i += 1) {
    let raw = '';
    for (let j = 0; j < 8; j += 1) raw += CODE_ALPHABET[randomBytes(1)[0] % CODE_ALPHABET.length];
    out.push(`${raw.slice(0, 4)}-${raw.slice(4)}`);
  }
  return out;
}

async function setRecovery(userId) {
  const codes = makeCodes();
  await set(recKey(userId), codes.map((c) => ({ h: hashRecovery(c), used: false })));
  return codes;
}

async function remainingCodes(userId) {
  const list = (await get(recKey(userId))) || [];
  return list.filter((c) => !c.used).length;
}

// إنشاء حساب: بيستخدمه التسجيل العادي، وإنشاء حساب الدكتور من دعوة المريض
export async function createAccount({ name, email, password, role = 'patient' }) {
  const cleanName = String(name || '').trim();
  const cleanEmail = String(email || '').trim();
  if (!validName(cleanName) || !validEmail(cleanEmail) || !validPassword(password)) return { ok: false, status: 400, error: 'invalid_input' };
  const takenId = await get(emailKey(cleanEmail));
  if (takenId) {
    // فهرس قديم لحساب متمسوح: بيتشال وبنكمل بدل 409 غلط
    if (await get(`cm:user:${takenId}`)) return { ok: false, status: 409, error: 'email_taken' };
    await del(emailKey(cleanEmail));
  }

  const id = `u_${randomBytes(9).toString('base64url')}`;
  const nowIso = new Date().toISOString();
  const user = { id, name: cleanName, email: cleanEmail, emailLower: cleanEmail.toLowerCase(), role, hash: hashPassword(password), createdAt: nowIso, lastLoginAt: nowIso, lastActiveAt: nowIso, sessionEpoch: 0 };
  await set(`cm:user:${id}`, user);
  await set(emailKey(cleanEmail), id);
  // أول ما الحساب يتعمل: كود تأكيد على الإيميل لو الإرسال متظبط (وفشله مابيوقفش التسجيل)
  if (mailOn()) { try { await issueCode('emailcode', id, cleanEmail); } catch (e) { console.error('verify mail', e.message); } }
  await indexUser(id);
  // عدّاد الرسايل بيبدأ من صفر: الصفر معناه مفيش رسايل، مش رقم ناقص
  try { await set(`cm:sent:${id}`, 0); } catch {}
  const codes = await setRecovery(id);
  await logEvent(id, 'auth.signup', {});
  return { ok: true, user: publicUser(user), codes };
}

async function signup(req, res, body) {
  const made = await createAccount({ name: body.name, email: body.email, password: String(body.password || '') });
  if (!made.ok) return bad(res, made.status, made.error);
  await openSession(req, res, made.user.id);
  return send(res, 201, { user: made.user, codes: made.codes });
}

async function login(req, res, body) {
  const email = String(body.email || '').trim();
  const password = String(body.password || '');
  if (!email || !password) return bad(res, 400, 'invalid_input');

  const key = `login:${clientIp(req)}:${email.toLowerCase()}`;
  if (limited(key, 10, LOGIN_WINDOW)) return bad(res, 429, 'too_many');

  let id = validEmail(email) ? await get(emailKey(email)) : null;
  // لو فهرس الإيميل ضاع لأي سبب (نقل مخزن، مسح مفتاح بالغلط)، بندور على الحساب
  // في قائمة الحسابات بنفس الإيميل ونصلّح الفهرس، بدل ما صاحبه يتقفل برّه حسابه
  if (!id && validEmail(email)) {
    const lower = email.toLowerCase();
    const ids = (await get('cm:users')) || [];
    for (const uid of ids) {
      const u = await get(`cm:user:${uid}`);
      if (u && String(u.emailLower || u.email || '').toLowerCase() === lower) {
        id = uid;
        await set(emailKey(lower), uid);
        break;
      }
    }
  }
  const user = id ? await get(`cm:user:${id}`) : null;
  // فهرس إيميل بيشاور على حساب مش موجود: بنشيله بدل ما يقفل الإيميل ده للأبد
  if (id && !user) await del(emailKey(email));
  let ok = false;
  if (user) ok = verifyPassword(password, user.hash);
  else verifyPassword(password, DUMMY); // نفس التكلفة لما الحساب مش موجود
  // المحاولة الغلط بس هي اللي بتتحسب، والقفل مش بيتمدّد بالمحاولات المرفوضة
  if (!ok) { noteFailure(key, LOGIN_WINDOW); return bad(res, 401, 'bad_credentials'); }

  // حساب موقوف من المسؤول: مابيدخلش
  if (user.suspended) { resetLimit(key); return bad(res, 403, 'suspended'); }

  resetLimit(key);
  await indexUser(user.id);
  // آخر دخول بيتكتب على الحساب نفسه، ولوحة الإدارة بتقراه من هنا
  const seen = new Date().toISOString();
  user.lastLoginAt = seen;
  user.lastActiveAt = seen;
  try { await set(`cm:user:${user.id}`, user); } catch {}
  await logEvent(user.id, 'auth.login', {});
  await openSession(req, res, user.id);
  return send(res, 200, { user: publicUser(user) });
}

async function logout(req, res) {
  const token = cookies(req)[COOKIE];
  if (token) await del(sessionKey(token));
  res.setHeader('set-cookie', clearCookie(req, COOKIE));
  return send(res, 200, { ok: true });
}

// استرجاع الباسورد بكود استرجاع: مفيش إيميل بيتبعت، الكود نفسه هو الإثبات
async function reset(req, res, body) {
  const email = String(body.email || '').trim();
  const code = String(body.code || '');
  const password = String(body.password || '');
  if (!validEmail(email) || !code || !validPassword(password)) return bad(res, 400, 'invalid_input');
  const key = `reset:${clientIp(req)}`;
  if (countHit(key, 10, 15 * 60 * 1000)) return bad(res, 429, 'too_many');

  const id = await get(emailKey(email));
  const user = id ? await get(`cm:user:${id}`) : null;
  if (!user) return bad(res, 403, 'bad_code');
  const list = (await get(recKey(user.id))) || [];
  const want = hashRecovery(code);
  const hit = list.find((c) => !c.used && c.h === want);
  if (!hit) return bad(res, 403, 'bad_code');

  hit.used = true;
  await set(recKey(user.id), list);
  user.hash = hashPassword(password);
  user.sessionEpoch = (user.sessionEpoch || 0) + 1;
  await set(`cm:user:${user.id}`, user);
  resetLimit(key);
  await openSession(req, res, user.id);
  await logEvent(user.id, 'auth.reset', { left: list.filter((c) => !c.used).length });
  return send(res, 200, { user: publicUser(user), remaining: list.filter((c) => !c.used).length });
}

// أكواد الإيميل: ٦ أرقام، متخزن هاشها بس، صالحة ١٥ دقيقة وبعدد محاولات محدود
const hashSix = (code) => createHash('sha256').update(String(code).replace(/\D/g, '')).digest('hex');
const newSix = () => String(Math.floor(100000 + Math.random() * 900000));
const codeKey = (kind, userId) => `cm:${kind}:${userId}`;

async function issueCode(kind, userId, email) {
  const code = newSix();
  await set(codeKey(kind, userId), { h: hashSix(code), exp: Date.now() + 15 * 60 * 1000, tries: 0 });
  const mail = codeMail(code, kind === 'emailcode' ? 'verify' : 'reset');
  await sendMail({ to: email, ...mail });
}

async function checkCode(kind, userId, code) {
  const rec = await get(codeKey(kind, userId));
  if (!rec || rec.exp < Date.now()) return false;
  if ((rec.tries || 0) >= 6) return false;
  if (rec.h !== hashSix(code)) { rec.tries = (rec.tries || 0) + 1; await set(codeKey(kind, userId), rec); return false; }
  await del(codeKey(kind, userId));
  return true;
}

// كل مسارات الحساب من مكان واحد: POST /api/auth مع {action}
export async function handleAuth(req, res) {
  try {
    if (req.method !== 'POST') return bad(res, 405, 'bad_request');
    if (!String(req.headers['content-type'] || '').startsWith('application/json')) return bad(res, 415, 'bad_request');

    const body = await readJson(req, 64 * 1024);
    const action = String(body.action || '');

    if (action === 'signup') {
      if (countHit(`signup:${clientIp(req)}`, 10, 60 * 60 * 1000)) return bad(res, 429, 'too_many');
      return await signup(req, res, body);
    }
    if (action === 'login') return await login(req, res, body);
    if (action === 'reset') return await reset(req, res, body);
    if (action === 'logout') return await logout(req, res);
    if (action === 'change-password' || action === 'recovery-new' || action === 'recovery-status') {
      const user = await currentUser(req);
      if (!user) return bad(res, 401, 'auth');
      const full = await get(`cm:user:${user.id}`);
      if (!full) return bad(res, 401, 'auth');
      if (action === 'recovery-status') return send(res, 200, { remaining: await remainingCodes(user.id) });
      if (!verifyPassword(String(body.password || ''), full.hash)) return bad(res, 403, 'bad_password');
      if (action === 'recovery-new') {
        const codes = await setRecovery(user.id);
        await logEvent(user.id, 'auth.recovery-new', {});
        return send(res, 200, { codes });
      }
      const next = String(body.next || '');
      if (!validPassword(next)) return bad(res, 400, 'invalid_input');
      full.hash = hashPassword(next);
      full.sessionEpoch = (full.sessionEpoch || 0) + 1;
      await set(`cm:user:${user.id}`, full);
      await openSession(req, res, user.id);
      await logEvent(user.id, 'auth.password', {});
      return send(res, 200, { ok: true });
    }
    if (action === 'change-email') {
      const user = await currentUser(req);
      if (!user) return bad(res, 401, 'auth');
      const full = await get(`cm:user:${user.id}`);
      if (!full) return bad(res, 401, 'auth');
      // الباسورد مطلوب: الإيميل هو اسم الدخول، وتغييره من غير تأكيد خطر
      if (!verifyPassword(String(body.password || ''), full.hash)) return bad(res, 403, 'bad_password');
      const next = String(body.email || '').trim();
      if (!validEmail(next)) return bad(res, 400, 'invalid_input');
      const lower = next.toLowerCase();
      if (lower === String(full.emailLower || full.email || '').toLowerCase()) return bad(res, 400, 'same_email');
      const takenId = await get(emailKey(lower));
      if (takenId) {
        if (await get(`cm:user:${takenId}`)) return bad(res, 409, 'email_taken');
        await del(emailKey(lower));
      }
      // الفهرس بيتنقل من الإيميل القديم للجديد، والحساب بيتحدّث من غير ما نلمس الجلسة
      await del(emailKey(full.email));
      full.email = next;
      full.emailLower = lower;
      full.emailVerified = false;
      await set(`cm:user:${full.id}`, full);
      await set(emailKey(lower), full.id);
      await logEvent(full.id, 'auth.email', { to: next.slice(0, 80) });
      // لو إرسال الإيميل متظبط، كود تأكيد بيروح على العنوان الجديد
      if (mailOn()) { try { await issueCode('emailcode', full.id, next); } catch (e) { console.error('verify mail', e.message); } }
      return send(res, 200, { user: publicUser(full) });
    }

    if (action === 'delete-account') {
      const user = await currentUser(req);
      if (!user) return bad(res, 401, 'auth');
      const full = await get(`cm:user:${user.id}`);
      if (!full) return bad(res, 401, 'auth');
      // الباسورد مطلوب: المسح نهائي ومش ممكن الرجوع فيه
      if (!verifyPassword(String(body.password || ''), full.hash)) return bad(res, 403, 'bad_password');
      await purgeAccount(user.id);
      res.setHeader('set-cookie', clearCookie(req, COOKIE));
      return send(res, 200, { deleted: true });
    }
    if (action === 'mail-status') {
      const user = await currentUser(req);
      if (!user) return bad(res, 401, 'auth');
      const full = await get(`cm:user:${user.id}`);
      return send(res, 200, { configured: mailOn(), verified: !!(full && full.emailVerified), email: user.email });
    }
    if (action === 'verify-send' || action === 'verify-confirm') {
      const user = await currentUser(req);
      if (!user) return bad(res, 401, 'auth');
      if (!mailOn()) return bad(res, 503, 'mail');
      if (countHit(`vmail:${user.id}`, 5, 15 * 60 * 1000)) return bad(res, 429, 'too_many');
      const full = await get(`cm:user:${user.id}`);
      if (!full) return bad(res, 401, 'auth');
      if (action === 'verify-send') {
        await issueCode('emailcode', user.id, full.email);
        await logEvent(user.id, 'auth.verify-sent', {});
        return send(res, 200, { sent: true, email: full.email });
      }
      const ok = await checkCode('emailcode', user.id, String(body.code || ''));
      if (!ok) return bad(res, 403, 'bad_code');
      full.emailVerified = true;
      await set(`cm:user:${user.id}`, full);
      resetLimit(`vmail:${user.id}`);
      await logEvent(user.id, 'auth.verified', {});
      return send(res, 200, { verified: true });
    }
    if (action === 'forgot') {
      const email = String(body.email || '').trim();
      if (!validEmail(email)) return bad(res, 400, 'invalid_input');
      if (countHit(`forgot:${clientIp(req)}`, 6, 15 * 60 * 1000)) return bad(res, 429, 'too_many');
      const id = await get(emailKey(email));
      const full = id ? await get(`cm:user:${id}`) : null;
      // نفس الرد سواء الحساب موجود أو لأ، عشان محدش يعرف مين مسجل
      if (full && mailOn()) {
        try { await issueCode('resetcode', full.id, full.email); await logEvent(full.id, 'auth.forgot-sent', {}); } catch (e) { console.error('forgot mail', e.message); }
      }
      return send(res, 200, { ok: true, configured: mailOn() });
    }
    if (action === 'reset-email') {
      const email = String(body.email || '').trim();
      const code = String(body.code || '');
      const password = String(body.password || '');
      if (!validEmail(email) || !code || !validPassword(password)) return bad(res, 400, 'invalid_input');
      if (countHit(`resetmail:${clientIp(req)}`, 10, 15 * 60 * 1000)) return bad(res, 429, 'too_many');
      const id = await get(emailKey(email));
      const full = id ? await get(`cm:user:${id}`) : null;
      if (!full) return bad(res, 403, 'bad_code');
      const ok = await checkCode('resetcode', full.id, code);
      if (!ok) return bad(res, 403, 'bad_code');
      full.hash = hashPassword(password);
      full.sessionEpoch = (full.sessionEpoch || 0) + 1;
      await set(`cm:user:${full.id}`, full);
      resetLimit(`resetmail:${clientIp(req)}`);
      await openSession(req, res, full.id);
      await logEvent(full.id, 'auth.reset-email', {});
      return send(res, 200, { user: publicUser(full) });
    }
    if (action === 'update-name') {
      const user = await currentUser(req);
      if (!user) return bad(res, 401, 'auth');
      const full = await get(`cm:user:${user.id}`);
      if (!full) return bad(res, 401, 'auth');
      const name = String(body.name || '').trim();
      if (!validName(name)) return bad(res, 400, 'invalid_input');
      full.name = name;
      await set(`cm:user:${full.id}`, full);
      await logEvent(full.id, 'auth.name', {});
      return send(res, 200, { user: publicUser(full) });
    }
    if (action === 'me') {
      const user = await currentUser(req);
      return user ? send(res, 200, { user }) : bad(res, 401, 'auth');
    }
    return bad(res, 400, 'bad_request');
  } catch (e) {
    const status = e.status || 500;
    if (status >= 500) console.error('auth', e);
    if (e.code === 'no_store') return bad(res, 503, 'store');
    return bad(res, status, status === 413 ? 'too_large' : status === 400 ? 'bad_request' : 'server');
  }
}
