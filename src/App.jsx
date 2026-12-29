import { tr, LANG, switchLang, fmtDate, roundNum } from './i18n.js';
import { Mail as MailIcon, Linkedin as LinkedinIcon, Instagram as InstagramIcon } from 'lucide-react';
import React, { useState, useEffect, useRef } from 'react';
import {
  Heart, Pill, Calendar, User, Home, Plus, Bell, ChevronLeft, ChevronRight,
  Check, Phone, Activity, Droplet, ShieldPlus, LogOut, Trash2, FileText, ClipboardList, Sparkles, Send,
  Thermometer, HeartPulse, Stethoscope, FlaskConical, Clock, X, ScanLine, ShieldCheck, AlertTriangle, MapPin,
} from 'lucide-react';
import { TEAL, Field, Top, BackBtn } from './ui.jsx';
import { getTheme, setTheme } from './theme.js';
import History, { byDate } from './History.jsx';
import Assistant from './Assistant.jsx';
import Symptoms from './Symptoms.jsx';
import Reports from './Reports.jsx';
import Labs from './Labs.jsx';
import Adherence from './Adherence.jsx';
import Releases, { VERSION } from './Releases.jsx';
import CarePlan, { planSummary, dueOn, isDone as planDone, today as planToday } from './CarePlan.jsx';
import Scan from './Scan.jsx';
import Interactions from './Interactions.jsx';
import Weekly from './Weekly.jsx';
import Doctor from './Doctor.jsx';
import DoctorAccess from './DoctorAccess.jsx';
import DoctorDesk, { DoctorInvite } from './DoctorDesk.jsx';
import Admin from './Admin.jsx';
import Security, { ResetPassword, NewCodes } from './Security.jsx';
import ImportReadings from './Import.jsx';
import { enableBackgroundPush, disableBackgroundPush, backgroundState, pushSupported, tickNow, serverSubscribed, autoRegisterPush } from './push.js';
import { playDoseChime } from './sound.js';
import ActivityLog from './Activity.jsx';
import { adminState } from './portal.js';
import Messages from './Messages.jsx';
import { myUnread, myConversations } from './messages.js';
import Journey from './Journey.jsx';
import Family from './Family.jsx';
import Vaccines from './Vaccines.jsx';
import Lifestyle from './Lifestyle.jsx';
import Library from './Library.jsx';
import Documents from './Documents.jsx';
import Trends from './Trends.jsx';
import { prefixFor, activeId, activeProfile, loadProfiles, setActive } from './family.js';
import SharedView from './SharedView.jsx';
import { localCheck } from './interactions-data.js';
import { adherenceFor, doseStatus, REASONS, todayStr } from './adherence.js';
import { signUp, logIn, logOut, deleteAccount, changeEmail, updateName } from './auth.js';
import { pushRemote, clearData } from './sync.js';

// كل مفتاح بيتحفظ في مساحة الفرد المعروض دلوقتي (صاحب الحساب أو فرد من العيلة)
// مسح كل حاجة محفوظة على الجهاز لحساب قديم: بيانات، خيوط، عدادات، نسخة المستخدم.
// بنسيب اللغة والمظهر بس عشان التطبيق مايتقلبش شكله.
function clearAccountCache(nextUser) {
  try {
    const keep = new Set(['caremate2:lang', 'caremate2:theme']);
    const doomed = [];
    for (let i = 0; i < localStorage.length; i += 1) {
      const k = localStorage.key(i);
      if (k && k.startsWith('caremate') && !keep.has(k)) doomed.push(k);
    }
    doomed.forEach((k) => localStorage.removeItem(k));
    if (nextUser) localStorage.setItem('caremate2:user', JSON.stringify(nextUser));
  } catch {}
}

function useLocal(key, initial) {
  const full = useRef(prefixFor() + key).current;
  const [v, setV] = useState(() => {
    try {
      const s = localStorage.getItem(full);
      return s ? JSON.parse(s) : initial;
    } catch { return initial; }
  });
  useEffect(() => {
    try { localStorage.setItem(full, JSON.stringify(v)); } catch {}
  }, [full, v]);
  return [v, setV];
}

// قراءة رقم من أي شكل: 118 أو "118/76" أو "37.4"
const num = (v) => {
  if (typeof v === 'number') return v;
  const m = String(v ?? '').match(/-?\d+(?:[.,]\d+)?/);
  return m ? Number(m[0].replace(',', '.')) : NaN;
};
const vals = (a) => (a || []).map((x) => num(typeof x === 'number' ? x : x.v)).filter((x) => Number.isFinite(x));
// آخر قيمة زي ما هي (الضغط بيتعرض 122/80 مش 122)
const rawLatest = (a) => {
  const l = (a || []).filter((x) => typeof x === 'number' || (x && x.v !== '' && x.v != null)).at(-1);
  if (l === undefined) return null;
  return typeof l === 'number' ? l : l.v;
};
const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const today = () => ymd(new Date());
const fmt12 = (t) => {
  const [h, m] = String(t || '').split(':').map(Number);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return '';
  return `${String(((h + 11) % 12) + 1).padStart(2, '0')}:${String(m).padStart(2, '0')} ${h >= 12 ? tr('PM', 'م') : tr('AM', 'ص')}`;
};

const Logo = ({ size = 64 }) => (
  <div style={{ width: size, height: size }} className="rounded-2xl bg-gradient-to-br from-teal-400 to-blue-800 flex items-center justify-center">
    <ShieldPlus className="text-white" style={{ width: size * 0.6, height: size * 0.6 }} />
  </div>
);

function Chart({ data, color = '#0d9488', min, max, pad = 10 }) {
  if (data.length < 2) return <p className="text-sm text-slate-400 py-8 text-center">{tr("Add two readings to see a trend.")}</p>;
  const W = 300, H = 110;
  const lo = min ?? Math.min(...data) - pad, hi = max ?? Math.max(...data) + pad;
  const pts = data.map((v, i) => [(i / (data.length - 1)) * W, H - ((v - lo) / (hi - lo)) * H]);
  const line = pts.map((p) => p.join(',')).join(' ');
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-28" preserveAspectRatio="none">
      <polygon points={`0,${H} ${line} ${W},${H}`} fill={color} opacity="0.12" />
      <polyline points={line} fill="none" stroke={color} strokeWidth="2.5" strokeLinejoin="round" />
      {pts.map((p, i) => <circle key={i} cx={p[0]} cy={p[1]} r="3.5" fill={color} />)}
    </svg>
  );
}

// تغيير إيميل الحساب: باسورد + إيميل جديد، والجلسة بتفضل شغالة بعد التغيير
function ChangeEmail({ current, onChanged, say }) {
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState('');
  const [pw, setPw] = useState('');
  const [busy, setBusy] = useState(false);
  if (!open) return (
    <div className="space-y-2">
      <p dir="ltr" className="break-all text-sm text-teal-700">{current}</p>
      <button onClick={() => setOpen(true)} className="w-full rounded-xl border border-teal-600 py-3 font-semibold text-teal-700">{tr('Change the email', 'غيّر الإيميل')}</button>
    </div>
  );
  return (
    <div className="space-y-2">
      <p className="text-xs text-slate-500">{tr('This is the email you log in with, and where the app reaches you. You stay signed in on this device after the change.', 'ده الإيميل اللي بتدخل بيه، واللي التطبيق بيوصلك عليه. وهتفضل داخل على الجهاز ده بعد التغيير.')}</p>
      <Field label={tr('New email', 'الإيميل الجديد')} value={email} onChange={(e) => setEmail(e.target.value)} type="email" />
      <Field label={tr('Your password', 'الباسورد بتاعك')} value={pw} onChange={(e) => setPw(e.target.value)} type="password" />
      <div className="grid grid-cols-2 gap-2">
        <button onClick={() => { setOpen(false); setEmail(''); setPw(''); }} className="rounded-xl bg-slate-100 py-2.5 text-sm font-semibold text-slate-600">{tr('Cancel', 'إلغاء')}</button>
        <button disabled={busy || !email || !pw} onClick={async () => {
          setBusy(true);
          try {
            const r = await changeEmail(pw, email.trim());
            onChanged(r.user.email);
            say(tr('Email changed.', 'الإيميل اتغيّر.'));
            setOpen(false); setEmail(''); setPw('');
          } catch (e) { say(e.message); }
          setBusy(false);
        }} className={`rounded-xl py-2.5 text-sm font-semibold text-white disabled:opacity-50 ${TEAL}`}>{busy ? tr('Saving…', 'بيتحفظ…') : tr('Save the email', 'احفظ الإيميل')}</button>
      </div>
    </div>
  );
}

// مسح الحساب نهائي: باسورد + تأكيد، وبعدها البيانات اللي على الجهاز بتتمسح كمان
function DeleteAccount({ say }) {
  const [open, setOpen] = useState(false);
  const [pw, setPw] = useState('');
  const [busy, setBusy] = useState(false);
  if (!open) return (
    <button onClick={() => setOpen(true)} className="w-full rounded-xl border border-red-300 bg-red-50 text-red-700 py-3 font-semibold">{tr('Delete my account', 'امسح حسابي')}</button>
  );
  return (
    <div className="space-y-2 rounded-xl border border-red-200 bg-red-50/60 p-3">
      <p className="text-xs text-red-800">{tr('This deletes the account and everything in it: records, family profiles, doctor consents, reminders and the change log. It cannot be undone.', 'ده بيمسح الحساب وكل اللي فيه: السجلات وملفات العيلة وموافقات الدكاترة والتنبيهات وسجل التغييرات. ومش ممكن الرجوع بعد كده.')}</p>
      <Field label={tr('Your password', 'الباسورد بتاعك')} value={pw} onChange={(e) => setPw(e.target.value)} type="password" />
      <div className="grid grid-cols-2 gap-2">
        <button onClick={() => { setOpen(false); setPw(''); }} className="rounded-xl bg-white py-2.5 text-sm font-semibold text-slate-600">{tr('Cancel', 'إلغاء')}</button>
        <button disabled={busy || !pw} onClick={async () => {
          if (!window.confirm(tr('Delete the account for good?', 'تمسح الحساب نهائي؟'))) return;
          setBusy(true);
          try {
            await deleteAccount(pw);
            Object.keys(localStorage).filter((k) => k.startsWith('caremate')).forEach((k) => localStorage.removeItem(k));
            window.location.reload();
          } catch (e) { say(e.message); setBusy(false); }
        }} className="rounded-xl bg-red-600 py-2.5 text-sm font-semibold text-white disabled:opacity-50">{busy ? tr('Deleting…', 'بيمسح…') : tr('Delete for good', 'امسح نهائي')}</button>
      </div>
    </div>
  );
}

