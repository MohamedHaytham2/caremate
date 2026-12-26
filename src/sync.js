// مزامنة بيانات التطبيق مع الحساب: كل المفاتيح caremate2:* بتتحفظ على السيرفر
// وبتتحمل تاني لما تسجل الدخول من جهاز تاني.
import { me } from './auth.js';

const PREFIX = 'caremate2:';
const OWNER = 'caremate2:owner';
const SYNC_AT = 'caremate2:syncAt';
// activeProfile وtextScale إعدادات الجهاز نفسه، مش بيانات طبية
const SKIP = new Set(['user', 'lang', 'theme', 'notified', 'owner', 'syncAt', 'activeProfile', 'textScale']);

export const owner = () => localStorage.getItem(OWNER) || '';
export const localUpdatedAt = () => Number(localStorage.getItem(SYNC_AT) || 0);

export function collect() {
  const out = {};
  for (const key of Object.keys(localStorage)) {
    if (!key.startsWith(PREFIX)) continue;
    const name = key.slice(PREFIX.length);
    if (SKIP.has(name)) continue;
    out[name] = localStorage.getItem(key);
  }
  return out;
}

export function clearData() {
  for (const key of Object.keys(localStorage)) {
    if (!key.startsWith(PREFIX)) continue;
    if (SKIP.has(key.slice(PREFIX.length))) continue;
    localStorage.removeItem(key);
  }
}

export function applyData(map) {
  clearData();
  for (const [name, value] of Object.entries(map || {})) {
    if (typeof value === 'string') localStorage.setItem(PREFIX + name, value);
  }
}

const legacyEmail = () => {
  try { return String(JSON.parse(localStorage.getItem('caremate2:user') || 'null')?.email || '').toLowerCase(); }
  catch { return ''; }
};

async function fetchRemote() {
  const res = await fetch('/api/data', { credentials: 'same-origin', cache: 'no-store' });
  if (res.status === 401) throw Object.assign(new Error('auth'), { code: 'auth' });
  if (!res.ok) throw new Error('server');
  return res.json();
}

export async function pushRemote(map = collect()) {
  const res = await fetch('/api/data', {
    method: 'PUT',
    credentials: 'same-origin',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ data: map }),
  });
  if (!res.ok) throw new Error('server');
  const { updatedAt } = await res.json();
  localStorage.setItem(SYNC_AT, String(updatedAt));
  return updatedAt;
}

// أول ما تسجل الدخول: نقرر ناخد بيانات السيرفر ولا نرفع اللي على الجهاز
export async function hydrate(user) {
  const local = collect();
  const localHas = Object.keys(local).length > 0;
  const sameOwner = owner() === user.id;
  const sameEmail = legacyEmail() === String(user.email || '').toLowerCase();

  let remote = { data: null, updatedAt: 0 };
  try { remote = await fetchRemote(); } catch (e) { if (e.code === 'auth') throw e; }

  if (remote.data) {
    if (sameOwner && localHas && localUpdatedAt() > remote.updatedAt) {
      await pushRemote(local);
      localStorage.setItem(OWNER, user.id);
      return 'pushed';
    }
    applyData(remote.data);
    localStorage.setItem(OWNER, user.id);
    localStorage.setItem(SYNC_AT, String(remote.updatedAt));
    return 'loaded';
  }

  // مفيش حاجة على السيرفر: نرفع بيانات الجهاز لو هي بتاعة الحساب ده
  if (localHas && (sameOwner || sameEmail)) {
    await pushRemote(local);
    localStorage.setItem(OWNER, user.id);
    return 'uploaded';
  }
  if (localHas) clearData();
  localStorage.setItem(OWNER, user.id);
  return 'empty';
}

// بيتشغل قبل ما التطبيق يرسم، عشان الشاشات تقرا البيانات الصح من أول لحظة
export async function bootstrap() {
  try {
    const user = await me();
    localStorage.setItem('caremate2:user', JSON.stringify(user));
    try { await hydrate(user); } catch {}
    return { state: 'in', user };
  } catch (e) {
    if (e.code === 'offline') {
      const cached = JSON.parse(localStorage.getItem('caremate2:user') || 'null');
      if (cached?.id) return { state: 'in', user: cached, offline: true };
      return { state: 'out', user: null, offline: true };
    }
    localStorage.removeItem('caremate2:user');
    localStorage.removeItem(OWNER);
    return { state: 'out', user: null };
  }
}
