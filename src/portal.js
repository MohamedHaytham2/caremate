import { tr } from './i18n.js';

// نداءات السيرفر لملفات الدكتور ولوحة الإدارة وسجل التغييرات
const ERRORS = {
  auth: ['Please log in again.', 'سجل الدخول تاني.'],
  store: ['This copy of the app is not connected to a server store.', 'النسخة دي مش متوصلة بمخزن على السيرفر.'],
  not_found: ['This invitation is not valid.', 'الدعوة دي مش صحيحة.'],
  revoked: ['The patient stopped this access.', 'المريض وقّف الوصول ده.'],
  expired: ['This invitation or access has expired.', 'الدعوة أو الوصول ده انتهت مدته.'],
  already_accepted: ['This invitation was already used.', 'الدعوة دي اتستخدمت قبل كده.'],
  email_taken: ['There is already an account with this email. Log in with it, then open the link again.', 'فيه حساب بالفعل بالإيميل ده. سجل الدخول بيه وبعدين افتح الرابط تاني.'],
  not_doctor: ['This account is not a doctor account.', 'الحساب ده مش حساب دكتور.'],
  doctor_account: ['Doctor accounts cannot invite other doctors.', 'حساب الدكتور مش بيعمل دعوات لدكاترة تانيين.'],
  invalid_input: ['Fill in all the fields. Pick at least one item to share and a password of 8 characters or more.', 'كمّل كل الخانات. اختار حاجة واحدة على الأقل تتشارك وباسورد ٨ حروف أو أكتر.'],
  rate_limit: ['Too many tries, wait a minute.', 'محاولات كتير، استنى دقيقة.'],
  too_many: ['You reached the maximum number of doctor invitations.', 'وصلت لأقصى عدد دعوات للدكاترة.'],
  bad_code: ['That activation code is not correct.', 'كود التفعيل ده مش صح.'],
  code_used: ['This activation code was already used.', 'كود التفعيل ده اتستخدم قبل كده.'],
  server: ['The server had a problem. Try again.', 'حصلت مشكلة في السيرفر. جرب تاني.'],
  offline: ['Could not reach the server. Check your connection.', 'تعذر الاتصال بالسيرفر. راجع الإنترنت.'],
};
// بيرجّع جملة واحدة باللغة الحالية. قبل كده كان بيرجّع الاتنين مع بعض فتطلع الجملة إنجليزي وعربي ملزوقين.
export const portalError = (code) => {
  const m = ERRORS[code] || ERRORS.server;
  return tr(m[0], m[1]);
};

async function call(url, options) {
  let res;
  try { res = await fetch(url, { credentials: 'same-origin', cache: 'no-store', ...options }); }
  catch { throw Object.assign(new Error('offline'), { code: 'offline' }); }
  let data = {};
  try { data = await res.json(); } catch {}
  if (!res.ok) throw Object.assign(new Error(data.error || 'server'), { code: data.error || 'server' });
  return data;
}
const post = (url, body) => call(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });

// المريض
export const myConsents = () => call('/api/doctor?mine=1');
export const createConsent = (body) => post('/api/doctor', { action: 'invite', ...body });
export const revokeConsent = (id) => post('/api/doctor', { action: 'revoke', id });
export const updateConsent = (id, body) => post('/api/doctor', { action: 'update', id, ...body });
export const consentLink = (id) => `${location.origin}/?d=${id}`;

// الدكتور
export const inviteInfo = (token) => call(`/api/doctor?invite=${encodeURIComponent(token)}`);
export const acceptInvite = (body) => post('/api/doctor', { action: 'accept', ...body });
export const doctorDesk = () => call('/api/doctor?desk=1');
export const doctorPatient = (id) => call(`/api/doctor?desk=1&id=${encodeURIComponent(id)}`);
export const doctorNote = (id, text) => post('/api/doctor', { action: 'note', id, text });

// لوحة الإدارة وسجل التغييرات
export const adminState = () => call('/api/admin');
export const adminActivate = (code) => post('/api/admin', { action: 'activate', code });
export const adminStepDown = () => post('/api/admin', { action: 'stepdown' });
export const adminDeleteAccount = (id) => post('/api/admin', { action: 'delete-account', id });
export const activityLog = () => call('/api/audit');

// المجالات اللي المريض بيوافق عليها
export const SHARE_SCOPES = [
  ['profile', 'Personal details', 'البيانات الشخصية'],
  ['vitals', 'Readings (pressure, sugar, temperature, pulse, oxygen, breathing)', 'القياسات (الضغط والسكر والحرارة والنبض والأكسجين والتنفس)'],
  ['meds', 'Medicines and prescriptions', 'الأدوية والروشتات'],
  ['symptoms', 'Daily symptoms', 'الأعراض اليومية'],
  ['labs', 'Lab results and imaging', 'التحاليل والأشعة'],
  ['appts', 'Appointments', 'المواعيد'],
  ['vaccines', 'Vaccinations', 'التطعيمات'],
  ['lifestyle', 'Lifestyle (sleep, water, steps, weight, mood)', 'نمط الحياة (النوم والمياه والخطوات والوزن والمزاج)'],
  ['docs', 'Medical documents', 'المستندات الطبية'],
  ['plan', 'Care plan', 'خطة الرعاية'],
];