export default function App({ session }) {
  const [user, setUser] = useLocal('user', session?.user || null);
  const [screen, setScreen] = useState(session?.state === 'in' ? 'home' : 'splash');
  const [msgTarget, setMsgTarget] = useState(() => {
    const q = new URLSearchParams(window.location.search);
    if (q.get('dm')) return { kind: 'dm', id: q.get('dm') };
    if (q.get('grp')) return { kind: 'group', id: q.get('grp') };
    if (q.get('messages')) return { kind: 'list' };
    return null;
  });
  const [meds, setMeds] = useLocal('meds', []);
  const [bp, setBp] = useLocal('bp', []);
  const [sugar, setSugar] = useLocal('sugar', []);
  const [temp, setTemp] = useLocal('temp', []);
  const [pulse, setPulse] = useLocal('pulse', []);
  const [oxygen, setOxygen] = useLocal('oxygen', []);
  const [resp, setResp] = useLocal('resp', []);
  const [vaccines, setVaccines] = useLocal('vaccines', []);
  const [life, setLife] = useLocal('life', {});
  const [documents, setDocuments] = useLocal('documents', []);
  const [sosLog, setSosLog] = useLocal('sosLog', []);
  const [lifeGoals, setLifeGoals] = useLocal('lifeGoals', { water: 2000, steps: 8000, activity: 30, sleep: 7 });
  const [appts, setAppts] = useLocal('appts', []);
  const [contacts, setContacts] = useLocal('contacts', []);
  const [symptoms, setSymptoms] = useLocal('symptoms', []);
  const [labs, setLabs] = useLocal('labs', []);
  const [plan, setPlan] = useLocal('plan', []);
  const [toast, setToast] = useState('');
  const [auth, setAuth] = useState({ name: '', email: '', password: '', confirm: '' });
  const [busyAuth, setBusyAuth] = useState(false);
  const [tab, setTab] = useState('Upcoming');
  const [medTab, setMedTab] = useState('All');
  const [date, setDate] = useState(today());
  const [form, setForm] = useState({});
  const [profile, setProfile] = useLocal('profile', {});
  const [page, setPage] = useState('');
  const [rx, setRx] = useLocal('rx', []);
  const [chat, setChat] = useLocal('chat', []);
  const [interactions, setInteractions] = useLocal('interactions', null);
  const [weeklies, setWeeklies] = useLocal('weeklies', []);
  // تذكيرات القياس: نفس فكرة تذكير الدوا، بس للضغط والسكر والوزن
  const [checks, setChecks] = useLocal('checks', []);
  const [checkLog, setCheckLog] = useLocal('checkLog', {});
  const [cKind, setCKind] = useState('bp');
  const [cTime, setCTime] = useState('08:00');
  const [checkins, setCheckins] = useLocal('checkins', {});
  const [ask, setAsk] = useState('');
  const [question, setQuestion] = useState('');
  const [skipFor, setSkipFor] = useState(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [unread, setUnread] = useState(0);
  const [banner, setBanner] = useState(null);
  const [pushErr, setPushErr] = useState('');

  const unreadRef = useRef(0);
  const [bgPush, setBgPush] = useState('off');
  const [srvSub, setSrvSub] = useState(null);
  useEffect(() => { backgroundState().then(setBgPush).catch(() => setBgPush('off')); }, []);
  useEffect(() => { serverSubscribed().then(setSrvSub).catch(() => setSrvSub(false)); }, [screen]);
  // أول ما التطبيق يفتح: فحص فوري للجرعات المستحقة، عشان أي جرعة فاتت توصل بدل ما تستنى الفحص الدوري
  useEffect(() => { if (screen !== 'splash') tickNow(); }, [screen]);

  // جاية من زرار "خدتها" في الإشعار: بنعلّم الجرعة إنها اتاخدت
  useEffect(() => {
    const taken = new URLSearchParams(window.location.search).get('taken');
    if (!taken) return;
    setMeds((cur) => cur.map((m) => (String(m.id) === taken ? { ...m, done: { ...(m.done || {}), [today()]: true } } : m)));
    window.history.replaceState({}, '', window.location.pathname);
  }, []);

  // زرار "خدتها" والتطبيق مفتوح: السيرفس ووركر بيبعت رسالة بدل ما يفتح نافذة جديدة
  useEffect(() => {
    const onMsg = (e) => {
      const d = e.data || {};
      if (d.type !== 'taken' || !d.medId) return;
      setMeds((cur) => cur.map((m) => (String(m.id) === String(d.medId) ? { ...m, done: { ...(m.done || {}), [today()]: true } } : m)));
    };
    if (!('serviceWorker' in navigator)) return;
    navigator.serviceWorker.addEventListener('message', onMsg);
    return () => navigator.serviceWorker.removeEventListener('message', onMsg);
  }, []);

  // الجلسة على السيرفر هي المصدر الوحيد لهوية الحساب على الجهاز ده.
  // لو الكاش بيقول حساب تاني، بنمسحه ونعيد التحميل بحساب الجلسة.
  useEffect(() => {
    if (session?.state !== 'in' || !session.user) return;
    const sid = session.user.id;
    if (user && user.id && user.id !== sid) {
      clearAccountCache(session.user);
      window.location.replace('/');
      return;
    }
    if (!user || !user.id) setUser(session.user);
  }, [session?.state, session?.user?.id]);

  // تسجيل الإشعارات تلقائي: أول ما الحساب يبقى داخل، لو الإذن متسمح بيه من قبل
  // بنسجل الجهاز من غير أي زرار. ولو لسه مش قرر، بنعرض طلب واحد صغير فوق.
  const [pushAsk, setPushAsk] = useState(null);
  useEffect(() => {
    if (session?.state !== 'in') return;
    let alive = true;
    autoRegisterPush().then((r) => { if (alive) { setPushAsk(r === 'ask' ? 'ask' : null); if (r === 'registered') setSrvSub(true); } });
    return () => { alive = false; };
  }, [session?.state, session?.user?.id]);

  // هل الحساب ده مسؤول التطبيق؟ بنسأل مرة واحدة بعد الدخول
  useEffect(() => {
    if (session?.state !== 'in') return;
    adminState().then((d) => setIsAdmin(!!d.admin)).catch(() => setIsAdmin(false));
  }, [session?.state]);
  // فتح المحادثة اللي جالها إشعار (لينك أو رسالة من الـ service worker)
  useEffect(() => {
    if (session?.state !== 'in') return;
    if (msgTarget) { try { window.history.pushState({ cm: true, screen: 'messages' }, ''); } catch {} setScreen('messages'); }
  }, [session?.state, msgTarget]);
  useEffect(() => {
    const sw = navigator.serviceWorker;
    if (!sw) return;
    const onMsg = (e) => {
      const d = e.data || {};
      if (d.type !== 'navigate' || !d.url) return;
      try {
        const q = new URL(d.url, location.origin).searchParams;
        if (q.get('dm')) setMsgTarget({ kind: 'dm', id: q.get('dm') });
        else if (q.get('grp')) setMsgTarget({ kind: 'group', id: q.get('grp') });
        else setMsgTarget({ kind: 'list' });
        try { window.history.pushState({ cm: true, screen: 'messages' }, ''); } catch {}
        setScreen('messages');
      } catch {}
    };
    sw.addEventListener('message', onMsg);
    return () => sw.removeEventListener('message', onMsg);
  }, []);

  // زرار الرجوع بتاع أندرويد (والسحب من الحرف): بيرجع شاشة لورا، ومابيقفلش التطبيق
  useEffect(() => {
    try { window.history.replaceState({ cm: true, screen }, ''); } catch {}
  }, []);
  // أول ما يدخل، بنخلي الرئيسية هي أول خطوة في التاريخ، فالرجوع من الرئيسية
  // بيقفل التطبيق بدل ما يرجّعه لشاشة البداية
  useEffect(() => {
    if (session?.state !== 'in') return;
    try {
      const st = window.history.state || {};
      if (!st.cm || st.screen === 'splash') window.history.replaceState({ cm: true, screen: 'home' }, '');
    } catch {}
  }, [session?.state]);
  useEffect(() => {
    const onPop = (e) => {
      const st = e.state || {};
      const signedIn = session?.state === 'in';
      if (st.cm && st.screen && !(signedIn && st.screen === 'splash')) { setScreen(st.screen); if (st.screen !== 'info') setPage(''); }
      else setScreen(signedIn ? 'home' : 'splash');
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, [session?.state]);

  // نغمة الرسائل: لما عدد غير المقروء يزيد والتطبيق مفتوح
  useEffect(() => {
    if (session?.state !== 'in') return;
    let stop = false;
    const tick = async () => {
      if (stop) return;
      const n = await myUnread().catch(() => null);
      if (n === null || stop) return;
      // المقارنة بره الـ updater: الـ updater بيتنفذ بعد كده، فالمتغير بيفضل غلط
      const prev = unreadRef.current;
      unreadRef.current = n;
      setUnread(n);
      if (n > prev) {
        try { playDoseChime(); } catch {}
        try {
          const d = await myConversations();
          const top = (d.conversations || []).find((c) => c.unread > 0);
          if (top) {
            setBanner({
              name: top.with?.name || top.with?.email || tr('Message', 'رسالة'),
              text: top.last?.text || tr('Voice message', 'رسالة صوتية'),
              target: { kind: 'dm', id: top.with?.id },
            });
            setTimeout(() => setBanner(null), 8000);
          }
        } catch {}
      }
    };
    const id = setInterval(tick, 20000);
    return () => { stop = true; clearInterval(id); };
  }, [session?.state]);

  // عدد رسائل الإدارة اللي لسه ماتقريتش
  useEffect(() => {
    if (session?.state !== 'in') return;
    myUnread().then(setUnread).catch(() => {});
  }, [screen, session?.state]);

  // إشعارات الأدوية: الميعاد، وبعد كده تنبيه متأخر كل نص ساعة لحد ما تتاخد الجرعة
  const [perm, setPerm] = useState(() => (window.Notification ? Notification.permission : 'unsupported'));
  useEffect(() => {
    if (perm !== 'granted') return;
    const check = async () => {
      const now = new Date(), day = today(), mins = now.getHours() * 60 + now.getMinutes();
      let sent = {};
      try { sent = JSON.parse(localStorage.getItem('caremate2:notified')) || {}; } catch {}
      let changed = false;
      let fired = false;
      for (const m of meds) {
        if (!m.time || !m.id) continue;
        if (m.freq === 'As needed') continue;
        if (m.freq === 'Weekly' && new Date(Number(m.id)).getDay() !== now.getDay()) continue;
        if (m.done && m.done[day]) continue;
        const [h, min] = String(m.time).split(':').map(Number);
        const late = mins - (h * 60 + min);
        if (late < 0 || late > 12 * 60) continue;
        const overdue = late >= 30;
        const key = `${m.id}@${m.time}`;
        const last = Number(sent[key] || 0);
        if (last && now.getTime() - last < (overdue ? 30 * 60 * 1000 : 24 * 60 * 60 * 1000)) continue;
        sent[key] = now.getTime();
        changed = true;
        const hours = Math.floor(late / 60), minsLeft = late % 60;
        const howLate = hours ? `${hours} ${tr('h', 'س')} ${minsLeft} ${tr('m', 'د')}` : `${minsLeft} ${tr('m', 'د')}`;
        const title = overdue
          ? `${tr('Overdue dose', 'جرعة متأخرة')}: ${m.name}`
          : `${tr('Medicine time', 'ميعاد الدوا')}: ${m.name}`;
        const options = {
          body: overdue ? `${m.dosage} · ${tr('late by', 'متأخرة')} ${howLate}` : `${m.dosage} · ${fmt12(m.time)}`,
          icon: '/icons/icon-192.png',
          badge: '/icons/icon-192.png',
          tag: `dose-${m.id}`,
          renotify: true,
          requireInteraction: overdue,
          silent: false,
          vibrate: [300, 120, 300],
          dir: 'rtl',
          data: { medId: String(m.id), day },
          actions: [{ action: 'taken', title: tr('I took it', 'خدتها') }],
        };
        try {
          const reg = await navigator.serviceWorker?.getRegistration();
          if (reg) await reg.showNotification(title, options); else new Notification(title, options);
          fired = true;
        } catch {}
      }
      if (changed) { try { localStorage.setItem('caremate2:notified', JSON.stringify(sent)); } catch {} }
      if (fired) playDoseChime();
    };
    check();
    const timer = setInterval(check, 60 * 1000);
    return () => clearInterval(timer);
  }, [meds, perm]);
  const enableNotifications = async () => setPerm(await Notification.requestPermission());
  const calendarLink = (m) => {
    const start = `${today().replaceAll('-', '')}T${m.time.replace(':', '')}00`;
    const q = new URLSearchParams({ action: 'TEMPLATE', text: `${tr('Medicine time', 'ميعاد الدوا')}: ${m.name}`, details: m.dosage, dates: `${start}/${start}`, recur: `RRULE:FREQ=${m.freq === 'Weekly' ? 'WEEKLY' : 'DAILY'}` });
    return `https://calendar.google.com/calendar/render?${q}`;
  };

  const backup = () => {
    const data = Object.fromEntries(Object.keys(localStorage).filter((k) => k.startsWith('caremate2:') && k !== 'caremate2:notified').map((k) => [k, localStorage.getItem(k)]));
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(data)], { type: 'application/json' }));
    a.download = `caremate-backup-${today()}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  const restore = async (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    try {
      const lists = ['chat', 'meds', 'bp', 'sugar', 'temp', 'pulse', 'appts', 'contacts', 'rx'];
      const entries = Object.entries(JSON.parse(await file.text()));
      const valid = entries.length && entries.every(([k, v]) => {
        if (!k.startsWith('caremate2:')) return false;
        const name = k.slice(10);
        if (name === 'lang' || name === 'theme') return true;
        const value = JSON.parse(v);
        return !lists.includes(name) || Array.isArray(value);
      });
      if (!valid) throw new Error();
      if (!window.confirm(tr('Replace the data on this device with the backup?', 'تستبدل بيانات الجهاز ده بالنسخة الاحتياطية؟'))) return;
      entries.forEach(([k, v]) => localStorage.setItem(k, v));
      window.location.reload();
    } catch { say(tr('This is not a valid backup file.', 'ده مش ملف نسخة احتياطية سليم.')); }
  };

  const [bigText, setBigText] = useState(() => localStorage.getItem('caremate2:textScale') === 'big');
  useEffect(() => {
    document.documentElement.style.fontSize = bigText ? '19px' : '';
    try { localStorage.setItem('caremate2:textScale', bigText ? 'big' : 'normal'); } catch {}
  }, [bigText]);
  const [theme, setThemeState] = useState(getTheme);
  const chooseTheme = (t) => { setTheme(t); setThemeState(t); };

  const say = (m) => { setToast(tr(m)); setTimeout(() => setToast(''), 2200); };
  // كل شاشة بتبقى خطوة في تاريخ المتصفح، فزرار الرجوع في أندرويد بيرجع خطوة
  // جوه التطبيق بدل ما يقفله
  const go = (s) => {
    setForm({});
    try { window.history.pushState({ cm: true, screen: s }, ''); } catch {}
    setScreen(s);
  };
  const back = () => {
    try {
      if (window.history.state && window.history.state.cm) { window.history.back(); return; }
    } catch {}
    setScreen('home');
  };
  const isDone = (m, d = today()) => !!m.done[d];
  const toggle = (id, d) => setMeds(meds.map((m) => m.id === id ? { ...m, done: { ...m.done, [d]: !m.done[d] } } : m));
  // تسجيل الجرعة: اتاخدت / اتأجلت / مترفضة (مع سبب)
  const logDose = (m, day, status, reason) => {
    if (!m) return;
    if (status === 'skipped' && !reason) { setSkipFor({ id: m.id, day }); return; }
    const now = new Date();
    const at = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    setMeds((cur) => cur.map((x) => (x.id !== m.id ? x : {
      ...x,
      log: { ...(x.log || {}), [day]: { status, at, reason: reason || '' } },
      done: { ...(x.done || {}), [day]: status === 'taken' },
      ...(status === 'taken' && x.left != null && x.left !== ''
        ? { left: Math.max(0, (Number(x.left) || 0) - (Number(x.perDose) || 1)) }
        : {}),
    })));
    say(status === 'taken' ? 'Marked as taken' : status === 'snoozed' ? 'Snoozed for later' : 'Skipped and saved');
  };
  const sorted = [...meds].sort((a, b) => String(a.time || '').localeCompare(String(b.time || '')));

  // كمية الدوا في العلبة: كام وحدة باقية وكام يوم تكفي، لو المستخدم كتب الكمية
  const dosesPerDay = (m) => (m.freq === 'Daily' ? 1 : m.freq === 'Weekly' ? 1 / 7 : 0);
  const supply = (m) => {
    if (!m || m.left === '' || m.left == null) return null;
    const left = Number(m.left);
    if (!Number.isFinite(left)) return null;
    const per = Number(m.perDose) || 1;
    const d = dosesPerDay(m);
    const days = d > 0 ? Math.floor(left / per / d) : null;
    return { left, days, low: days != null && days <= 5, empty: left < per };
  };
  const refill = (m) => {
    const raw = window.prompt(tr('How many did you add?', 'جبت كام وحدة؟'), '30');
    if (raw == null) return;
    const n = Number(raw);
    if (!Number.isFinite(n) || n <= 0) return say(tr('Enter a number.', 'اكتب رقم.'));
    setMeds((cur) => cur.map((x) => (x.id === m.id ? { ...x, left: (Number(x.left) || 0) + n } : x)));
    say(tr('Supply updated', 'اتحدثت الكمية'));
  };

  // نسخة التقرير اللي بتتبعت للدكتور: بيانات للقراءة بس، من غير صور ولا ملفات
  const buildSnapshot = () => ({
    generatedAt: new Date().toISOString(),
    patient: {
      name: user?.name || '', blood: profile.blood || '', conditions: profile.conditions || '',
      allergies: profile.allergies || '', weight: profile.weight || '', height: profile.height || '',
    },
    meds: sorted.map((m) => ({ name: m.name, dosage: m.dosage, note: m.note || '', freq: m.freq, time: m.time })),
    vitals: { bp: bp.slice(-10), sugar: sugar.slice(-10), temp: temp.slice(-10), pulse: pulse.slice(-10), oxygen: oxygen.slice(-10), resp: resp.slice(-10) },
    symptoms: [...symptoms].sort((a, b) => `${a.date} ${a.time || ''}`.localeCompare(`${b.date} ${b.time || ''}`)).slice(-10)
      .map((x) => ({ date: x.date, symptom: x.symptom, label: x.symptom === 'other' ? x.name : '', severity: x.severity, regions: x.regions || [], notes: x.notes || '' })),
    labs: labs.slice(-10).map((l) => ({ kind: l.kind, name: l.name, value: l.value, unit: l.unit || '', refLow: l.refLow ?? '', refHigh: l.refHigh ?? '', date: l.date })),
    plan: plan.slice(0, 20).map((i) => ({ title: i.title, kind: i.kind, due: i.due, repeat: i.repeat, doneToday: planDone(i) })),
    appts: appts.slice(0, 10).map((a) => ({ doctor: a.doctor, spec: a.spec, date: a.date, time: a.time, place: a.place || '' })),
  });

  const signIn = async (e, signup) => {
    e.preventDefault();
    if (busyAuth) return;
    if (!auth.email || !auth.password) return say('Enter your email and password.');
    if (signup && !auth.name) return say('Enter your name.');
    if (signup && auth.password !== auth.confirm) return say('Passwords do not match.');
    setBusyAuth(true);
    try {
      if (signup) {
        const made = await signUp(auth.name, auth.email, auth.password);
        if (made && made.codes) localStorage.setItem('caremate2ui:newCodes', JSON.stringify(made.codes));
      } else await logIn(auth.email, auth.password);
      // حساب جديد على نفس الجهاز: بنمسح كل كاش الحساب القديم قبل التحميل،
      // وإلا بيانات الحساب السابق تفضل معروضة على الحساب الجديد
      clearAccountCache();
      window.location.reload();
    } catch (err) {
      say(err.message);
      setBusyAuth(false);
    }
  };

  const signOut = async () => {
    if (!window.confirm(tr('Log out of this account? Your data stays saved in the account.', 'تسجل الخروج من الحساب ده؟ بياناتك محفوظة في الحساب.'))) return;
    try { await pushRemote(); } catch {}
    // الجهاز بيتشال من إشعارات الحساب ده، وإلا الحساب القديم يفضل يبعتله
    try { await fetch('/api/push', { method: 'DELETE', credentials: 'same-origin' }); } catch {}
    try { await logOut(); } catch {}
    clearData();
    clearAccountCache();
    window.location.reload();
  };

  // كل تعديل بيتحفظ على الحساب بعد شوية ثواني
  const syncTimer = useRef(null);
  useEffect(() => {
    if (session?.state !== 'in') return;
    if (syncTimer.current) clearTimeout(syncTimer.current);
    syncTimer.current = setTimeout(() => { pushRemote().catch(() => {}); }, 1500);
    return () => clearTimeout(syncTimer.current);
  }, [meds, bp, sugar, temp, pulse, oxygen, resp, appts, contacts, symptoms, labs, plan, profile, rx, chat, vaccines, life, lifeGoals, documents, sosLog, interactions, checkins, session?.state]);

  useEffect(() => {
    const online = () => { pushRemote().catch(() => {}); };
    window.addEventListener('online', online);
    return () => window.removeEventListener('online', online);
  }, []);

  // اللي بيتبعت للذكاء الاصطناعي: من غير الاسم أو الإيميل أو التليفون أو الصور
  const record = {
    today: today(),
    now: new Date().toString(),
    appLanguage: tr('English', 'Egyptian Arabic'),
    history: Object.fromEntries(['blood', 'conditions', 'allergies', 'surgeries', 'family', 'notes'].map((k) => [k, profile[k] || ''])),
    medications: meds.map(({ name, dosage, note, freq, time }) => ({ name, dosage, note, freq, time })),
    goals: { systolic: profile.bpGoal || '', sugar: profile.sugarGoal || '' },
    appointments: appts.filter((a) => a.date >= today()).map(({ doctor, spec, date, time, place }) => ({ doctor, spec, date, time, place })),
    prescriptions: byDate(rx).slice(0, 10).map(({ date, doctor, diagnosis, text, found }) => ({ date, doctor, diagnosis, text, medicines: found?.map((m) => `${m.name} ${m.dosage} ${m.instructions}`) })),
    systolicReadings: vals(bp),
    sugarReadings: vals(sugar),
    temperatureReadings: vals(temp),
    pulseReadings: vals(pulse),
    carePlan: (() => { const s = planSummary(plan); return { todayDone: s.todayDone, todayTotal: s.todayItems.length, weekPct: s.weekPct, overdue: s.overdue.map((i) => i.title), upcoming: s.upcoming.slice(0, 5).map((i) => `${i.due} ${i.title}`) }; })(),
    labResults: labs.filter((l) => l.kind !== 'imaging').slice(-20).map(({ name, value, unit, refLow, refHigh, date }) => ({ name, value, unit, refLow, refHigh, date })),
    scans: labs.filter((l) => l.kind === 'imaging').slice(-10).map(({ name, date, place, notes }) => ({ name, date, place, notes })),
    adherence: (() => { const a = adherenceFor(meds, todayStr().slice(0, 8) + '01', todayStr()); return { thisMonthPct: a.pct, perMedication: a.per.map((p) => ({ name: p.name, pct: p.pct, missed: p.missed, skipped: p.skipped })) }; })(),
    recentSymptoms: [...symptoms].sort((a, b) => `${b.date} ${b.time || ''}`.localeCompare(`${a.date} ${a.time || ''}`)).slice(0, 10).map(({ date, time, symptom, name, severity, regions, duration, durationUnit, notes }) => ({ date, time, symptom: symptom === 'other' ? name : symptom, severity, regions, duration: duration === '' ? null : `${duration} ${durationUnit}`, notes })),
  };
  // استيراد قراءات من ملف جهاز: بنضيف الجديد بس، ومن غير تكرار
  const importReadings = (grouped) => {
    let added = 0;
    const stamp = () => `${today()} ${String(new Date().getHours()).padStart(2, '0')}:${String(new Date().getMinutes()).padStart(2, '0')}`;
    const merge = (arr, items) => {
      const out = [...(arr || [])];
      for (const it of items || []) {
        if (out.some((x) => String(x.at || x.date || '').slice(0, 10) === it.date && String(x.v) === String(it.value))) continue;
        out.push({ v: roundNum(it.value, 2), at: `${it.date} 00:00`, date: it.date, imported: true });
        added += 1;
      }
      return out.slice(-400);
    };
    if (grouped.bp) setBp(merge(bp, grouped.bp));
    if (grouped.sugar) setSugar(merge(sugar, grouped.sugar));
    if (grouped.temp) setTemp(merge(temp, grouped.temp));
    if (grouped.pulse) setPulse(merge(pulse, grouped.pulse));
    if (grouped.oxygen) setOxygen(merge(oxygen, grouped.oxygen));
    if (grouped.resp) setResp(merge(resp, grouped.resp));
    if (grouped.weight || grouped.steps) {
      setLife((cur) => {
        const next = { ...(cur || {}) };
        for (const it of grouped.weight || []) { next[it.date] = { ...(next[it.date] || {}), weight: roundNum(it.value, 1) }; added += 1; }
        for (const it of grouped.steps || []) { next[it.date] = { ...(next[it.date] || {}), steps: it.value }; added += 1; }
        return next;
      });
    }
    return added;
  };

  const addFromRx = (found) => setMeds((cur) => [...cur, ...found.map((m, i) => ({ id: Date.now() + i, name: m.name.trim(), dosage: m.dosage || '1 Tablet', note: m.instructions || '', freq: 'Daily', time: m.time, done: {} }))]);

  const nav = [['home', Home, 'Home'], ['meds', Pill, 'Medications'], ['metrics', FileText, 'Reports'], ['profile', User, 'Profile']];
  const showNav = ['home', 'meds', 'metrics', 'profile'].includes(screen);

  // رابط الدكتور: صفحة قراءة بس، من غير تسجيل دخول
  const shareToken = new URLSearchParams(window.location.search).get('s');
  if (shareToken) return <SharedView token={shareToken} />;

  // دعوة دكتور: صفحة إنشاء حساب الدكتور من غير تسجيل دخول
  const inviteToken = new URLSearchParams(window.location.search).get('d');
  if (inviteToken) return <DoctorInvite token={inviteToken} />;

  // حساب الدكتور بيفتح داشبورد المرضى بدل شاشات المريض
  const doctorSignOut = async () => {
    try { await logOut(); } catch {}
    localStorage.removeItem('caremate2:user');
    localStorage.removeItem('caremate2:owner');
    window.location.reload();
  };
  if (session?.state === 'in' && user?.role === 'doctor') return <DoctorDesk user={user} onLogout={doctorSignOut} />;

  // كودات الاسترجاع بتظهر مرة واحدة بعد إنشاء الحساب
  const pendingCodes = (() => { try { return JSON.parse(localStorage.getItem('caremate2ui:newCodes') || 'null'); } catch { return null; } })();
  if (pendingCodes && session?.state === 'in') {
    return <NewCodes codes={pendingCodes} onDone={() => { localStorage.removeItem('caremate2ui:newCodes'); window.location.reload(); }} />;
  }

  let body = null;

  if (screen === 'reset') body = <ResetPassword onBack={back} onDone={() => window.location.reload()} />;

  if (screen === 'splash') body = (
    <div className="flex min-h-[calc(100dvh-2.25rem)] flex-col items-center justify-center px-8 text-center bg-gradient-to-b from-teal-50 to-white">
      <button onClick={switchLang} className="absolute top-4 end-4 rounded-full bg-white px-4 py-1.5 text-sm shadow-sm">{tr('العربية', 'English')}</button>
      <Logo size={120} />
      <h1 className="mt-6 text-4xl font-bold"><span className="text-blue-900">Care</span><span className="text-teal-500">Mate</span></h1>
      <p className="text-slate-500 mt-1">{tr("Your Health Companion")}</p>
      <p className="mt-12 text-2xl font-semibold text-slate-800">{tr("Your Health,")}<br /><span className="text-teal-600">{tr("Our Priority")}</span></p>
      <p className="mt-2 text-slate-500 text-sm">{tr("Care for yourself and your loved ones with ease.")}</p>
      <button onClick={() => go('login')} className={`mt-10 w-full max-w-xs rounded-xl py-3 font-semibold ${TEAL}`}>{tr("Get Started")}</button>
    </div>
  );

  if (screen === 'login' || screen === 'signup') {
    const su = screen === 'signup';
    body = (
      <div className="min-h-[calc(100dvh-2.25rem)] px-6 md:px-32 lg:px-60 pt-10 bg-gradient-to-b from-teal-50 to-white">
        {su && <BackBtn onClick={() => go('login')} />}
        {!su && <div className="flex flex-col items-center mb-6"><Logo /><h1 className="mt-3 text-3xl font-bold"><span className="text-blue-900">Care</span><span className="text-teal-500">Mate</span></h1></div>}
        <h2 className="text-2xl font-semibold text-slate-800 mb-1">{tr(su ? 'Create Account' : 'Welcome back')}</h2>
        <p className="text-slate-500 text-sm mb-5">{tr(su ? "Let's create your account" : 'Please log in to your account')}</p>
        <form onSubmit={(e) => signIn(e, su)} className="space-y-3">
          {su && <Field label="Full name" autoComplete="name" value={auth.name} onChange={(e) => setAuth({ ...auth, name: e.target.value })} />}
          <Field label="Email" type="email" inputMode="email" autoComplete="email" value={auth.email} onChange={(e) => setAuth({ ...auth, email: e.target.value })} />
          <Field label="Password" type="password" autoComplete={su ? 'new-password' : 'current-password'} value={auth.password} onChange={(e) => setAuth({ ...auth, password: e.target.value })} />
          {su && <p className="-mt-1 text-xs text-slate-500">{tr('8 characters or more.', '٨ حروف أو أكثر.')}</p>}
          {su && <Field label="Confirm password" type="password" autoComplete="new-password" value={auth.confirm} onChange={(e) => setAuth({ ...auth, confirm: e.target.value })} />}
          {su && <label className="flex gap-2 text-sm text-slate-600"><input type="checkbox" required /> {tr("I agree to the Terms & Conditions and Privacy Policy")}</label>}
          <button disabled={busyAuth} className={`w-full rounded-xl py-3 font-semibold disabled:opacity-60 ${TEAL}`}>{tr(busyAuth ? 'Please wait...' : su ? 'Sign Up' : 'Log in')}</button>
        </form>
        {!su && <button onClick={() => go('reset')} className="mt-3 w-full text-center text-sm font-semibold text-teal-700">{tr('Forgot your password?', 'نسيت الباسورد؟')}</button>}
        <p className="text-center mt-6 text-sm text-slate-600">
          {tr(su ? 'Already have an account?' : "Don't have an account?")}{' '}
          <button onClick={() => go(su ? 'login' : 'signup')} className="text-teal-600 font-semibold">{tr(su ? 'Log in' : 'Sign up')}</button>
        </p>
      </div>
    );
  }

  if (screen === 'home') {
    const next = sorted.filter((m) => !isDone(m));
    const doneCount = meds.length - next.length;
    const hr = new Date().getHours(), greet = hr < 12 ? 'Good morning' : hr < 18 ? 'Good afternoon' : 'Good evening';
    const viewing = activeProfile();
    body = (
      <div className="pb-28 md:grid md:grid-cols-2 md:items-start md:content-start">
        <div className="md:col-span-2 flex items-center justify-between px-5 pt-7">
          <div>
            <p className="text-sm text-slate-500">{tr(greet)}{tr(',', '،')}</p>
            <p className="text-2xl font-bold text-slate-800">{viewing?.name || user?.name} 👋</p>
            {viewing && (
              <button onClick={() => { setActive('me'); window.location.reload(); }} className="mt-1 inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-bold text-amber-800 ring-1 ring-amber-200">
                {tr('Family file', 'ملف عائلي')}: {viewing.name} · {tr('back to me', 'ارجع لملفي')}
              </button>
            )}
          </div>
          <button onClick={() => go('reminders')} aria-label={tr('Reminders')} className="relative p-2 rounded-full bg-white shadow-sm">
            <Bell className="w-5 h-5" />{next.length > 0 && <span className="absolute top-1 right-1 w-2 h-2 bg-red-500 rounded-full" />}
          </button>
        </div>
        {session?.offline && <p className="md:col-span-2 mx-5 mt-3 rounded-xl bg-amber-50 p-2 text-xs text-amber-800">{tr('No internet: changes are saved on this device and sync when you are back online.', 'مفيش إنترنت: التغييرات محفوظة على الجهاز وهتتزامن لما النت يرجع.')}</p>}
        {pushAsk === 'ask' && session?.state === 'in' && (
          <div className="md:col-span-2 mx-5 mt-3 rounded-xl bg-teal-50 p-3 ring-1 ring-teal-200">
            <p className="text-sm font-semibold text-teal-900" dir="auto">{tr('Turn on notifications so your medicine and messages reach you with the app closed.', 'شغّل الإشعارات عشان الدوا والرسايل توصلك والتطبيق مقفول.')}</p>
            <div className="mt-2 flex gap-2">
              <button onClick={async () => { try { await enableBackgroundPush(); setPushAsk(null); setSrvSub(true); say(tr('Notifications are on.', 'الإشعارات اتشغلت.')); } catch { setPushAsk(null); } }} className="rounded-xl bg-teal-600 px-4 py-2 text-sm font-semibold text-white">{tr('Turn on', 'شغّلها')}</button>
              <button onClick={() => setPushAsk(null)} className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-600">{tr('Not now', 'مش دلوقتي')}</button>
            </div>
          </div>
        )}
        {session?.locked && <p className="md:col-span-2 mx-5 mt-3 rounded-xl bg-rose-50 p-2 text-xs text-rose-800">{tr('Your account data could not be read from the server, so nothing is being saved right now - this protects what is already stored. Try again in a few minutes.', 'مش قادرين نقرا بيانات حسابك من السيرفر، فمفيش حاجة بتتحفظ دلوقتي - ده عشان منضيّعش اللي متخزن. جرّب تاني بعد شوية.')}</p>}
        <form onSubmit={(e) => { e.preventDefault(); setQuestion(ask.trim()); setAsk(''); go('assistant'); }} className="md:col-span-2 mx-5 mt-5 rounded-3xl border border-teal-100 bg-gradient-to-b from-teal-50 to-white p-4 shadow-sm">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-teal-600 text-white"><Sparkles className="w-5 h-5" /></span>
            <div>
              <p className="font-bold text-slate-800">{tr('AI Assistant')}</p>
              <p className="text-xs text-slate-500">{tr('How can I help you today?', 'أقدر أساعدك في إيه النهارده؟')}</p>
            </div>
          </div>
          <div className="mt-4 flex items-center gap-2 rounded-full border border-slate-200 bg-white p-1.5 focus-within:border-teal-500">
            <input aria-label={tr('Ask the AI assistant')} dir="auto" value={ask} onChange={(e) => setAsk(e.target.value)} placeholder={tr('Type your question...', 'اكتب سؤالك...')} className="min-w-0 flex-1 bg-transparent px-3 text-sm text-slate-800 outline-none" />
            <button aria-label={ask.trim() ? tr('Send', 'إرسال') : tr('Open', 'افتح')} className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${TEAL}`}><Send className="w-4 h-4 rtl:-scale-x-100" /></button>
          </div>
          <p className="mt-3 text-center text-[11px] text-slate-400">{tr('Your question and health data are sent to an external AI service.', 'سؤالك وبياناتك الصحية بتتبعت لخدمة ذكاء اصطناعي خارجية.')}</p>
        </form>
        <div className="mx-5 mt-5 rounded-2xl bg-white p-4 shadow-sm">
          <p className="font-semibold text-slate-800 mb-3">{tr("Daily Overview")}</p>
          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="rounded-xl bg-rose-50 p-3"><p className="text-xl font-bold text-rose-500">{doneCount}/{meds.length}</p><p className="text-xs text-slate-500">{tr("Taken")}</p></div>
            <div className="rounded-xl bg-amber-50 p-3"><p className="text-xl font-bold text-amber-600">{rawLatest(bp) ?? '—'}</p><p className="text-xs text-slate-500">{tr("Blood Pressure")}</p></div>
            <div className="rounded-xl bg-sky-50 p-3"><p className="text-xl font-bold text-sky-600">{vals(sugar).length ? roundNum(vals(sugar).at(-1)) : '—'}</p><p className="text-xs text-slate-500">{tr("Blood Sugar")}</p></div>
          </div>
          <div className="mt-2 grid grid-cols-2 gap-2 text-center">
            <div className="rounded-xl bg-orange-50 p-3"><p dir="ltr" className="text-xl font-bold text-orange-600">{vals(temp).length ? roundNum(vals(temp).at(-1)) : '—'}<span className="text-xs font-normal text-slate-500"> °C</span></p><p className="text-xs text-slate-500">{tr("Temperature")}</p></div>
            <div className="rounded-xl bg-violet-50 p-3"><p dir="ltr" className="text-xl font-bold text-violet-600">{vals(pulse).length ? roundNum(vals(pulse).at(-1)) : '—'}<span className="text-xs font-normal text-slate-500"> bpm</span></p><p className="text-xs text-slate-500">{tr("Pulse (HR)")}</p></div>
          </div>
        </div>
        {(() => {
          const s = planSummary(plan);
          const show = [...s.todayItems, ...s.overdue].slice(0, 4);
          if (plan.length === 0) return null;
          return (
            <div className="mx-5 mt-5 rounded-2xl bg-white p-4 shadow-sm">
              <div className="mb-2 flex items-center justify-between">
                <p className="font-semibold text-slate-800">{tr("Today's plan", 'خطة النهارده')}</p>
                <button onClick={() => go('plan')} className="text-sm text-teal-600"><span dir="ltr">{s.todayDone}/{s.todayItems.length}</span> · {tr('See all', 'الكل')}</button>
              </div>
              {show.length === 0 && <p className="text-sm text-slate-500">{tr('Nothing due today.', 'مفيش حاجة مستحقة النهارده.')}</p>}
              {show.map((i) => {
                const done = planDone(i, planToday());
                const d = i.repeat === 'once' && i.due < planToday() ? i.due : planToday();
                return (
                  <div key={i.id} className="flex items-center gap-2 py-1">
                    <button onClick={() => setPlan((cur) => cur.map((x) => x.id !== i.id ? x : { ...x, done: { ...(x.done || {}), [d]: done ? '' : new Date().toISOString() } }))} aria-label={tr('Mark as done', 'علّم إنها اتعملت')} className={`flex h-6 w-6 items-center justify-center rounded-full border-2 ${done ? 'border-teal-600 bg-teal-600 text-white' : 'border-slate-300 text-transparent'}`}><Check className="w-3.5 h-3.5" /></button>
                    <span className={`flex-1 text-sm ${done ? 'text-slate-400 line-through' : 'text-slate-700'}`} dir="auto">{i.title}</span>
                    {i.repeat === 'once' && i.due < planToday() && <span className="text-xs font-semibold text-red-600">{tr('Overdue', 'فاتت')}</span>}
                  </div>
                );
              })}
            </div>
          );
        })()}
        <div className="mx-5 mt-5">
          <button onClick={() => go('journey')} className="flex w-full items-center justify-between rounded-2xl bg-white p-4 shadow-sm">
            <span className="text-start">
              <span className="block font-semibold text-slate-800">{tr('Your daily journey', 'رحلتك اليومية')}</span>
              <span className="block text-xs text-slate-500">{tr('Everything that happened today, in order, with a daily check-in', 'كل اللي حصل النهارده بالترتيب، مع تسجيل يومي')}</span>
            </span>
            <ChevronLeft className="w-5 h-5 text-teal-600" />
          </button>
        </div>
        {(() => {
          const low = meds.filter((m) => { const s = supply(m); return s && (s.low || s.empty); });
          if (!low.length) return null;
          return (
            <div className="mx-5 mt-4 rounded-xl bg-amber-50 p-3 ring-1 ring-amber-200">
              <p className="flex items-center gap-2 text-sm font-semibold text-amber-800"><AlertTriangle className="w-4 h-4" /> {tr('Your medicine is about to run out', 'دواك قرب يخلص')}</p>
              {low.slice(0, 3).map((m) => {
                const s = supply(m);
                return (
                  <div key={m.id} className="mt-1 flex items-center gap-2">
                    <span className="flex-1 text-sm text-slate-700" dir="auto">{m.name} · {s.empty ? tr('empty', 'خلص') : tr(`${s.days} days left`, `يكفي ${s.days} يوم`)}</span>
                    <button onClick={() => refill(m)} className="rounded-full bg-teal-600 px-3 py-1 text-xs font-semibold text-white">{tr('I got more', 'جبت علبة')}</button>
                  </div>
                );
              })}
            </div>
          );
        })()}
        <div className="mx-5 mt-5">
          <div className="flex justify-between mb-2"><p className="font-semibold text-slate-800">{tr("Upcoming Reminders")}</p><button onClick={() => go('reminders')} className="text-sm text-teal-600">{tr("See all")}</button></div>
          {(() => {
            const now = new Date(), mins = now.getHours() * 60 + now.getMinutes(), day = today();
            const late = meds.filter((m) => {
              if (!m.time || m.freq === 'As needed' || (m.done && m.done[day])) return false;
              if (m.freq === 'Weekly' && new Date(Number(m.id)).getDay() !== now.getDay()) return false;
              const [h, min] = String(m.time).split(':').map(Number);
              return mins - (h * 60 + min) >= 30;
            });
            if (!late.length) return null;
            return (
              <div role="alert" className="mb-2 rounded-xl bg-red-50 p-3 ring-1 ring-red-200">
                <p className="text-sm font-semibold text-red-700">{tr('Overdue doses', 'جرعات متأخرة')} ({late.length})</p>
                {late.slice(0, 3).map((m) => (
                  <div key={m.id} className="mt-1 flex items-center gap-2">
                    <span className="flex-1 text-sm text-slate-700" dir="auto">{m.name} · {m.dosage} · {fmt12(m.time)}</span>
                    <button onClick={() => logDose(m, day, 'taken')} className="rounded-full bg-teal-600 px-3 py-1 text-xs font-semibold text-white">{tr('I took it', 'خدتها')}</button>
                  </div>
                ))}
              </div>
            );
          })()}
          {next.length === 0 && <p className="rounded-xl bg-white p-4 text-sm text-slate-500">{tr(meds.length ? 'All doses taken for today.' : 'No medications yet.')}</p>}
          {next.slice(0, 3).map((m) => (
            <div key={m.id} className="flex items-center gap-3 rounded-xl bg-white p-3 mb-2 shadow-sm">
              <div className="w-10 h-10 rounded-lg bg-teal-50 flex items-center justify-center"><Pill className="w-5 h-5 text-teal-600" /></div>
              <div className="flex-1"><p className="font-medium text-slate-800">{m.name}</p><p className="text-xs text-slate-500">{m.dosage} • {m.note}</p>
                {(() => { const s = supply(m); if (!s) return null; return (
                  <p className={`mt-0.5 text-xs font-semibold ${s.empty ? 'text-red-600' : s.low ? 'text-amber-700' : 'text-slate-500'}`}>
                    {s.empty ? tr('The box is empty', 'العلبة خلصت') : s.days == null ? tr(`${s.left} left`, `باقي ${s.left}`) : tr(`${s.left} left, about ${s.days} days`, `باقي ${s.left} · يكفي ${s.days} يوم`)}
                  </p>); })()}</div>
              <span className="text-xs font-medium text-teal-700">{fmt12(m.time)}</span>
            </div>
          ))}
        </div>
        <div className="md:col-span-2 mx-5 mt-4 grid grid-cols-2 md:grid-cols-3 gap-3">
          <button onClick={() => go('history')} className="rounded-xl bg-white p-4 shadow-sm flex items-center gap-2"><ClipboardList className="text-teal-600" /> {tr("Medical History")}</button>
          <button onClick={() => go('symptoms')} className="rounded-xl bg-white p-4 shadow-sm flex items-center gap-2"><Stethoscope className="text-teal-600" /> {tr("Daily Symptoms", "الأعراض اليومية")}</button>
          <button onClick={() => go('report')} className="rounded-xl bg-white p-4 shadow-sm flex items-center gap-2"><FileText className="text-teal-600" /> {tr("Health Report", "التقرير الصحي")}</button>
          <button onClick={() => go('labs')} className="rounded-xl bg-white p-4 shadow-sm flex items-center gap-2"><FlaskConical className="text-teal-600" /> {tr("Labs & Imaging", "التحاليل والأشعة")}</button>
          <button onClick={() => go('adherence')} className="rounded-xl bg-white p-4 shadow-sm flex items-center gap-2"><Activity className="text-teal-600" /> {tr("Adherence", "الالتزام بالأدوية")}</button>
          <button onClick={() => go('plan')} className="rounded-xl bg-white p-4 shadow-sm flex items-center gap-2"><ClipboardList className="text-teal-600" /> {tr("Care Plan", "خطة الرعاية")}</button>
          <button onClick={() => go('appts')} className="rounded-xl bg-white p-4 shadow-sm flex items-center gap-2"><Calendar className="text-teal-600" /> {tr("Appointments")}</button>
          <button onClick={() => go('sos')} className="col-span-2 md:col-span-1 rounded-xl bg-red-600 text-white p-4 shadow-sm font-semibold flex items-center justify-center gap-2"><Phone /> {tr("Emergency")}</button>
        </div>
      </div>
    );
  }

  if (screen === 'meds') {
    const list = meds.filter((m) => medTab === 'All' || (medTab === 'Active' ? !isDone(m) : isDone(m)));
    body = (
      <div className="pb-28">
        <Top title="Medications" onBack={back} />
        <div className="flex gap-2 px-5 mb-3">
          {['All', 'Active', 'Completed'].map((t) => (
            <button key={t} onClick={() => setMedTab(t)} className={`px-4 py-1.5 rounded-full text-sm ${medTab === t ? 'bg-teal-600 text-white' : 'bg-white text-slate-600'}`}>{tr(t)}</button>
          ))}
        </div>
        <div className="px-5 space-y-2 md:space-y-0 md:grid md:grid-cols-2 md:gap-3">
          {list.length === 0 && <p className="text-center text-slate-400 py-10">{tr("Nothing here yet.")}</p>}
          {list.map((m) => (
            <div key={m.id} className="flex items-center gap-3 rounded-xl bg-white p-3 shadow-sm">
              <button onClick={() => toggle(m.id, today())} aria-label={tr('Mark taken')} className={`w-7 h-7 rounded-full border-2 flex items-center justify-center ${isDone(m) ? 'bg-teal-600 border-teal-600' : 'border-slate-300'}`}>{isDone(m) && <Check className="w-4 h-4 text-white" />}</button>
              <div className="flex-1"><p className="font-medium text-slate-800">{m.name}</p><p className="text-xs text-slate-500">{m.dosage} • {m.note || tr(m.freq)}</p>
                {(() => { const s = supply(m); if (!s) return null; return (
                  <p className={`mt-0.5 text-xs font-semibold ${s.empty ? 'text-red-600' : s.low ? 'text-amber-700' : 'text-slate-500'}`}>
                    {s.empty ? tr('The box is empty', 'العلبة خلصت') : s.days == null ? tr(`${s.left} left`, `باقي ${s.left}`) : tr(`${s.left} left, about ${s.days} days`, `باقي ${s.left} · يكفي ${s.days} يوم`)}
                  </p>); })()}
              </div>
              <span className="text-xs text-slate-500">{fmt12(m.time)}</span>
              {supply(m) && <button onClick={() => refill(m)} aria-label={tr('I got more', 'جبت علبة')} className="rounded-full bg-teal-50 px-2 py-1 text-xs font-bold text-teal-700">+</button>}
                            <button onClick={() => { go('addMed'); setForm(m); }} className="text-xs font-semibold text-teal-700">{tr('Edit', 'تعديل')}</button>
              <button onClick={() => window.confirm(tr('Delete this?', 'تمسح ده؟')) && setMeds(meds.filter((x) => x.id !== m.id))} aria-label={tr('Delete')} className="text-slate-300 hover:text-red-500"><Trash2 className="w-4 h-4" /></button>
            </div>
          ))}
        </div>
        <div className="px-5 mt-4 space-y-2">
          {(() => {
            const risky = localCheck(meds);
            if (!risky.length) return null;
            const high = risky.filter((r) => r.severity === 'high');
            return (
              <button onClick={() => go('interactions')} className={`w-full rounded-xl p-3 text-start ring-1 ${high.length ? 'bg-red-50 ring-red-200' : 'bg-amber-50 ring-amber-200'}`}>
                <p className={`flex items-center gap-2 text-sm font-semibold ${high.length ? 'text-red-700' : 'text-amber-800'}`}>
                  <AlertTriangle className="w-4 h-4" /> {high.length ? tr('A dangerous interaction between your medicines', 'فيه تفاعل خطر بين أدويتك') : tr('An interaction to check with your pharmacist', 'فيه تفاعل يستاهل تسأل عنه الصيدلي')}
                </p>
                <p className="mt-1 text-xs text-slate-600">{risky.map((r) => `${r.nameA} + ${r.nameB}`).join(' · ')} - {tr('tap to see why', 'دوس تشوف السبب')}</p>
              </button>
            );
          })()}
          <button onClick={() => go('interactions')} className="w-full rounded-xl border border-teal-600 py-3 font-semibold text-teal-700 flex items-center justify-center gap-2"><ShieldCheck className="w-5 h-5" /> {tr('Check drug interactions', 'افحص تفاعل الأدوية')}</button>
          <button onClick={() => go('scan')} className="w-full rounded-xl border border-teal-600 py-3 font-semibold text-teal-700 flex items-center justify-center gap-2"><ScanLine className="w-5 h-5" /> {tr('Scan a medicine box', 'امسح علبة دوا')}</button>
          <button onClick={() => go('addMed')} className={`w-full rounded-xl py-3 font-semibold flex items-center justify-center gap-2 ${TEAL}`}><Plus className="w-5 h-5" /> {tr("Add Medication")}</button>
        </div>
      </div>
    );
  }

  if (screen === 'addMed') {
    const f = { freq: 'Daily', time: '09:00', ...form };
    const save = (e) => {
      e.preventDefault();
      if (!f.name?.trim()) return say('Enter the medication name.');
      if (!f.time) return say('Choose a time.');
      // نفس الدوا مرتين = تذكيرين لنفس الجرعة: بنسأل قبل ما نضيف
      const same = meds.find((m) => m.id !== f.id && String(m.name || '').trim().toLowerCase() === String(f.name || '').trim().toLowerCase() && String(m.time) === String(f.time));
      if (same) return say('This medicine is already on your list at the same time.');
      const med = {
        id: f.id || Date.now(), name: f.name, dosage: f.dosage || '1 Tablet', note: f.note || '', freq: f.freq, time: f.time, done: f.done || {},
        log: f.log || {},
        left: f.left === '' || f.left == null || !Number.isFinite(Number(f.left)) ? null : Number(f.left),
        perDose: Number(f.perDose) || 1,
      };
      setMeds(f.id ? meds.map((m) => (m.id === f.id ? med : m)) : [...meds, med]);
      say('Medication saved'); go('meds');
    };
    body = (
      <div>
        <Top title={f.id ? tr('Edit Medication', 'تعديل الدوا') : 'Add Medication'} onBack={back} />
        <form onSubmit={save} className="px-5 md:max-w-lg md:mx-auto space-y-3">
          <Field label="Medication name" value={f.name || ''} onChange={(e) => setForm({ ...f, name: e.target.value })} />
          <Field label="Dosage (e.g. 500mg)" value={f.dosage || ''} onChange={(e) => setForm({ ...f, dosage: e.target.value })} />
          <label className="block"><span className="text-sm text-slate-600">{tr("Frequency")}</span>
            <select value={f.freq} onChange={(e) => setForm({ ...f, freq: e.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-4 py-3">
              <option value="Daily">{tr('Daily')}</option><option value="Weekly">{tr('Weekly')}</option><option value="As needed">{tr('As needed')}</option>
            </select></label>
          <Field label="Time" type="time" value={f.time} onChange={(e) => setForm({ ...f, time: e.target.value })} />
          <div className="grid grid-cols-2 gap-2">
            <Field label={tr('Units in the box (optional)', 'الكمية في العلبة (اختياري)')} type="number" value={f.left ?? ''} onChange={(e) => setForm({ ...f, left: e.target.value })} />
            <Field label={tr('Units per dose', 'الوحدة في الجرعة')} type="number" value={f.perDose ?? 1} onChange={(e) => setForm({ ...f, perDose: e.target.value })} />
          </div>
          <Field label="Notes (optional)" value={f.note || ''} onChange={(e) => setForm({ ...f, note: e.target.value })} />
          <button className={`w-full rounded-xl py-3 font-semibold ${TEAL}`}>{tr("Save")}</button>
        </form>
      </div>
    );
  }

  if (screen === 'reminders') {
    const days = Array.from({ length: 7 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() + i - 1); return d; });
    body = (
      <div>
        <Top title="Reminders" onBack={back} />
        <div className="flex justify-between px-5 mb-4">
          {days.map((d) => {
            const k = ymd(d), on = k === date;
            return (
              <button key={k} onClick={() => setDate(k)} className={`w-11 py-2 rounded-xl text-center ${on ? 'bg-teal-600 text-white' : 'bg-white text-slate-600'}`}>
                <p className="text-[11px]">{d.toLocaleDateString(tr('en', 'ar-EG'), { weekday: 'short' })}</p><p className="font-semibold">{d.getDate()}</p>
              </button>
            );
          })}
        </div>
        <div className="px-5 mb-3 text-xs text-slate-500">
          {perm === 'default' && <button onClick={enableNotifications} className={`w-full rounded-xl py-3 mb-2 text-sm font-semibold ${TEAL}`}>{tr('Turn on notifications', 'شغّل الإشعارات')}</button>}
          {perm === 'granted' && <p>{tr('Notifications are on, while the app is open. For a reminder when it is closed, add the medicine to Google Calendar.', 'الإشعارات شغالة طول ما التطبيق مفتوح. عشان يفكرك وهو مقفول، ضيف الدوا لتقويم جوجل.')}</p>}
          {(perm === 'denied' || perm === 'unsupported') && <p>{tr('Notifications are not available. Add the medicine to Google Calendar instead.', 'الإشعارات مش متاحة. ضيف الدوا لتقويم جوجل بدالها.')}</p>}
        </div>
        <div className="px-5 space-y-2">
          {sorted.map((m) => (
            <div key={m.id} className="flex items-center gap-3 rounded-xl bg-white p-3 shadow-sm">
              <span className="w-16 text-sm font-semibold text-slate-700">{fmt12(m.time)}</span>
              <div className="flex-1"><p className="font-medium text-slate-800">{m.name}</p><p className="text-xs text-slate-500">{m.dosage} • {m.note}</p>
                {(() => { const s = supply(m); if (!s) return null; return (
                  <p className={`mt-0.5 text-xs font-semibold ${s.empty ? 'text-red-600' : s.low ? 'text-amber-700' : 'text-slate-500'}`}>
                    {s.empty ? tr('The box is empty', 'العلبة خلصت') : s.days == null ? tr(`${s.left} left`, `باقي ${s.left}`) : tr(`${s.left} left, about ${s.days} days`, `باقي ${s.left} · يكفي ${s.days} يوم`)}
                  </p>); })()}
                {m.freq !== 'As needed' && <a href={calendarLink(m)} target="_blank" rel="noreferrer" className="text-xs font-semibold text-teal-700">{tr('Add to Google Calendar', 'ضيفه لتقويم جوجل')}</a>}</div>
              <div className="flex items-center gap-1">
                <button onClick={() => logDose(m, date, 'taken')} aria-label={tr('Taken', 'اتاخد')} className={`w-8 h-8 rounded-full border-2 flex items-center justify-center ${doseStatus(m, date) === 'taken' ? 'bg-teal-600 border-teal-600 text-white' : 'border-slate-300 text-slate-400'}`}><Check className="w-4 h-4" /></button>
                <button onClick={() => logDose(m, date, 'snoozed')} aria-label={tr('Snooze', 'أجّل')} className={`w-8 h-8 rounded-full border-2 flex items-center justify-center ${doseStatus(m, date) === 'snoozed' ? 'bg-sky-600 border-sky-600 text-white' : 'border-slate-300 text-slate-400'}`}><Clock className="w-4 h-4" /></button>
                <button onClick={() => logDose(m, date, 'skipped')} aria-label={tr('Skipped', 'ماخدتهاش')} className={`w-8 h-8 rounded-full border-2 flex items-center justify-center ${doseStatus(m, date) === 'skipped' ? 'bg-amber-600 border-amber-600 text-white' : 'border-slate-300 text-slate-400'}`}><X className="w-4 h-4" /></button>
              </div>
            </div>
          ))}
        </div>
        <div className="px-5 mt-5">
          <p className="mb-2 font-semibold text-slate-800">{tr('Measurement reminders', 'تذكيرات القياس')}</p>
          <div className="space-y-2">
            {checks.map((c) => (
              <div key={c.id} className="flex items-center gap-3 rounded-xl bg-white p-3 shadow-sm">
                <span className="w-16 text-sm font-semibold text-slate-700">{fmt12(c.time)}</span>
                <div className="flex-1">
                  <p className="font-medium text-slate-800">{c.kind === 'sugar' ? tr('Blood sugar', 'سكر الدم') : c.kind === 'weight' ? tr('Weight', 'الوزن') : tr('Blood pressure', 'ضغط الدم')}</p>
                  {checkLog[`${c.id}@${today()}`] && <p className="text-xs text-teal-700">{tr('Done today', 'اتعمل النهارده')}</p>}
                </div>
                <button onClick={() => { setCheckLog({ ...checkLog, [`${c.id}@${today()}`]: true }); say(tr('Marked for today', 'اتعلم للنهارده')); }} className="rounded-full bg-teal-600 px-3 py-1 text-xs font-semibold text-white">{tr('Done', 'تم')}</button>
                <button onClick={() => setChecks(checks.filter((x) => x.id !== c.id))} aria-label={tr('Delete', 'مسح')} className="text-slate-300 hover:text-red-500"><Trash2 className="w-4 h-4" /></button>
              </div>
            ))}
            {checks.length === 0 && <p className="rounded-xl bg-white p-3 text-sm text-slate-500">{tr('Add a reminder to measure your pressure or sugar at a set time. It rings like a medicine reminder, even with the app closed.', 'ضيف تذكير لقياس الضغط أو السكر في وقت محدد، وهيرن زيه زي تذكير الدوا حتى والتطبيق مقفول.')}</p>}
            <form onSubmit={(e) => { e.preventDefault(); if (!cTime) return; setChecks([...checks, { id: Date.now(), kind: cKind, time: cTime }]); say(tr('Reminder saved', 'التذكير اتحفظ')); }} className="flex gap-2">
              <select value={cKind} onChange={(e) => setCKind(e.target.value)} className="flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm">
                <option value="bp">{tr('Blood pressure', 'ضغط الدم')}</option>
                <option value="sugar">{tr('Blood sugar', 'سكر الدم')}</option>
                <option value="weight">{tr('Weight', 'الوزن')}</option>
              </select>
              <input type="time" value={cTime} onChange={(e) => setCTime(e.target.value)} className="rounded-xl border border-slate-200 px-3 py-2 text-sm" />
              <button className="rounded-xl bg-teal-600 px-4 py-2 text-sm font-semibold text-white">{tr('Add', 'ضيف')}</button>
            </form>
          </div>
        </div>
        <div className="px-5 mt-4 space-y-2">
          <button onClick={() => go('scan')} className="w-full rounded-xl border border-teal-600 py-3 font-semibold text-teal-700 flex items-center justify-center gap-2"><ScanLine className="w-5 h-5" /> {tr('Scan a medicine box', 'امسح علبة دوا')}</button>
          <button onClick={() => go('addMed')} className={`w-full rounded-xl py-3 font-semibold flex items-center justify-center gap-2 ${TEAL}`}><Bell className="w-5 h-5" /> {tr('Add a medicine reminder', 'ضيف دوا وتذكيره')}</button>
        </div>
      </div>
    );
  }

  if (screen === 'metrics') {
    const add = (e) => {
      e.preventDefault();
      const bad = (v, lo, hi) => v && !(Number(v) >= lo && Number(v) <= hi);
      if (bad(form.bp, 40, 300) || bad(form.sugar, 10, 1000) || bad(form.temp, 30, 45) || bad(form.pulse, 25, 250) || bad(form.oxygen, 50, 100) || bad(form.resp, 4, 60)) return say('Check the reading, the number looks wrong.');
      if (!form.bp && !form.sugar && !form.temp && !form.pulse && !form.oxygen && !form.resp) return say('Enter at least one reading.');
      // الوقت بيتحفظ بالتوقيت المحلي للجهاز، لأن كل الشاشات بتقرا التاريخ والساعة من النص ده
      const nowD = new Date();
      const at = `${today()}T${String(nowD.getHours()).padStart(2, '0')}:${String(nowD.getMinutes()).padStart(2, '0')}`;
      // بنحفظ التاريخ كمان مش الوقت بس: صفحة الدكتور والتقارير بتقرا date
      const entry = (v) => ({ v: Number(v), at, date: today() });
      if (form.bp) setBp([...bp, entry(form.bp)].slice(-30));
      if (form.sugar) setSugar([...sugar, entry(form.sugar)].slice(-30));
      if (form.temp) setTemp([...temp, entry(form.temp)].slice(-30));
      if (form.pulse) setPulse([...pulse, entry(form.pulse)].slice(-30));
      if (form.oxygen) setOxygen([...oxygen, entry(form.oxygen)].slice(-30));
      if (form.resp) setResp([...resp, entry(form.resp)].slice(-30));
      setForm({}); say('Reading added');
    };
    const Card = ({ title, icon: I, val, unit, data, color, goal, pad, note }) => (
      <div className="rounded-2xl bg-white p-4 shadow-sm">
        <div className="flex justify-between items-center"><p className="font-semibold text-slate-800 flex items-center gap-2"><I className="w-4 h-4" style={{ color }} />{tr(title)}</p><span className="text-xs bg-teal-50 text-teal-700 rounded-full px-2 py-0.5">{tr("Latest")}</span></div>
        <p className="text-3xl font-bold mt-1">{val}<span className="text-sm font-normal text-slate-500 ml-1">{unit}</span></p>
        {data.length > 0 && goal > 0 && data.at(-1) > goal && <p role="alert" className="mt-2 rounded-xl bg-amber-50 p-2 text-xs text-amber-800">{tr('Above the target you set. Check with your doctor. If you feel unwell, call 123.', 'أعلى من الهدف اللي حددته. راجع الدكتور، ولو حاسس بتعب اتصل بـ 123.')}</p>}
        {data.length > 0 && note && <p role="alert" className="mt-2 rounded-xl bg-amber-50 p-2 text-xs text-amber-800">{tr(note)}</p>}
        <Chart data={data} color={color} pad={pad} />
      </div>
    );
    body = (
      <div className="pb-28">
        <div className="hidden print:block p-6 space-y-3 text-sm text-black">
          <h1 className="text-xl font-bold">{tr('CareMate health report', 'تقرير CareMate الصحي')} - {today()}</h1>
          <p>{tr('Name', 'الاسم')}: {user?.name}</p>
          {[['blood', tr('Blood type', 'فصيلة الدم')], ['conditions', tr('Chronic conditions', 'الأمراض المزمنة')], ['allergies', tr('Allergies', 'الحساسية')]].map(([k, l]) => <p key={k}>{l}: {profile[k] || '—'}</p>)}
          <h2 className="font-bold">{tr('Medications')}</h2>
          {sorted.map((m) => <p key={m.id}>• {m.name} - {m.dosage} - {tr(m.freq)} - {fmt12(m.time)} {m.note}</p>)}
          <h2 className="font-bold">{tr('Readings, oldest to newest', 'القراءات من الأقدم للأحدث')}</h2>
          <p>{tr('Systolic BP')}: {vals(bp).join(' , ') || '—'}</p>
          <p>{tr('Blood Sugar')}: {vals(sugar).join(' , ') || '—'}</p>
          <p>{tr('Temperature (°C)')}: {vals(temp).join(' , ') || '—'}</p>
          <p>{tr('Pulse (bpm)')}: {vals(pulse).join(' , ') || '—'}</p>
        </div>
        <div className="print:hidden">
        <Top title="Health Metrics" onBack={back} />
        <div className="px-5 space-y-3">
          <button onClick={() => go('report')} className={`w-full rounded-xl py-3 font-semibold ${TEAL}`}>{tr('Doctor report (PDF)', 'تقرير للدكتور (PDF)')}</button>
          <Card title="Systolic BP" icon={Activity} val={vals(bp).at(-1) ?? '—'} unit="mmHg" data={vals(bp)} color="#0d9488" goal={Number(profile.bpGoal)} />
          <Card title="Blood Sugar" icon={Droplet} val={vals(sugar).length ? roundNum(vals(sugar).at(-1)) : '—'} unit="mg/dL" data={vals(sugar)} color="#0284c7" goal={Number(profile.sugarGoal)} />
          <Card title="Temperature" icon={Thermometer} val={vals(temp).length ? roundNum(vals(temp).at(-1)) : '—'} unit="°C" data={vals(temp)} color="#ea580c" pad={0.5} note={vals(temp).at(-1) >= 38 ? '38 °C or more is a fever. Check with your doctor. If you feel unwell, call 123.' : ''} />
          <Card title="Pulse (HR)" icon={HeartPulse} val={vals(pulse).length ? roundNum(vals(pulse).at(-1)) : '—'} unit="bpm" data={vals(pulse)} color="#7c3aed" pad={10} />
          <Card title="Oxygen (SpO2)" icon={Droplet} val={vals(oxygen).at(-1) ?? '—'} unit="%" data={vals(oxygen)} color="#0ea5e9" pad={2} note={vals(oxygen).at(-1) && vals(oxygen).at(-1) < 94 ? tr('Below 94% is low. Call your doctor, and 123 if you are short of breath.', 'أقل من ٩٤٪ قليل. كلم الدكتور، واتصل بـ ١٢٣ لو عندك ضيق تنفس.') : ''} />
          <Card title="Breathing rate" icon={Activity} val={vals(resp).at(-1) ?? '—'} unit="/min" data={vals(resp)} color="#0891b2" pad={3} note={vals(resp).at(-1) >= 25 ? tr('25 or more a minute at rest is high. Call your doctor.', '٢٥ أو أكتر في الدقيقة وإنت مرتاح رقم عالي. كلم الدكتور.') : ''} />
          <form onSubmit={add} className="rounded-2xl bg-white p-4 shadow-sm space-y-3">
            <p className="font-semibold text-slate-800">{tr("Add Reading")}</p>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Systolic (mmHg)" type="number" value={form.bp || ''} onChange={(e) => setForm({ ...form, bp: e.target.value })} />
              <Field label="Sugar (mg/dL)" type="number" value={form.sugar || ''} onChange={(e) => setForm({ ...form, sugar: e.target.value })} />
              <Field label="Temperature (°C)" type="number" step="0.1" inputMode="decimal" value={form.temp || ''} onChange={(e) => setForm({ ...form, temp: e.target.value })} />
              <Field label="Pulse (bpm)" type="number" inputMode="numeric" value={form.pulse || ''} onChange={(e) => setForm({ ...form, pulse: e.target.value })} />
              <Field label="Oxygen SpO2 (%)" type="number" inputMode="numeric" value={form.oxygen || ''} onChange={(e) => setForm({ ...form, oxygen: e.target.value })} />
              <Field label="Breathing rate (/min)" type="number" inputMode="numeric" value={form.resp || ''} onChange={(e) => setForm({ ...form, resp: e.target.value })} />
            </div>
            <button className={`w-full rounded-xl py-3 font-semibold flex items-center justify-center gap-2 ${TEAL}`}><Plus className="w-5 h-5" /> {tr("Add Reading")}</button>
          </form>
        </div>
        </div>
      </div>
    );
  }

  if (screen === 'report') body = (
    <Reports user={user} profile={profile} meds={sorted} vitals={{ bp, sugar, temp, pulse, oxygen, resp }} symptoms={symptoms} appts={appts} rx={rx} labs={labs} plan={plan} onBack={back} onDoctor={() => go('doctor')} say={say} />
  );

  if (screen === 'scan') body = (
    <Scan
      record={record}
      onBack={() => { setTab('All'); back(); }}
      say={say}
      onAdd={(m) => setMeds((cur) => [...cur, { id: Date.now(), name: m.name, dosage: m.dosage, note: m.note, freq: m.freq, time: m.time, done: {}, scanned: m.scanned }])}
    />
  );

  if (screen === 'weekly') body = <Weekly meds={sorted} bp={bp} sugar={sugar} symptoms={symptoms} profile={profile} weeklies={weeklies} setWeeklies={setWeeklies} onBack={back} say={say} />;

  if (screen === 'interactions') body = (
    <Interactions meds={sorted} record={{ profile, allergies: profile.allergies, conditions: profile.conditions }} cache={interactions} setCache={setInteractions} onBack={() => { setMedTab('All'); back(); }} onAdd={() => go('addMed')} say={say} />
  );

  if (screen === 'doctorAccess') body = <DoctorAccess onBack={back} say={say} />;
  if (screen === 'activity') body = <ActivityLog onBack={back} />;
  if (screen === 'security') body = <Security onBack={back} say={say} />;
  if (screen === 'import') body = <ImportReadings onImport={importReadings} onBack={back} say={say} />;
  if (screen === 'admin') body = <Admin onBack={back} say={say} />;
  if (screen === 'messages') body = <Messages initial={msgTarget} onBack={back} say={say} meId={user?.id || session?.user?.id} />;

  if (screen === 'doctor') body = (
    <Doctor buildSnapshot={buildSnapshot} ownerName={user?.name || ''} onBack={back} onAccess={() => go('doctorAccess')} say={say} />
  );

  if (screen === 'trends') body = (
    <Trends vitals={{ bp, sugar, temp, pulse, oxygen, resp }} life={life} symptoms={symptoms} meds={sorted} onBack={back} onImport={() => go('import')} />
  );

  if (screen === 'documents') body = (
    <Documents list={documents} setList={setDocuments} onBack={back} say={say} />
  );

  if (screen === 'lifestyle') body = (
    <Lifestyle life={life} setLife={setLife} goals={lifeGoals} setGoals={setLifeGoals} checkins={checkins} setCheckins={setCheckins} onBack={back} say={say} />
  );

  if (screen === 'vaccines') body = (
    <Vaccines list={vaccines} setList={setVaccines} onBack={back} say={say} />
  );

  if (screen === 'family') body = (
    <Family ownerName={user?.name || ''} onBack={back} say={say} />
  );

  if (screen === 'journey') body = (
    <Journey meds={sorted} vitals={{ bp, sugar, temp, pulse, oxygen, resp }} symptoms={symptoms} plan={plan} appts={appts} checkins={checkins} setCheckins={setCheckins} onBack={back} say={say} />
  );

  if (screen === 'plan') body = <CarePlan items={plan} setItems={setPlan} onBack={back} say={say} />;

  if (screen === 'library') body = <Library onBack={back} />;

  if (screen === 'releases') body = <Releases onBack={back} />;

  if (screen === 'adherence') body = <Adherence meds={sorted} onBack={back} onLog={logDose} />;

  if (screen === 'labs') body = <Labs list={labs} setList={setLabs} onBack={back} say={say} />;

  if (screen === 'symptoms') body = <Symptoms list={symptoms} setList={setSymptoms} onBack={back} say={say} />;

  if (screen === 'appts') {
    const up = appts.filter((a) => a.date >= today()).sort((a, b) => a.date.localeCompare(b.date));
    const past = appts.filter((a) => a.date < today());
    const list = tab === 'Upcoming' ? up : past;
    body = (
      <div>
        <Top title="Appointments" onBack={back} />
        <div className="flex mx-5 mb-3 rounded-xl bg-white p-1">
          {['Upcoming', 'Past'].map((t) => <button key={t} onClick={() => setTab(t)} className={`flex-1 rounded-lg py-1.5 text-sm ${tab === t ? 'bg-teal-600 text-white' : 'text-slate-600'}`}>{tr(t)}</button>)}
        </div>
        <div className="px-5 space-y-2 md:space-y-0 md:grid md:grid-cols-2 md:gap-3">
          {list.length === 0 && <p className="text-center text-slate-400 py-10">{tr(`No ${tab.toLowerCase()} appointments.`, `لا توجد مواعيد ${tr(tab)}.`)}</p>}
          {list.map((a) => (
            <div key={a.id} className="flex items-center gap-3 rounded-xl bg-white p-3 shadow-sm">
              <div className="w-11 h-11 rounded-full bg-blue-100 flex items-center justify-center font-semibold text-blue-800">{(String(a.doctor || '').replace(/^(Dr\.?|دكتور|د\.|د\/)\s*/i, '')[0] || 'D').toUpperCase()}</div>
              <div className="flex-1"><p className="font-medium text-slate-800">{a.doctor}</p><p className="text-xs text-slate-500">{a.spec}</p>
                <p className="text-xs text-slate-500">{fmtDate(a.date)} {tr('at', 'الساعة')} {fmt12(a.time)} • {a.place}</p></div>
              <button onClick={() => { go('book'); setForm(a); }} className="text-xs font-semibold text-teal-700">{tr('Edit', 'تعديل')}</button>
              <button onClick={() => window.confirm(tr('Delete this?', 'تمسح ده؟')) && setAppts(appts.filter((x) => x.id !== a.id))} aria-label={tr('Cancel appointment')} className="text-slate-300 hover:text-red-500"><Trash2 className="w-4 h-4" /></button>
            </div>
          ))}
        </div>
        <div className="px-5 mt-4"><button onClick={() => go('book')} className={`w-full rounded-xl py-3 font-semibold flex items-center justify-center gap-2 ${TEAL}`}><Plus className="w-5 h-5" /> {tr("Book Appointment")}</button></div>
      </div>
    );
  }

  if (screen === 'book') {
    const f = { date: today(), time: '10:00', ...form };
    const save = (e) => {
      e.preventDefault();
      if (!f.doctor?.trim()) return say('Enter the doctor name.');
      if (!f.date || !f.time) return say('Choose a date and time.');
      const appt = { id: f.id || Date.now(), doctor: /^(dr\.?\s|د\.|د\/|دكتور)/i.test(f.doctor.trim()) ? f.doctor.trim() : tr('Dr. ', 'د. ') + f.doctor.trim(), spec: f.spec || 'General', date: f.date, time: f.time, place: f.place || '' };
      setAppts(f.id ? appts.map((a) => (a.id === f.id ? appt : a)) : [...appts, appt]);
      say('Appointment booked'); setTab('Upcoming'); go('appts');
    };
    body = (
      <div>
        <Top title="Book Appointment" onBack={back} />
        <form onSubmit={save} className="px-5 md:max-w-lg md:mx-auto space-y-3">
          <Field label="Doctor" value={f.doctor || ''} onChange={(e) => setForm({ ...f, doctor: e.target.value })} />
          <Field label="Specialty" value={f.spec || ''} onChange={(e) => setForm({ ...f, spec: e.target.value })} />
          <Field label="Clinic or hospital" value={f.place || ''} onChange={(e) => setForm({ ...f, place: e.target.value })} />
          <div className="grid grid-cols-2 gap-3">
            <Field label="Date" type="date" min={today()} value={f.date} onChange={(e) => setForm({ ...f, date: e.target.value })} />
            <Field label="Time" type="time" value={f.time} onChange={(e) => setForm({ ...f, time: e.target.value })} />
          </div>
          <button className={`w-full rounded-xl py-3 font-semibold ${TEAL}`}>{tr("Book Appointment")}</button>
        </form>
      </div>
    );
  }

  if (screen === 'sos') {
    const addContact = (e) => {
      e.preventDefault();
      if (!form.cname?.trim() || !form.cphone?.trim()) return say('Enter a name and phone number.');
      setContacts([...contacts, { id: Date.now(), name: form.cname, phone: form.cphone }]); setForm({});
    };
    body = (
      <div className="min-h-[calc(100dvh-2.25rem)] bg-gradient-to-b from-red-700 to-red-600 text-white pb-8">
        <div className="px-5 pt-6"><BackBtn onClick={() => go('home')} /></div>
        <div className="text-center px-8 mt-2">
          <h1 className="text-2xl font-bold">{tr("Need help?")}</h1>
          <p className="text-red-100 mt-1">{tr("We are here for you")}</p>
          <p className="text-sm text-red-100 mt-4">{tr("Tap the button to call your first emergency contact.")}</p>
          <a href={contacts[0] ? `tel:${contacts[0].phone.replace(/\s/g, '')}` : undefined} onClick={() => !contacts[0] && say('Add an emergency contact first.')}
            className="mx-auto mt-6 w-44 h-44 rounded-full bg-white/20 flex items-center justify-center">
            <span className="w-36 h-36 rounded-full bg-white text-red-600 text-4xl font-extrabold flex items-center justify-center shadow-xl">SOS</span>
          </a>
        </div>
        <a href="tel:123" onClick={() => setSosLog([{ id: Date.now(), at: new Date().toISOString(), kind: 'ambulance', who: '123', cancelled: false }, ...sosLog].slice(0, 30))} className="mx-5 mt-6 flex items-center justify-center gap-2 rounded-xl bg-white py-3 font-bold text-red-600"><Phone className="w-5 h-5" /> {tr('Call ambulance 123', 'اتصل بالإسعاف 123')}</a>

        <div className="mx-5 mt-3 grid grid-cols-2 gap-2">
          <button onClick={() => {
            if (!navigator.geolocation) return say(tr('This device cannot share a location.', 'الجهاز ده مش بيشارك الموقع.'));
            say(tr('Getting your location…', 'بجيب موقعك…'));
            navigator.geolocation.getCurrentPosition((pos) => {
              const { latitude, longitude } = pos.coords;
              const link = `https://maps.google.com/?q=${latitude},${longitude}`;
              const msg = `${tr('I need help.', 'محتاج مساعدة.')} ${tr('My location', 'موقعي')}: ${link}`;
              setSosLog([{ id: Date.now(), at: new Date().toISOString(), kind: 'location', who: contacts[0]?.name || '', link, cancelled: false }, ...sosLog].slice(0, 30));
              if (navigator.share) navigator.share({ text: msg }).catch(() => {});
              else if (contacts[0]) window.open(`https://wa.me/${contacts[0].phone.replace(/[^0-9]/g, '')}?text=${encodeURIComponent(msg)}`, '_blank');
              else { navigator.clipboard?.writeText(msg); say(tr('Location copied. Send it to someone you trust.', 'الموقع اتنسخ. ابعته لحد تثق فيه.')); }
            }, () => say(tr('Could not read the location. Turn on location and try again.', 'مقدرتش أجيب الموقع. شغّل الموقع وجرب تاني.')), { timeout: 10000 });
          }} className="rounded-xl bg-white/15 py-3 text-sm font-semibold ring-1 ring-white/40 flex items-center justify-center gap-2"><MapPin className="w-4 h-4" /> {tr('Send my location', 'ابعت موقعي')}</button>
          <button onClick={() => setSosLog([{ id: Date.now(), at: new Date().toISOString(), kind: 'help', who: contacts[0]?.name || '', cancelled: false }, ...sosLog].slice(0, 30))} className="rounded-xl bg-white/15 py-3 text-sm font-semibold ring-1 ring-white/40 flex items-center justify-center gap-2"><Bell className="w-4 h-4" /> {tr('I asked for help', 'طلبت مساعدة')}</button>
        </div>

        <div className="mx-5 mt-3 rounded-2xl bg-white p-4 text-slate-800">
          <p className="font-semibold">{tr('Medical card', 'البطاقة الطبية')}</p>
          <p className="mt-1 text-xs text-slate-500">{tr('Shows even without internet, so anyone helping you can read it.', 'بتظهر من غير نت كمان، فأي حد بيساعدك يقدر يقراها.')}</p>
          <div className="mt-2 space-y-1 text-sm">
            <p><span className="text-slate-500">{tr('Name', 'الاسم')}: </span><span className="font-medium">{activeProfile()?.name || user?.name || '—'}</span></p>
            <p><span className="text-slate-500">{tr('Blood type', 'فصيلة الدم')}: </span><span className="font-medium">{profile.blood || '—'}</span></p>
            <p><span className="text-slate-500">{tr('Chronic conditions', 'الأمراض المزمنة')}: </span><span className="font-medium">{profile.conditions || '—'}</span></p>
            <p><span className="text-slate-500">{tr('Allergies', 'الحساسية')}: </span><span className="font-medium">{profile.allergies || '—'}</span></p>
            <p><span className="text-slate-500">{tr('Current medicines', 'الأدوية الحالية')}: </span><span className="font-medium">{sorted.map((m) => `${m.name} ${m.dosage}`).join(' · ') || '—'}</span></p>
          </div>
        </div>

        {sosLog.length > 0 && (
          <div className="mx-5 mt-3 rounded-2xl bg-white p-4 text-slate-800">
            <p className="font-semibold">{tr('Help requests', 'طلبات المساعدة')}</p>
            {sosLog.slice(0, 5).map((e) => (
              <div key={e.id} className="flex items-center gap-2 border-b border-slate-100 py-2 text-sm last:border-0">
                <div className="min-w-0 flex-1">
                  <p className={e.cancelled ? 'text-slate-400 line-through' : 'font-medium'}>{e.kind === 'ambulance' ? tr('Called 123', 'اتصل بـ ١٢٣') : e.kind === 'location' ? tr('Sent a location', 'بعت الموقع') : tr('Asked for help', 'طلب مساعدة')}{e.who ? ` · ${e.who}` : ''}</p>
                  <p className="text-xs text-slate-500">{new Date(e.at).toLocaleString(LANG === 'ar' ? 'ar-EG' : 'en-GB', { dateStyle: 'short', timeStyle: 'short' })}{e.cancelled ? ` · ${tr('cancelled', 'اتلغى')}` : ''}</p>
                </div>
                {!e.cancelled && <button onClick={() => setSosLog(sosLog.map((x) => (x.id === e.id ? { ...x, cancelled: true } : x)))} className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">{tr('Cancel', 'إلغاء')}</button>}
              </div>
            ))}
            <p className="mt-2 text-[11px] text-slate-400">{tr('Calling and the medical card work without internet. Sending a location needs a connection and your permission.', 'المكالمة والبطاقة الطبية شغالين من غير نت. إرسال الموقع محتاج نت وإذن منك.')}</p>
          </div>
        )}
        <div className="mx-5 mt-8 rounded-2xl bg-white p-4 text-slate-800">
          <p className="font-semibold mb-2">{tr("Emergency Contacts")}</p>
          {contacts.map((c) => (
            <div key={c.id} className="flex items-center gap-3 py-2 border-b border-slate-100">
              <div className="flex-1"><p className="font-medium">{c.name}</p><p className="text-xs text-slate-500">{c.phone}</p></div>
              <a href={`tel:${c.phone.replace(/\s/g, '')}`} aria-label={`Call ${c.name}`} className="p-2 rounded-full bg-teal-50 text-teal-700"><Phone className="w-4 h-4" /></a>
              <button onClick={() => window.confirm(tr('Delete this?', 'تمسح ده؟')) && setContacts(contacts.filter((x) => x.id !== c.id))} aria-label={tr('Delete contact')} className="text-slate-300 hover:text-red-500"><Trash2 className="w-4 h-4" /></button>
            </div>
          ))}
          <form onSubmit={addContact} className="mt-3 space-y-2">
            <Field label="Name" value={form.cname || ''} onChange={(e) => setForm({ ...form, cname: e.target.value })} />
            <Field label="Phone" type="tel" value={form.cphone || ''} onChange={(e) => setForm({ ...form, cphone: e.target.value })} />
            <button className={`w-full rounded-xl py-2.5 font-semibold ${TEAL}`}>{tr("Add contact")}</button>
          </form>
        </div>
      </div>
    );
  }

  if (screen === 'history') body = <History profile={profile} setProfile={setProfile} list={rx} setList={setRx} record={record} onAddMeds={addFromRx} onBack={back} say={say} />;

  if (screen === 'assistant') body = <Assistant chat={chat} setChat={setChat} record={record} question={question} onSent={() => setQuestion('')} onBack={back} />;

  if (screen === 'info') {
    const defs = {
      'Personal Information': [['name', 'Full name'], ['phone', 'Phone']],
      'Health Goals': [['bpGoal', 'Target systolic BP (mmHg)'], ['sugarGoal', 'Target blood sugar (mg/dL)']],
    };
    const texts = {
      'About CareMate': 'Your health companion for medications, appointments and health readings.',
    };
    const fields = defs[page];
    const f = { name: user?.name || '', email: user?.email || '', ...profile, ...form };
    const save = async (e) => {
      e.preventDefault();
      if (page === 'Personal Information') {
        if (!f.name) return say('Enter your name.');
        // الاسم بيتحفظ على الحساب نفسه، مش على الجهاز بس، عشان يفضل بعد الخروج ومن جهاز تاني
        const nextName = String(f.name).trim();
        if (nextName !== String(user?.name || '')) {
          try {
            const r = await updateName(nextName);
            setUser({ ...user, name: (r && r.user && r.user.name) || nextName });
          } catch (err) { return say(err.message); }
        }
      }
      setProfile({ ...profile, ...Object.fromEntries(fields.filter(([k]) => k !== 'name' && k !== 'email').map(([k]) => [k, f[k] || ''])) });
      say('Saved'); go('profile');
    };
    body = (
      <div>
        <Top title={page} onBack={back} />
        <div className="px-5">
          {fields ? (
            <form onSubmit={save} className="space-y-3">
              {page === 'Personal Information' && (
                <div className="rounded-xl bg-white p-4 shadow-sm">
                  <p className="text-sm text-slate-600">{tr('Email (your login)', 'الإيميل (بيانات الدخول)')}</p>
                  <p dir="ltr" className="mt-1 break-all text-teal-700">{user?.email}</p>
                  <p className="mt-2 text-xs text-slate-500">{tr('To change the login email, use Settings.', 'لتغيير إيميل الدخول، استخدم الإعدادات.')}</p>
                </div>
              )}
              {fields.map(([k, l]) => <Field key={k} label={l} value={f[k] || ''} onChange={(e) => setForm({ ...f, [k]: e.target.value })} />)}
              <button className={`w-full rounded-xl py-3 font-semibold ${TEAL}`}>{tr("Save")}</button>
            </form>
          ) : page === 'Settings' ? (
            <div className="space-y-5 md:max-w-lg md:mx-auto">
              {[
                [tr('Reminders with the app closed', 'تنبيهات والتطبيق مقفول'), (
                  <div className="space-y-2">
                    {perm === 'denied' && <p className="rounded-lg bg-red-50 p-2 text-xs font-semibold text-red-700" dir="auto">{tr('Notifications are blocked for this site. Open the padlock next to the address, allow notifications, then come back and tap the button below.', 'الإشعارات مرفوضة للموقع ده. افتح أيقونة القفل جنب العنوان، اسمح بالإشعارات، وبعدها ارجع دوس الزرار اللي تحت.')}</p>}
                    {bgPush !== 'on' && perm !== 'denied' && <p className="rounded-lg bg-amber-50 p-2 text-xs font-semibold text-amber-800" dir="auto">{tr('This device is not registered yet, so nothing can arrive while the app is closed. Tap the button below once.', 'الجهاز ده مش مسجل لسه، فمفيش حاجة تقدر توصل والتطبيق مقفول. دوس الزرار اللي تحت مرة واحدة.')}</p>}
                    <p className="text-xs text-slate-500">{tr('Turns on real push: the server checks your doses and messages on a schedule and the phone rings even if the app is not open.', 'بيشغّل إشعارات حقيقية: السيرفر بيشوف جرعاتك ورسائلك في مواعيد الفحص، والموبايل بيرن حتى لو التطبيق مش مفتوح.')}</p>
                    {!pushSupported() ? <p className="text-sm text-slate-600">{tr('This browser does not support background push.', 'المتصفح ده مش بيدعم الإشعارات في الخلفية.')}</p> : (
                      <button onClick={async () => {
                        try {
                          setPushErr('');
                          if (bgPush === 'on') { await disableBackgroundPush(); setBgPush('off'); say(tr('Background reminders off.', 'تنبيهات الخلفية اتقفلت.')); }
                          else {
                            await enableBackgroundPush();
                            setBgPush('on');
                            setPushErr('');
                            // بنقرا حالة السيرفر بعد التسجيل على طول، وإلا السطر بيفضل يقول مش مسجل
                            try { setSrvSub(await serverSubscribed()); } catch { setSrvSub(true); }
                            say(tr('Background reminders on.', 'تنبيهات الخلفية اتشغلت.'));
                          }
                        } catch (e) {
                          const map = {
                            unsupported: tr('This browser cannot receive background notifications. On iPhone add CareMate to the Home Screen first.', 'المتصفح ده مش بيقدر يستقبل إشعارات في الخلفية. على الآيفون ضيف CareMate للشاشة الرئيسية الأول.'),
                            blocked: tr('Notifications are blocked for this site. Open the padlock next to the address, allow notifications, then tap again.', 'الإشعارات مرفوضة للموقع. افتح أيقونة القفل جنب العنوان، اسمح بالإشعارات، وبعدين دوس تاني.'),
                            denied: tr('You did not allow notifications. Tap again and choose Allow.', 'ماسمحتش بالإشعارات. دوس تاني واختار «السماح».'),
                            sw_timeout: tr('The app background service did not start. Close the app and open it again, then tap.', 'خدمة الخلفية ماشتغلتش. اقفل التطبيق وافتحه تاني وبعدين دوس.'),
                            no_key: tr('The server has no notification key right now. Tell me and I will fix it.', 'السيرفر مش عنده مفتاح إشعارات دلوقتي. قوللي وأنا أظبطه.'),
                            subscribe_failed: tr('The browser refused to create the notification subscription.', 'المتصفح رفض يعمل اشتراك الإشعارات.'),
                            subscribe_timeout: tr('The browser took too long to create the subscription. Try again.', 'المتصفح اتأخر في عمل الاشتراك. جرب تاني.'),
                            net: tr('Could not reach the server. Check the connection and tap again.', 'مش قادر أوصل للسيرفر. راجع الإنترنت ودوس تاني.'),
                            server_rejected: tr('The server refused the registration.', 'السيرفر رفض التسجيل.'),
                          };
                          const msg = `${map[e.code] || tr('Could not turn it on.', 'مقدرتش أشغّلها.')}${e.detail ? ` (${e.detail})` : ''}`;
                          setPushErr(msg); say(msg);
                        }
                      }} className={`w-full rounded-xl py-3 text-sm font-semibold ${bgPush === 'on' ? 'bg-teal-600 text-white' : 'bg-teal-50 text-teal-800 ring-1 ring-teal-600'}`}>
                        {bgPush === 'on' ? tr('On - tap to turn off', 'شغالة - دوس عشان تقفلها') : tr('Turn on background reminders', 'شغّل تنبيهات الخلفية')}
                      </button>
                    )}
                    {pushErr && <p className="rounded-lg bg-red-50 p-2 text-xs font-semibold text-red-700" dir="auto">{pushErr}</p>}
                    {pushSupported() && bgPush === 'on' && srvSub !== null && (
                      <p className={`text-xs ${srvSub ? 'text-teal-700' : 'text-amber-800'}`}>
                        {srvSub
                          ? tr('This device is registered with the server, so reminders and messages can arrive with the app closed.', 'الجهاز ده مسجل على السيرفر، فالتنبيهات والرسائل تقدر توصل والتطبيق مقفول.')
                          : tr('The browser has a subscription but the server does not see it. Turn the switch off and on again.', 'المتصفح عنده اشتراك بس السيرفر مش شايفه. اقفل الزرار وشغّله تاني.')}
                      </p>
                    )}
                  </div>
                )],
                [tr('Appearance', 'المظهر'), (
                  <div className="grid grid-cols-3 gap-2">
                    {[['light', tr('Light', 'فاتح')], ['dark', tr('Dark', 'داكن')], ['auto', tr('Auto', 'تلقائي')]].map(([v, l]) => <button key={v} onClick={() => chooseTheme(v)} aria-pressed={theme === v} className={`rounded-xl py-2.5 text-sm font-semibold ${theme === v ? TEAL : 'bg-slate-100 text-slate-600'}`}>{l}</button>)}
                  </div>
                )],
                [tr('Larger text for easier reading', 'خط أكبر لسهولة القراءة'), (
                  <button onClick={() => setBigText(!bigText)} aria-pressed={bigText} className={`w-full rounded-xl py-3 text-sm font-semibold ${bigText ? TEAL : 'bg-slate-100 text-slate-600'}`}>
                    {bigText ? tr('On - tap to turn off', 'مفتوح - دوس عشان تقفله') : tr('Turn on larger text', 'شغّل الخط الأكبر')}
                  </button>
                )],
                [tr('Language', 'اللغة'), (
                  <div className="grid grid-cols-2 gap-2">
                    {[['ar', 'العربية'], ['en', 'English']].map(([code, label]) => <button key={code} onClick={() => { if (LANG !== code) switchLang(); }} aria-pressed={LANG === code} className={`rounded-xl py-2.5 text-sm font-semibold ${LANG === code ? TEAL : 'bg-slate-100 text-slate-600'}`}>{label}</button>)}
                  </div>
                )],
                [tr('Notifications', 'الإشعارات'), perm === 'default'
                  ? <button onClick={enableNotifications} className={`w-full rounded-xl py-3 font-semibold ${TEAL}`}>{tr('Turn on notifications', 'شغّل الإشعارات')}</button>
                  : <p className="text-sm text-slate-600">{perm === 'granted' ? tr('On, while the app is open.', 'شغالة طول ما التطبيق مفتوح.') : tr('Not available. Check your browser settings.', 'مش متاحة. راجع إعدادات المتصفح.')}</p>],
                [tr('Account email', 'إيميل الحساب'), <ChangeEmail current={user?.email} say={say} onChanged={(next) => setUser({ ...user, email: next })} />],
                [tr('Your data', 'بياناتك'), (
                  <div className="space-y-2">
                    <button onClick={backup} className={`w-full rounded-xl py-3 font-semibold ${TEAL}`}>{tr('Save a backup', 'احفظ نسخة احتياطية')}</button>
                    <label className="block w-full cursor-pointer rounded-xl border border-teal-600 py-3 text-center font-semibold text-teal-700">{tr('Restore a backup', 'استرجع نسخة احتياطية')}<input type="file" accept="application/json,.json" onChange={restore} className="sr-only" /></label>
                    <button onClick={() => { if (window.confirm(tr('Delete all CareMate data on this device?', 'تمسح كل بيانات CareMate من الجهاز؟'))) { Object.keys(localStorage).filter((k) => k.startsWith('caremate')).forEach((k) => localStorage.removeItem(k)); window.location.reload(); } }} className="w-full rounded-xl border border-red-200 text-red-600 py-3 font-semibold">{tr("Delete all data")}</button>
                    <DeleteAccount say={say} />
                  </div>
                )],
              ].map(([title, content]) => (
                <section key={title}>
                  <h2 className="mb-2 px-1 text-sm font-semibold text-slate-500">{title}</h2>
                  <div className="rounded-2xl bg-white p-4 shadow-sm">{content}</div>
                </section>
              ))}
            </div>
          ) : page === 'Help & Support' ? (
            <div className="rounded-2xl bg-white p-4 shadow-sm space-y-3 text-sm text-slate-600 leading-relaxed">
              <p>{tr('CareMate helps you organise your medicines, appointments and health readings in one place. It reminds you of doses, records blood pressure, sugar, temperature and pulse, keeps your medical history, and has an SOS button and an AI assistant. It does not replace your doctor.', 'CareMate بيساعدك تنظم أدويتك ومواعيدك وقياساتك الصحية في مكان واحد. بيفكرك بالجرعات، وبيسجل الضغط والسكر والحرارة والنبض، وبيحفظ تاريخك المرضي، وفيه زر SOS ومساعد ذكي. ومش بديل عن الدكتور.')}</p>
              <p>{tr('Your account keeps your data: log in on another phone or computer and your records come back with you. Logging out removes the copy on this device only, the account keeps it.', 'حسابك بيحفظ بياناتك: سجل الدخول من موبايل أو كمبيوتر تاني وهتلاقي سجلاتك معاك. لما تسجل الخروج بتتمسح النسخة اللي على الجهاز بس، والحساب بيفضل محفوظ.')}</p>
            </div>
          ) : (
            <div className="space-y-3">
              <p className="rounded-2xl bg-white p-4 shadow-sm text-slate-600 text-sm leading-relaxed">{tr(texts[page])}</p>
              {page === 'About CareMate' && (
                <button onClick={() => go('releases')} className="flex w-full items-center justify-between rounded-2xl bg-white p-4 shadow-sm text-sm">
                  <span className="font-semibold text-slate-800">CareMate</span>
                  <span className="rounded-full bg-teal-50 px-2 py-0.5 text-xs font-bold text-teal-700">{tr('Version', 'الإصدار')} {VERSION} · {tr("What's new", 'الجديد')}</span>
                </button>
              )}
              {page === 'About CareMate' && (
                <div className="rounded-2xl bg-white p-4 shadow-sm space-y-3 text-sm">
                  {[['Gmail', 'mohamed.haitham2077@gmail.com', 'mailto:mohamed.haitham2077@gmail.com', 'Gmail'], ['LinkedIn', 'Mohamed Haytham', 'https://www.linkedin.com/in/mohamed-haytham-640337383', 'LinkedIn'], ['Instagram', 'mohamed.haitham_1', 'https://www.instagram.com/mohamed.haitham_1', 'Instagram'], ['Mohamed Abbas', 'Mohamed Abbas', 'https://www.linkedin.com/in/mohamed-abbas-5340bb438', 'LinkedIn']].map(([name, text, url, icon]) => <a key={name} href={url} target="_blank" rel="noreferrer" className="block rounded-xl border border-slate-200 p-3"><span className="block font-semibold text-slate-800">{name}</span>{React.createElement({ Gmail: MailIcon, LinkedIn: LinkedinIcon, Instagram: InstagramIcon }[icon], { className: 'my-1 w-6 h-6 text-teal-600', 'aria-hidden': true })}<span dir="ltr" className="block text-teal-700 break-all">{text}</span></a>)}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    );
  }

  if (screen === 'profile') {
    const allItems = [['Personal Information', 'info'], ['Medical History', 'history'], ['Emergency Contacts', 'sos'], ['Doctor communication', 'doctor'], ['Doctor access', 'doctorAccess'], ['Activity log', 'activity'], ['Password & recovery', 'security'], ['Import from a device', 'import'], ['Admin dashboard', 'admin'], ['Family health profiles', 'family'], ['Vaccination records', 'vaccines'], ['Lifestyle tracker', 'lifestyle'], ['Medical documents', 'documents'], ['Health trends', 'trends'], ['Weekly summary', 'weekly'], ['Health library', 'library'], ['Health Goals', 'info'], ['Chat', 'messages'], ['Settings', 'info'], ['Help & Support', 'info'], ['About CareMate', 'info']];
    // لوحة الإدارة بتظهر للمسؤول بس؛ الشاشة نفسها والسيرفر بيرفضوا غير المسؤول
    const items = isAdmin ? allItems : allItems.filter(([, to]) => to !== 'admin');
    body = (
      <div className="pb-28">
        <Top title="Profile" onBack={back} />
        <div className="mx-5 rounded-2xl bg-white p-4 shadow-sm flex items-center gap-3">
          <div className="w-14 h-14 rounded-full bg-blue-100 flex items-center justify-center text-xl font-bold text-blue-800">{user?.name?.[0]?.toUpperCase()}</div>
          <div className="min-w-0"><p className="font-semibold text-slate-800">{user?.name}</p><p className="text-sm text-slate-500">{user?.email}</p>
            <button onClick={() => go('releases')} className="mt-1 rounded-full bg-teal-50 px-2 py-0.5 text-xs font-bold text-teal-700">{tr('Version', 'الإصدار')} {VERSION} · {tr("What's new", 'الجديد')}</button>
          </div>
        </div>
        <div className="mx-5 mt-4 rounded-2xl bg-white shadow-sm divide-y divide-slate-100">
          {items.map(([t, to]) => (
            <button key={t} onClick={() => { if (to === 'info') setPage(t); go(to); }} className="w-full flex justify-between items-center px-4 py-3.5 text-start text-slate-700">{t === 'Chat' ? `${tr('Chat')}${unread ? ` (${unread})` : ''}` : tr(t)}<ChevronRight className="w-4 h-4 text-slate-400" /></button>
          ))}
        </div>
        <div className="px-5 mt-4"><button onClick={signOut} className="w-full rounded-xl border border-red-200 text-red-600 py-3 font-semibold flex items-center justify-center gap-2"><LogOut className="w-5 h-5" /> {tr("Log out")}</button></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-200">
      <div className="relative mx-auto max-w-md md:max-w-2xl lg:max-w-4xl min-h-screen bg-slate-50 text-slate-800 shadow-xl">
        {banner && (
          <button
            onClick={() => { const t = banner.target; setBanner(null); setMsgTarget(t && t.id ? t : { kind: 'list' }); setScreen('messages'); }}
            className="fixed inset-x-3 top-3 z-50 mx-auto flex max-w-md items-start gap-3 rounded-2xl bg-teal-700 px-4 py-3 text-start text-white shadow-lg"
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/20 text-sm font-bold">{(banner.name || '?').trim()[0]}</span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-bold">{banner.name}</span>
              <span dir="auto" className="block truncate text-xs text-teal-50">{banner.text}</span>
            </span>
            <span onClick={(e) => { e.stopPropagation(); setBanner(null); }} className="shrink-0 px-1 text-teal-100">✕</span>
          </button>
        )}
        {body}
        <footer dir="ltr" className={`print:hidden mt-auto pt-2 text-center text-[10px] text-slate-400 ${showNav ? 'pb-24' : screen === 'assistant' ? 'pb-20' : 'pb-3'}`}>CareMate. <span className="font-semibold text-slate-500">MH©2027</span></footer>
        {skipFor && (
          <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 sm:items-center" onClick={() => setSkipFor(null)}>
            <div className="w-full max-w-md rounded-t-3xl bg-white p-5 sm:rounded-3xl" onClick={(e) => e.stopPropagation()}>
              <p className="font-semibold text-slate-800">{tr('Why was the dose skipped?', 'ليه ماخدتش الجرعة؟')}</p>
              <div className="mt-3 space-y-2">
                {REASONS.map(([k, en, ar]) => (
                  <button key={k} onClick={() => { const m = meds.find((x) => x.id === skipFor.id); logDose(m, skipFor.day, 'skipped', k); setSkipFor(null); }} className="w-full rounded-xl border border-slate-200 py-2.5 text-sm text-slate-700">{tr(en, ar)}</button>
                ))}
                <button onClick={() => setSkipFor(null)} className="w-full py-2 text-sm text-slate-500">{tr('Cancel', 'إلغاء')}</button>
              </div>
            </div>
          </div>
        )}
        {toast && <div role="status" className="fixed bottom-24 left-1/2 -translate-x-1/2 bg-slate-800 text-white text-sm rounded-full px-4 py-2 z-50">{toast}</div>}
        {showNav && (
          <nav className="print:hidden fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-md md:max-w-2xl lg:max-w-4xl bg-white border-t border-slate-200 flex justify-around items-end px-2 pt-2 pb-3">
            {nav.slice(0, 2).map(([k, I, l]) => <button key={k} onClick={() => go(k)} className={`flex flex-col items-center text-xs gap-0.5 ${screen === k ? 'text-teal-600' : 'text-slate-400'}`}><I className="w-6 h-6" />{tr(l)}</button>)}
            <button onClick={() => go('addMed')} aria-label={tr('Add medication')} className="-mt-7 w-14 h-14 rounded-full bg-teal-600 text-white shadow-lg flex items-center justify-center"><Plus className="w-7 h-7" /></button>
            {nav.slice(2).map(([k, I, l]) => <button key={k} onClick={() => go(k)} className={`flex flex-col items-center text-xs gap-0.5 ${screen === k ? 'text-teal-600' : 'text-slate-400'}`}><I className="w-6 h-6" />{tr(l)}</button>)}
          </nav>
        )}
      </div>
    </div>
  );
}
