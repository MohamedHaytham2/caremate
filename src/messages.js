// رسائل بين صاحب التطبيق وأي حساب: قراءة الخيط، إرسال رسالة، وعدد غير المقروء
async function call(path, options) {
  const res = await fetch(path, { credentials: 'same-origin', ...options });
  let data = {};
  try { data = await res.json(); } catch {}
  if (!res.ok) throw Object.assign(new Error(data.error || 'server'), { code: data.error || 'server' });
  return data;
}
export const myThread = () => call('/api/messages');
export const myUnread = () => call('/api/messages?peek=1').then((d) => d.unread || 0).catch(() => 0);
export const sendToAdmin = (text) => call('/api/messages', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text }) });
export const threads = () => call('/api/messages?list=1');
export const adminThread = (userId) => call(`/api/messages?user=${encodeURIComponent(userId)}`);
export const adminSend = (userId, text) => call('/api/messages', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ user: userId, text }) });
