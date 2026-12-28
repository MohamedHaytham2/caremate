// إشعارات في الخلفية: بنسجل الجهاز عند السيرفر بمفاتيح VAPID، والسيرفر بيبعت
// على /api/tick كل 5 دقايق، فالإشعار بيوصل والتطبيق مقفول.
const urlB64ToBytes = (base64) => {
  const pad = '='.repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + pad).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from([...raw].map((c) => c.charCodeAt(0)));
};

export const pushSupported = () => typeof window !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window;

// كل خطوة ليها سبب واضح، ومفيش خطوة بتفشل من غير رسالة
const fail = (code, detail) => Object.assign(new Error(code), { code, detail });

const withTimeout = (p, ms, code) => Promise.race([
  p,
  new Promise((_, rej) => setTimeout(() => rej(fail(code)), ms)),
]);

export async function enableBackgroundPush() {
  if (!pushSupported()) throw fail('unsupported');
  // المتصفح بيقول لأ قبل ما نسأل
  if (typeof Notification === 'undefined') throw fail('unsupported');
  if (Notification.permission === 'denied') throw fail('blocked');
  let perm = Notification.permission;
  if (perm !== 'granted') {
    try { perm = await Notification.requestPermission(); } catch { throw fail('denied'); }
  }
  if (perm !== 'granted') throw fail('denied');

  // الـ service worker لازم يكون جاهز، ومش بنستنى للأبد
  let reg;
  try {
    if (!navigator.serviceWorker.controller) {
      try { await navigator.serviceWorker.register('/sw.js'); } catch {}
    }
    reg = await withTimeout(navigator.serviceWorker.ready, 15000, 'sw_timeout');
  } catch (e) { throw fail(e.code || 'sw_timeout'); }

  let info;
  try {
    const r = await withTimeout(fetch('/api/push', { credentials: 'same-origin' }), 15000, 'net');
    info = await r.json();
  } catch (e) { throw fail(e.code || 'net'); }
  if (!info || !info.publicKey) throw fail('no_key');

  let sub = await reg.pushManager.getSubscription();
  if (!sub) {
    try {
      sub = await withTimeout(reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlB64ToBytes(info.publicKey) }), 25000, 'subscribe_timeout');
    } catch (e) {
      throw fail(e.code || (e && e.name === 'NotAllowedError' ? 'denied' : 'subscribe_failed'), String((e && e.message) || ''));
    }
  }
  let res;
  try {
    res = await withTimeout(fetch('/api/push', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ subscription: sub.toJSON() }),
    }), 20000, 'net');
  } catch (e) { throw fail(e.code || 'net'); }
  if (!res.ok) {
    let why = '';
    try { why = (await res.json()).error || ''; } catch {}
    throw fail('server_rejected', `${res.status} ${why}`.trim());
  }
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

// تسجيل تلقائي من غير أي زرار: لو المتصفح سامح بالإشعارات خلاص، بنسجل الجهاز
// على السيرفر أول ما التطبيق يفتح أو بعد الدخول. لو لسه مش قرر، بنرجع 'ask'
// عشان الشاشة تعرض طلب واحد صغير، لأن المتصفح لازم أول إذن ييجي من دوسة.
export async function autoRegisterPush() {
  try {
    if (!pushSupported() || typeof Notification === 'undefined') return 'unsupported';
    if (Notification.permission === 'denied') return 'denied';
    if (Notification.permission !== 'granted') return 'ask';
    try { if (await serverSubscribed()) return 'already'; } catch {}
    await enableBackgroundPush();
    return 'registered';
  } catch (e) {
    return (e && e.code) || 'failed';
  }
}
