// الحسابات: تسجيل حساب جديد، تسجيل الدخول، الجلسة، والخروج.
// الباسورد بيتخزن مشفّر بـ scrypt مع ملح خاص لكل حساب، والجلسة كوكي HttpOnly
// بيتخزن منها الهاش بس على السيرفر.
import { randomBytes, scryptSync, timingSafeEqual, createHash } from 'node:crypto';
import { get, set, del } from './store.js';
import { send, readJson, cookies, setCookie, clearCookie, clientIp, limited, resetLimit } from './http.js';
import { logEvent } from './audit.js';

const COOKIE = 'cm_session';
const SESSION_MS = 30 * 24 * 60 * 60 * 1000;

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
  await set(sessionKey(token), { userId, exp });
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
  return publicUser(user);
}

const bad = (res, status, error) => send(res, status, { error });

const validEmail = (v) => typeof v === 'string' && v.length <= 200 && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim());
const validName = (v) => typeof v === 'string' && v.trim().length >= 1 && v.trim().length <= 80;
const validPassword = (v) => typeof v === 'string' && v.length >= 8 && v.length <= 200;

// إنشاء حساب: بيستخدمه التسجيل العادي، وإنشاء حساب الدكتور من دعوة المريض
export async function createAccount({ name, email, password, role = 'patient' }) {
  const cleanName = String(name || '').trim();
  const cleanEmail = String(email || '').trim();
  if (!validName(cleanName) || !validEmail(cleanEmail) || !validPassword(password)) return { ok: false, status: 400, error: 'invalid_input' };
  if (await get(emailKey(cleanEmail))) return { ok: false, status: 409, error: 'email_taken' };

  const id = `u_${randomBytes(9).toString('base64url')}`;
  const user = { id, name: cleanName, email: cleanEmail, emailLower: cleanEmail.toLowerCase(), role, hash: hashPassword(password), createdAt: new Date().toISOString() };
  await set(`cm:user:${id}`, user);
  await set(emailKey(cleanEmail), id);
  await indexUser(id);
  await logEvent(id, 'auth.signup', {});
  return { ok: true, user: publicUser(user) };
}

async function signup(req, res, body) {
  const made = await createAccount({ name: body.name, email: body.email, password: String(body.password || '') });
  if (!made.ok) return bad(res, made.status, made.error);
  await openSession(req, res, made.user.id);
  return send(res, 201, { user: made.user });
}

async function login(req, res, body) {
  const email = String(body.email || '').trim();
  const password = String(body.password || '');
  if (!email || !password) return bad(res, 400, 'invalid_input');

  const key = `login:${clientIp(req)}:${email.toLowerCase()}`;
  if (limited(key, 8, 15 * 60 * 1000)) return bad(res, 429, 'too_many');

  const id = validEmail(email) ? await get(emailKey(email)) : null;
  const user = id ? await get(`cm:user:${id}`) : null;
  let ok = false;
  if (user) ok = verifyPassword(password, user.hash);
  else verifyPassword(password, DUMMY); // نفس تكلفة الوقت لما الحساب مش موجود
  if (!ok) return bad(res, 401, 'bad_credentials');

  resetLimit(key);
  await indexUser(user.id);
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

// كل مسارات الحساب من مكان واحد: POST /api/auth مع {action}
export async function handleAuth(req, res) {
  try {
    if (req.method !== 'POST') return bad(res, 405, 'bad_request');
    if (!String(req.headers['content-type'] || '').startsWith('application/json')) return bad(res, 415, 'bad_request');

    const body = await readJson(req, 64 * 1024);
    const action = String(body.action || '');

    if (action === 'signup') {
      if (limited(`signup:${clientIp(req)}`, 10, 60 * 60 * 1000)) return bad(res, 429, 'too_many');
      return await signup(req, res, body);
    }
    if (action === 'login') return await login(req, res, body);
    if (action === 'logout') return await logout(req, res);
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
