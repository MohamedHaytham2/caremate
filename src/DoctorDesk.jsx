// دكتور بيدخل من دعوة مريض: بيعمل حسابه من الرابط، وبعدها بيشوف الدكاتب بتاعته
// اللي فيها المرضى اللي وافقوا يشاركوه، واللي المريض سمح بيه بس.
import { tr, LANG, fmtDate } from './i18n.js';
import React, { useEffect, useState } from 'react';
import { Stethoscope, LogOut, ChevronLeft, ChevronRight, Clock, ShieldCheck, Send, User, FileText, RefreshCw, AlertTriangle } from 'lucide-react';
import { TEAL, Top, Field, Footer } from './ui.jsx';
import { inviteInfo, acceptInvite, doctorDesk, doctorPatient, doctorNote, portalError, SHARE_SCOPES } from './portal.js';

const when = (ts) => (ts ? new Date(ts).toLocaleString(LANG === 'ar' ? 'ar-EG' : 'en-GB', { dateStyle: 'medium', timeStyle: 'short' }) : '');
const AR_DIGITS = '٠١٢٣٤٥٦٧٨٩';
const num = (n) => (LANG === 'ar' ? String(n).replace(/\d/g, (d) => AR_DIGITS[Number(d)]) : String(n));
const scopeLabel = (s) => { const row = SHARE_SCOPES.find((x) => x[0] === s); return row ? tr(row[1], row[2]) : s; };

// شاشة الدكتور اللي بيفتح رابط الدعوة لأول مرة
export function DoctorInvite({ token }) {
  const [info, setInfo] = useState(null);
  const [err, setErr] = useState('');
  const [form, setForm] = useState({ name: '', password: '', confirm: '' });
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    inviteInfo(token)
      .then((d) => { setInfo(d.invite); setForm((f) => ({ ...f, name: d.invite.doctorName || '' })); })
      .catch((e) => setErr(portalError(e.code)));
  }, [token]);

  const submit = async (e) => {
    e.preventDefault();
    if (form.password !== form.confirm) return setErr(tr('The two passwords are not the same.', 'الباسوردين مش زي بعض.'));
    setBusy(true); setErr('');
    try {
      await acceptInvite({ invite: token, name: form.name, password: form.password });
      window.location.replace('/');
    } catch (e2) { setErr(portalError(e2.code)); setBusy(false); }
  };

  return (
    <div className="min-h-screen bg-slate-100">
      <div className="mx-auto flex min-h-screen max-w-md flex-col bg-slate-50 px-5 py-8 text-slate-800 shadow-xl">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-teal-600 text-white"><Stethoscope className="h-6 w-6" /></div>
          <div>
            <h1 className="text-lg font-semibold">{tr('Doctor invitation', 'دعوة دكتور')}</h1>
            <p className="text-xs text-slate-500">CareMate</p>
          </div>
        </div>

        {err && <p role="alert" className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">{err}</p>}

        {info && (
          <>
            <div className="mt-4 rounded-2xl bg-white p-4 shadow-sm">
              <p className="text-sm text-slate-600">{tr('The patient', 'المريض')}</p>
              <p className="font-semibold text-slate-800" dir="auto">{info.patientName}</p>
              <p className="mt-1 text-sm text-slate-600">{tr('invited you to follow their record on CareMate. You will see only these parts:', 'عملك دعوة تتابع سجله على CareMate. هتشوف الأجزاء دي بس:')}</p>
              <ul className="mt-2 space-y-1">
                {info.scope.map((s) => <li key={s} className="flex items-center gap-2 text-sm text-slate-700"><ShieldCheck className="w-3.5 h-3.5 text-teal-600" /> {scopeLabel(s)}</li>)}
              </ul>
              <p className="mt-2 text-xs text-slate-500">{tr('The patient can stop this at any time.', 'المريض يقدر يوقف ده في أي وقت.')}</p>
            </div>

            <form onSubmit={submit} className="mt-4 space-y-3 rounded-2xl bg-white p-4 shadow-sm">
              <p className="font-semibold text-slate-800">{tr('Create your account', 'اعمل حسابك')}</p>
              <p dir="ltr" className="rounded-xl bg-slate-50 p-2 text-sm text-teal-700">{info.doctorEmail}</p>
              <Field label="Your name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
              <Field label="Password (8 characters or more)" type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
              <Field label="Repeat the password" type="password" value={form.confirm} onChange={(e) => setForm({ ...form, confirm: e.target.value })} />
              <button disabled={busy} className={`w-full rounded-xl py-3 font-semibold disabled:opacity-60 ${TEAL}`}>{busy ? tr('Creating…', 'بيعمل الحساب…') : tr('Create the account and open the dashboard', 'اعمل الحساب وافتح الداشبورد')}</button>
            </form>
          </>
        )}
        {!info && !err && <p className="mt-6 text-sm text-slate-500">{tr('Loading the invitation…', 'بيحمّل الدعوة…')}</p>}
        <Footer />
      </div>
    </div>
  );
}

