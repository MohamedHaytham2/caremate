// واجهة الرسائل: دليل الحسابات، خيوطي، خيط واحد، وإجراءات المسؤول
async function call(path, options) {
  const res = await fetch(path, { credentials: 'same-origin', ...options });
  let data = {};
  try { data = await res.json(); } catch {}
  if (!res.ok) throw Object.assign(new Error(data.error || 'server'), { code: data.error || 'server' });
  return data;
}
const post = (body) => call('/api/messages', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });

export const directory = (q) => call(`/api/messages?dir=1&q=${encodeURIComponent(q || '')}`);
export const myConversations = () => call('/api/messages?list=1');
export const threadWith = (id) => call(`/api/messages?with=${encodeURIComponent(id)}`);
export const myUnread = () => myConversations().then((d) => (d.conversations || []).reduce((n, c) => n + (c.unread || 0), 0)).catch(() => 0);
export const sendTo = (to, text) => post({ to, text });

export const adminConversations = () => call('/api/messages?all=1');
export const adminThread = (pair) => call(`/api/messages?pair=${encodeURIComponent(pair)}`);
export const adminDeleteMessage = (pair, id) => post({ action: 'delete-message', pair, id });
export const adminSuspend = (id, suspend) => post({ action: suspend ? 'suspend' : 'unsuspend', id });
