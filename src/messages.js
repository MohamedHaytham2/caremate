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
export const recentContacts = () => call('/api/messages?recent=1');
export const myConversations = () => call('/api/messages?list=1');
export const threadWith = (id) => call(`/api/messages?with=${encodeURIComponent(id)}`);
export const myUnread = async () => {
  try {
    const [dm, gr] = await Promise.all([myConversations(), myGroups()]);
    return [...(dm.conversations || []), ...(gr.groups || [])].reduce((n, c) => n + (c.unread || 0), 0);
  } catch { return 0; }
};
export const sendTo = (to, text, audio) => post({ to, text, ...(audio ? { audio } : {}) });

export const adminConversations = () => call('/api/messages?all=1');
export const adminThread = (pair) => call(`/api/messages?pair=${encodeURIComponent(pair)}`);
export const adminDeleteMessage = (pair, id) => post({ action: 'delete-message', pair, id });
export const adminSuspend = (id, suspend) => post({ action: suspend ? 'suspend' : 'unsuspend', id });

// مجموعات
export const myGroups = () => call('/api/messages?groups=1');
export const groupThread = (id) => call(`/api/messages?group=${encodeURIComponent(id)}`);
export const createGroup = (name, members) => post({ action: 'group-create', name, members });
export const groupSend = (group, text, audio) => post({ action: 'group-send', group, text, ...(audio ? { audio } : {}) });
export const groupLeave = (group) => post({ action: 'group-leave', group });
export const groupAdd = (group, id) => post({ action: 'group-add', group, id });
export const groupRemove = (group, id) => post({ action: 'group-remove', group, id });
export const adminDeleteGroupMessage = (group, id) => post({ action: 'delete-message', group, id });
