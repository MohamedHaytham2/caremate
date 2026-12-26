// روابط مشاركة التقرير مع الدكتور: إنشاء، قائمة، قراءة، رد، إلغاء
const ERRORS = {
  auth: ['Please log in again.', 'سجل الدخول تاني.'],
  store: ['Sharing is not switched on for this copy of the app.', 'المشاركة لسه مش متفعّلة على النسخة دي.'],
  not_found: ['This link is not valid.', 'الرابط ده مش صحيح.'],
  revoked: ['The patient stopped this link.', 'المريض وقّف الرابط ده.'],
  expired: ['This link has expired.', 'الرابط ده انتهت مدته.'],
  rate_limit: ['Too many tries, wait a minute.', 'محاولات كتير، استنى دقيقة.'],
  too_many: ['This link already has the maximum number of replies.', 'الرابط ده وصل لأقصى عدد ردود.'],
  server: ['The server had a problem. Try again.', 'حصلت مشكلة في السيرفر. جرب تاني.'],
  offline: ['Could not reach the server. Check your connection.', 'تعذر الاتصال بالسيرفر. راجع الإنترنت.'],
};
export const shareError = (code) => ERRORS[code] || ERRORS.server;

async function call(url, options) {
  let res;
  try { res = await fetch(url, { credentials: 'same-origin', ...options }); }
  catch { throw Object.assign(new Error('offline'), { code: 'offline' }); }
  let data = {};
  try { data = await res.json(); } catch {}
  if (!res.ok) throw Object.assign(new Error(data.error || 'server'), { code: data.error || 'server' });
  return data;
}

export const listShares = () => call('/api/share');
export const createShare = (body) => call('/api/share', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
export const revokeShare = (token) => call(`/api/share?revoke=${encodeURIComponent(token)}`, { method: 'DELETE' });
export const readShare = async (token) => {
  const data = await call(`/api/share?token=${encodeURIComponent(token)}`);
  if (!data.share) throw Object.assign(new Error('not_found'), { code: 'not_found' });
  return data;
};
export const replyShare = (token, body) => call(`/api/share?token=${encodeURIComponent(token)}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
export const shareLink = (token) => `${location.origin}/?s=${token}`;