const TITLES = {
  profile: ['Personal details', 'البيانات الشخصية'],
  meds: ['Medicines', 'الأدوية'],
  rx: ['Prescriptions', 'الروشتات'],
  symptoms: ['Symptoms', 'الأعراض'],
  labs: ['Lab results', 'التحاليل'],
  appts: ['Appointments', 'المواعيد'],
  vaccines: ['Vaccinations', 'التطعيمات'],
  life: ['Lifestyle', 'نمط الحياة'],
  lifeGoals: ['Goals', 'الأهداف'],
  checkins: ['Daily check-ins', 'التسجيل اليومي'],
  documents: ['Documents', 'المستندات'],
  plan: ['Care plan', 'خطة الرعاية'],
  interactions: ['Drug interactions', 'تفاعلات الأدوية'],
};
const VITALS = {
  bp: ['Blood pressure', 'الضغط', 'mmHg'],
  sugar: ['Blood sugar', 'السكر', 'mg/dL'],
  temp: ['Temperature', 'الحرارة', '°C'],
  pulse: ['Pulse', 'النبض', '/min'],
  oxygen: ['Oxygen', 'الأكسجين', '%'],
  resp: ['Breathing', 'التنفس', '/min'],
};
const ORDER = ['date', 'time', 'name', 'title', 'v', 'value', 'dosage', 'severity', 'doctor', 'spec', 'place', 'type', 'next', 'repeat', 'due', 'mood', 'energy', 'sleep', 'water', 'steps', 'weight', 'activity', 'food', 'text', 'note', 'diagnosis', 'freq', 'status'];

function rowText(item) {
  if (item === null || item === undefined) return '';
  if (typeof item !== 'object') return String(item);
  // readings saved before this change carry only a full timestamp (at), no date
  const head = [fmtDate(item.date || (item.at ? String(item.at).slice(0, 10) : '')), item.time].filter(Boolean).join(' ');
  const rest = ORDER.filter((k) => !['date', 'time'].includes(k))
    // القيمة المخزنة زي Daily/Weekly بتتعرض بلغة الواجهة
    .map((k) => (k === 'freq' && typeof item[k] === 'string' ? tr(item[k]) : item[k]))
    .filter((v) => v !== undefined && v !== null && v !== '' && typeof v !== 'object')
    .join(' · ');
  return [head, rest].filter(Boolean).join(' · ');
}

function Block({ name, value, unit }) {
  let rows = [];
  if (Array.isArray(value)) rows = value.map(rowText);
  else if (value && typeof value === 'object') {
    const keys = Object.keys(value);
    const dated = keys.filter((k) => /^\d{4}-\d{2}-\d{2}$/.test(k));
    rows = dated.length === keys.length ? keys.map((k) => `${k} · ${rowText(value[k])}`) : keys.map((k) => `${k}: ${typeof value[k] === 'object' ? rowText(value[k]) : value[k]}`);
  } else rows = [String(value)];
  rows = rows.filter(Boolean).slice(-40);
  if (!rows.length) return null;
  return (
    <div className="rounded-2xl bg-white p-4 shadow-sm">
      <p className="mb-2 flex items-center gap-2 font-semibold text-slate-800"><FileText className="h-4 w-4 text-teal-600" /> {name}</p>
      <ul className="space-y-1">
        {rows.map((r, i) => <li key={i} className="flex justify-between gap-3 border-b border-slate-50 py-1 text-sm text-slate-700 last:border-0"><span dir="auto">{r}</span>{unit && <span dir="ltr" className="shrink-0 text-xs text-slate-400">{unit}</span>}</li>)}
      </ul>
    </div>
  );
}

