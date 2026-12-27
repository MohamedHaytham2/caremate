// أدوات مشتركة للمسارات: قراءة JSON، إرسال ردود، الكوكيز، وحد الطلبات
export const send = (res, status, body, headers = {}) => {
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    'x-content-type-options': 'nosniff',
    ...headers,
  });
  res.end(JSON.stringify(body));
};

export function readJson(req, max = 32 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (c) => {
      size += c.length;
      if (size > max) return reject(Object.assign(new Error('too_large'), { status: 413 }));
      chunks.push(c);
    });
    req.on('end', () => {
      try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}')); }
      catch { reject(Object.assign(new Error('bad_request'), { status: 400 })); }
    });
    req.on('error', reject);
  });
}

export function cookies(req) {
  const out = {};
  for (const part of String(req.headers?.cookie || '').split(';')) {
    const i = part.indexOf('=');
    if (i > 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  }
  return out;
}

const isHttps = (req) => req.headers?.['x-forwarded-proto'] === 'https' || req.socket?.encrypted;

export const setCookie = (req, name, value, maxAge) =>
  `${name}=${encodeURIComponent(value)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${isHttps(req) ? '; Secure' : ''}`;

export const clearCookie = (req, name) => setCookie(req, name, '', 0);

export function clientIp(req) {
  const forwarded = process.env.RENDER && (req.headers['cf-connecting-ip'] || String(req.headers['x-forwarded-for'] || '').split(',')[0].trim());
  return forwarded || String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || req.socket?.remoteAddress || 'unknown';
}

// حد بسيط في الذاكرة: limited() بيفحص بس من غير ما يسجل حاجة، وcountHit() بيسجل محاولة.
// الفصل ده مهم في تسجيل الدخول: المحاولة المرفوضة ماينفعش تمدد مدة القفل، وإلا صاحب
// الحساب اللي بيجرب باسورد غلط كذا مرة يقفل نفسه للأبد حتى لو كتب الباسورد الصح.
const hits = new Map();
const recent = (key, now, windowMs) => (hits.get(key) || []).filter((t) => now - t < windowMs);

export function limited(key, max, windowMs) {
  return recent(key, Date.now(), windowMs).length >= max;
}

export function countHit(key, max, windowMs) {
  const now = Date.now();
  const list = recent(key, now, windowMs);
  list.push(now);
  hits.set(key, list);
  if (hits.size > 20000) hits.clear();
  return list.length > max;
}

// محاولة فاشلة (باسورد غلط): بتتسجل، والمحاولات المرفوضة نفسها مش بتتسجل
export function noteFailure(key, windowMs) {
  countHit(key, Number.MAX_SAFE_INTEGER, windowMs);
}

export function resetLimit(key) { hits.delete(key); }
