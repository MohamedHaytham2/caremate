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

// لو مقدرناش نقرا بيانات الحساب، مش بنكتب فوقها. ده بيمنع إن جهاز جديد أو نسخة
// من غير مفتاح التشفير تمسح بيانات محفوظة.
let readBlocked = false;
export const isReadBlocked = () => readBlocked;

async function fetchRemote() {
  const res = await fetch('/api/data', { credentials: 'same-origin', cache: 'no-store' });
  if (res.status === 401) throw Object.assign(new Error('auth'), { code: 'auth' });
  if (res.status === 503) {
    const body = await res.json().catch(() => ({}));
    throw Object.assign(new Error(body.error || 'locked'), { code: body.error === 'locked' ? 'locked' : 'server' });
  }
  if (!res.ok) throw new Error('server');
  return res.json();
}

export async function pushRemote(map = collect()) {
  if (readBlocked) throw Object.assign(new Error('locked'), { code: 'locked' });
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
  let blocked = '';
  try { remote = await fetchRemote(); } catch (e) {
    if (e.code === 'auth') throw e;
    blocked = e.code === 'locked' ? 'locked' : 'server';
  }

  // مقدرناش نقرا من السيرفر: لا نرفع ولا نمسح حاجة، بنرجع ونقول للواجهة
  if (blocked) { readBlocked = true; return blocked; }
  readBlocked = false;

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

// تصحيح لمرة واحدة: القراءات القديمة اتخزنت بتوقيت UTC (بآخر Z)، فكانت بتظهر
// بساعتين فرق في الرحلة اليومية، والقراءة بعد نص الليل كانت بتتحسب على اليوم اللي قبله.
// بنحوّلها لتوقيت الجهاز مرة واحدة قبل ما التطبيق يرسم، والتحويل آمن لو اتكرر.
function localiseReadingTimes() {
  const KEYS = ['bp', 'sugar', 'temp', 'pulse', 'oxygen', 'resp'];
  const pad = (n) => String(n).padStart(2, '0');
  try {
    for (const key of Object.keys(localStorage)) {
      if (!key.startsWith(PREFIX)) continue;
      const name = key.slice(PREFIX.length).split(':').pop();
      if (!KEYS.includes(name)) continue;
      let list;
      try { list = JSON.parse(localStorage.getItem(key) || '[]'); } catch { continue; }
      if (!Array.isArray(list)) continue;
      let changed = false;
      const next = list.map((x) => {
        if (!x || typeof x !== 'object') return x;
        const at = String(x.at || '');
        if (!at.endsWith('Z')) return x;
        const d = new Date(at);
        if (Number.isNaN(d.getTime())) return x;
        changed = true;
        return { ...x, at: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}` };
      });
      if (changed) { try { localStorage.setItem(key, JSON.stringify(next)); } catch {} }
    }
  } catch {}
}

// بيتشغل قبل ما التطبيق يرسم، عشان الشاشات تقرا البيانات الصح من أول لحظة
export async function bootstrap() {
  try {
    const user = await me();
    localStorage.setItem('caremate2:user', JSON.stringify(user));
    let locked = false;
    try { await hydrate(user); } catch {}
    locked = readBlocked;
    // بعد ما بيانات الحساب تنزل على الجهاز، بنظبط أوقات القراءات القديمة قبل الرسم
    localiseReadingTimes();
    return { state: 'in', user, locked };
  } catch (e) {
    // خطأ سيرفر مؤقت (أو النت) مش معناه إن الجلسة انتهت: منقفلش على صاحب الحساب
    if (e.code === 'offline' || e.code === 'server' || e.code === 'store') {
      const cached = JSON.parse(localStorage.getItem('caremate2:user') || 'null');
      if (cached?.id) return { state: 'in', user: cached, offline: e.code === 'offline' };
      return { state: 'out', user: null, offline: e.code === 'offline' };
    }
    localStorage.removeItem('caremate2:user');
    localStorage.removeItem(OWNER);
    return { state: 'out', user: null };
  }
}