export default function DoctorDesk({ user, onLogout }) {
  const [patients, setPatients] = useState(null);
  const [err, setErr] = useState('');
  const [open, setOpen] = useState(null);
  const [view, setView] = useState(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  const load = async () => {
    try { const d = await doctorDesk(); setPatients(d.patients || []); }
    catch (e) { setErr(portalError(e.code)); setPatients([]); }
  };
  useEffect(() => { load(); }, []);

  const openPatient = async (id) => {
    setOpen(id); setView(null); setErr('');
    try { setView(await doctorPatient(id)); }
    catch (e) { setErr(portalError(e.code)); }
  };

  const sendNote = async () => {
    if (!note.trim()) return;
    setBusy(true);
    try { const d = await doctorNote(open, note.trim()); setView((v) => ({ ...v, notes: d.notes })); setNote(''); }
    catch (e) { setErr(portalError(e.code)); }
    setBusy(false);
  };

  const Arrow = LANG === 'ar' ? ChevronLeft : ChevronRight;

  if (open) {
    return (
      <div className="min-h-screen bg-slate-100">
        <div className="mx-auto flex min-h-screen max-w-md flex-col bg-slate-50 pb-10 text-slate-800 shadow-xl md:max-w-2xl">
          <Top title="Patient record" onBack={() => { setOpen(null); setView(null); }} right={<button onClick={() => openPatient(open)} aria-label={tr('Refresh')} className="rounded-full bg-white p-2 shadow-sm ring-1 ring-slate-200"><RefreshCw className="h-4 w-4 text-teal-700" /></button>} />
          <div className="space-y-3 px-5">
            {err && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{err}</p>}
            {!view && !err && <p className="rounded-2xl bg-white p-4 text-sm text-slate-500 shadow-sm">{tr('Loading…', 'بيحمّل…')}</p>}
            {view && (
              <>
                <div className="rounded-2xl bg-gradient-to-br from-teal-600 to-blue-800 p-4 text-white shadow-sm">
                  <p className="flex items-center gap-2 text-sm opacity-90"><User className="h-4 w-4" /> {tr('Patient', 'المريض')}</p>
                  <p className="text-xl font-bold" dir="auto">{view.patient.name}</p>
                  <p className="mt-1 flex items-center gap-1 text-xs opacity-90"><Clock className="h-3 w-3" /> {tr('Access until', 'الوصول لحد')} {when(view.patient.expiresAt)} · {tr('last', 'آخر')} {num(view.patient.days)} {tr('days', 'يوم')}</p>
                  <div className="mt-2 flex flex-wrap gap-1">
                    {view.patient.scope.map((s) => <span key={s} className="rounded-full bg-white/15 px-2 py-0.5 text-[11px] ring-1 ring-white/30">{scopeLabel(s)}</span>)}
                  </div>
                </div>

                {Object.keys(view.snapshot).length === 0 && <p className="rounded-2xl bg-white p-4 text-sm text-slate-500 shadow-sm">{tr('The patient has not filled anything in these parts yet.', 'المريض ماملاش حاجة في الأجزاء دي لسه.')}</p>}

                {Object.entries(view.snapshot).filter(([k]) => VITALS[k]).map(([k, v]) => <Block key={k} name={tr(VITALS[k][0], VITALS[k][1])} value={v} unit={VITALS[k][2]} />)}
                {Object.entries(view.snapshot).filter(([k]) => !VITALS[k]).map(([k, v]) => <Block key={k} name={tr(...(TITLES[k] || [k, k]))} value={v} />)}

                <div className="rounded-2xl bg-white p-4 shadow-sm">
                  <p className="mb-2 font-semibold text-slate-800">{tr('Your notes to the patient', 'ملاحظاتك للمريض')}</p>
                  {(view.notes || []).slice(-5).map((n, i) => <p key={i} className="rounded-xl bg-teal-50/70 p-2 text-sm text-slate-700" dir="auto">{n.text}<span className="ms-1 text-xs text-slate-400">· {when(n.at)}</span></p>)}
                  <textarea rows={3} value={note} onChange={(e) => setNote(e.target.value)} placeholder={tr('Write a note the patient will see in the app', 'اكتب ملاحظة المريض هيشوفها في التطبيق')} className="mt-2 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-teal-500" dir="auto" />
                  <button disabled={busy} onClick={sendNote} className={`mt-2 flex w-full items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-semibold disabled:opacity-60 ${TEAL}`}><Send className="h-4 w-4" /> {tr('Send the note', 'ابعت الملاحظة')}</button>
                </div>
                <p className="px-1 pb-4 text-xs text-slate-500">{tr('You see only what this patient allowed. If they stop access, this record disappears and you cannot open it again.', 'إنت بتشوف اللي المريض سمح بيه بس. لو وقّف الوصول، السجل ده بيختفي ومش هتقدر تفتحه تاني.')}</p>
              </>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-100">
      <div className="mx-auto flex min-h-screen max-w-md flex-col bg-slate-50 pb-10 text-slate-800 shadow-xl md:max-w-2xl">
        <div className="flex items-center justify-between px-5 pb-3 pt-6">
          <div className="flex items-center gap-2">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-600 text-white"><Stethoscope className="h-5 w-5" /></div>
            <div>
              <h1 className="font-semibold text-slate-800">{tr('Doctor dashboard', 'داشبورد الدكتور')}</h1>
              <p className="text-xs text-slate-500">{user?.name}</p>
            </div>
          </div>
          <button onClick={onLogout} aria-label={tr('Log out', 'خروج')} className="rounded-full bg-white p-2 shadow-sm ring-1 ring-slate-200"><LogOut className="h-4 w-4 text-slate-600" /></button>
        </div>
        <div className="space-y-3 px-5">
          <p className="rounded-2xl bg-white p-4 text-sm text-slate-600 shadow-sm">{tr('Patients who invited you appear here. You see only the parts each patient allowed, and only while that access is active.', 'المرضى اللي عملوا لك دعوة بيظهروا هنا. بتشوف الأجزاء اللي كل مريض سمح بيها بس، وطول ما الوصول شغال.')}</p>
          {err && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{err}</p>}
          {patients === null && <p className="rounded-2xl bg-white p-4 text-sm text-slate-500 shadow-sm">{tr('Loading…', 'بيحمّل…')}</p>}
          {patients && patients.length === 0 && <p className="rounded-2xl bg-white p-4 text-sm text-slate-500 shadow-sm">{tr('No patient has invited you yet.', 'مفيش مريض عملك دعوة لسه.')}</p>}
          {(patients || []).map((p) => (
            <button key={p.id} onClick={() => (p.active ? openPatient(p.id) : null)} className={`flex w-full items-center gap-3 rounded-2xl bg-white p-4 text-start shadow-sm ${p.active ? '' : 'opacity-60'}`}>
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-blue-100 font-semibold text-blue-800">{(p.patientName || '?')[0]}</div>
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold text-slate-800" dir="auto">{p.patientName}</p>
                <p className="text-xs text-slate-500">{p.active ? `${tr('Access until', 'الوصول لحد')} ${when(p.expiresAt)}` : tr('Access ended', 'الوصول انتهى')}{p.lastSeenAt ? ` · ${tr('opened', 'فتح')} ${when(p.lastSeenAt)}` : ''}</p>
              </div>
              {p.active && <Arrow className="h-4 w-4 text-teal-600" />}
            </button>
          ))}
          {patients && patients.some((p) => !p.active) && <p className="flex items-start gap-2 rounded-xl bg-amber-50 p-3 text-xs text-amber-800"><AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" /> {tr('Records that say "Access ended" are closed by the patient or expired. They cannot be opened.', 'السجلات اللي مكتوب عليها "الوصول انتهى" المريض قفلها أو مدتها خلصت. مش بتتفتح.')}</p>}
        </div>
        <Footer />
      </div>
    </div>
  );
}
