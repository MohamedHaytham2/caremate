// التعامل مع السيرفر: تسجيل حساب، دخول، خروج، والتحقق من الجلسة
import { tr } from './i18n.js';

const MESSAGES = {
  invalid_input: ['Check the name, the email and a password of 8 characters or more.', 'راجع الاسم والإيميل، والباسورد ٨ حروف على الأقل.'],
  email_taken: ['This email already has an account. Log in instead.', 'الإيميل ده عليه حساب بالفعل. سجل الدخول بدل كده.'],
  same_email: ['This is already your email.', 'ده إيميلك الحالي بالفعل.'],
  bad_credentials: ['Wrong email or password.', 'الإيميل أو الباسورد غلط.'],
  too_many: ['Too many tries. Wait a quarter of an hour and try again.', 'محاولات كتير. استنى ربع ساعة وجرب تاني.'],
  too_large: ['The data is too large to save.', 'البيانات كبيرة على الحفظ.'],
  server: ['The server had a problem. Try again.', 'حصلت مشكلة في السيرفر. جرب تاني.'],
  offline: ['Could not reach the server. Check your connection.', 'تعذر الاتصال بالسيرفر. راجع الإنترنت.'],
  auth: ['Please log in again.', 'سجل الدخول تاني.'],
  store: ['Accounts are not switched on for this copy of the app yet.', 'الحسابات لسه مش متفعّلة على النسخة دي من التطبيق.'],
  static: ['This copy of the app cannot sign in. Open the version on Vercel.', 'النسخة دي مش بتسجّل دخول. افتح نسخة Vercel.'],
  bad_password: ['That password is not correct.', 'الباسورد ده مش صح.'],
  bad_code: ['That recovery code is not correct, or it was already used.', 'كود الاسترجاع ده مش صح، أو اتستخدم قبل كده.'],
};

const message = (code) => {
  const m = MESSAGES[code] || MESSAGES.server;
  return tr(m[0], m[1]);
};

async function call(path, options) {
  let res;
  try {
    res = await fetch(path, { credentials: 'same-origin', ...options });
  } catch {
    throw Object.assign(new Error(message('offline')), { code: 'offline' });
  }
  let data = {};
  const type = res.headers.get('content-type') || '';
  try { data = await res.json(); } catch {}
  // نسخة ثابتة (GitHub Pages) بترجّع صفحة HTML بدل JSON: مفيش سيرفر أصلاً
  if (!res.ok && !type.includes('json')) throw Object.assign(new Error(message('static')), { code: 'static' });
  if (!res.ok) throw Object.assign(new Error(message(data.error)), { code: data.error || 'server' });
  return data;
}

const post = (path, body) => call(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });

export const signUp = (name, email, password) => post('/api/auth', { action: 'signup', name, email, password });
export const changePassword = (password, next) => post('/api/auth', { action: 'change-password', password, next });
export const newRecoveryCodes = (password) => post('/api/auth', { action: 'recovery-new', password });
export const recoveryStatus = () => post('/api/auth', { action: 'recovery-status' });
export const resetPassword = (email, code, password) => post('/api/auth', { action: 'reset', email, code, password });
export const mailStatus = () => post('/api/auth', { action: 'mail-status' });
export const sendVerifyCode = () => post('/api/auth', { action: 'verify-send' });
export const confirmVerifyCode = (code) => post('/api/auth', { action: 'verify-confirm', code });
export const forgotPassword = (email) => post('/api/auth', { action: 'forgot', email });
export const resetByEmail = (email, code, password) => post('/api/auth', { action: 'reset-email', email, code, password });
export const logIn = (email, password) => post('/api/auth', { action: 'login', email, password });
export const logOut = () => post('/api/auth', { action: 'logout' });
export const deleteAccount = (password) => post('/api/auth', { action: 'delete-account', password });
export const changeEmail = (password, email) => post('/api/auth', { action: 'change-email', password, email });
export const updateName = (name) => post('/api/auth', { action: 'update-name', name });

// بترجع المستخدم، أو null لو مفيش جلسة. لو السيرفر مش متاح بترمي خطأ بكود offline
// عشان التطبيق يقدر يشتغل من الكاش المحلي بدل ما يقفل على صاحبه.
export async function me() {
  const data = await post('/api/auth', { action: 'me' });
  return data.user;
}
