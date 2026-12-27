// إشعارات في الخلفية: بنسجل الجهاز عند السيرفر بمفاتيح VAPID، والسيرفر بيبعت
// على /api/tick كل 5 دقايق، فالإشعار بيوصل والتطبيق مقفول.
const urlB64ToBytes = (base64) => {
  const pad = '='.repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + pad).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from([...raw].map((c) => c.charCodeAt(0)));
};

export const pushSupported = () => typeof window !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window;

export async function enableBackgroundPush() {
  if (!pushSupported()) throw Object.assign(new Error('unsupported'), { code: 'unsupported' });
  const perm = await Notification.requestPermission();
  if (perm !== 'granted') throw Object.assign(new Error('denied'), { code: 'denied' });
  const reg = await navigator.serviceWorker.ready;
  const info = await (await fetch('/api/push', { credentials: 'same-origin' })).json();
  if (!info.publicKey) throw Object.assign(new Error('server'), { code: 'server' });
  let sub = await reg.pushManager.getSubscription();
  if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlB64ToBytes(info.publicKey) });
  const res = await fetch('/api/push', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ subscription: sub.toJSON() }),
  });
  if (!res.ok) throw Object.assign(new Error('server'), { code: 'server' });
  return true;
}

export async function disableBackgroundPush() {
  try {
    const reg = await navigator.serviceWorker.ready;
    const sub = await reg.pushManager.getSubscription();
    if (sub) await sub.unsubscribe();
    await fetch('/api/push', { method: 'DELETE', credentials: 'same-origin' });
  } catch {}
}

export async function backgroundState() {
  if (!pushSupported()) return 'unsupported';
  try {
    const reg = await navigator.serviceWorker.ready;
    const sub = await reg.pushManager.getSubscription();
    return sub ? 'on' : 'off';
  } catch { return 'off'; }
}

// فحص فوري للحساب لما التطبيق يفتح: لو جرعة فاتت والفحص الدوري اتأخر، الإشعار بيوصل هنا
export async function tickNow() {
  try {
    const r = await fetch('/api/push', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ action: 'tick' }) });
    return r.ok ? await r.json() : null;
  } catch { return null; }
}

// هل السيرفر عنده اشتراك للجهاز ده؟ (الجهاز ممكن يبقى مشترك محليًا والسيرفر لأ)
export async function serverSubscribed() {
  try {
    const r = await fetch('/api/push', { credentials: 'same-origin' });
    const d = await r.json();
    return !!d.subscribed;
  } catch { return false; }
}
