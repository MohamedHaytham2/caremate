// لوحة الإدارة: لصاحب التطبيق بس. أرقام التشغيل والحسابات والدعوات،
// ومابتفتحش أي بيانات صحية ومابتغيّرش أي موافقة. التفعيل بكود مرة واحدة.
import { tr, LANG } from './i18n.js';
import React, { useEffect, useState } from 'react';
import { ShieldCheck, Users, Stethoscope, KeyRound, HardDrive, LogOut, Ban, Activity, Trash2, MessageSquare, Send, ChevronLeft } from 'lucide-react';
import { TEAL, Top, Field } from './ui.jsx';
import { adminState, adminActivate, adminStepDown, adminDeleteAccount, portalError } from './portal.js';
import { threads, adminThread, adminSend } from './messages.js';

const when = (ts) => (ts ? new Date(ts).toLocaleString(LANG === 'ar' ? 'ar-EG' : 'en-GB', { dateStyle: 'medium', timeStyle: 'short' }) : '—');
const kb = (b) => (b >= 1024 * 1024 ? `${(b / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);
const STATUS = {
  accepted: ['Active', 'شغال', 'bg-teal-50 text-teal-700'],
  pending: ['Waiting', 'مستني', 'bg-amber-50 text-amber-700'],
  revoked: ['Stopped', 'متوقف', 'bg-slate-100 text-slate-500'],
  expired: ['Expired', 'انتهت', 'bg-slate-100 text-slate-500'],
};

function Stat({ icon: Icon, label, value, sub }) {
  return (
    <div className="rounded-2xl bg-white p-4 shadow-sm">
      <p className="flex items-center gap-2 text-xs text-slate-500"><Icon className="h-4 w-4 text-teal-600" /> {label}</p>
      <p className="mt-1 text-2xl font-bold text-slate-800">{value}</p>
      {sub && <p className="text-xs text-slate-400">{sub}</p>}
    </div>
  );
}

export default function Admin({ onBack, say }) {
  const [state, setState] = useState(null);
  const [err, setErr] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [wipe, setWipe] = useState('');
  const [threadRows, setThreadRows] = useState([]);
  const [openThread, setOpenThread] = useState(null);
  const [threadMsgs, setThreadMsgs] = useState([]);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);

  const load = async () => {
    try { setState(await adminState()); }
    catch (e) { setErr(portalError(e.code)); setState({ admin: false, setupAvailable: false }); }
  };
  useEffect(() => { load(); }, []);

  const loadThreads = async () => { try { setThreadRows((await threads()).threads || []); } catch {} };
  const openWith = async (row) => {
    setOpenThread(row); setThreadMsgs([]);
    try { setThreadMsgs((await adminThread(row.id)).messages || []); await loadThreads(); } catch { say(tr('Could not open the thread.', 'مقدرتش أفتح الخيط.')); }
  };
  const reply = async () => {
    const t = draft.trim();
    if (!t || !openThread) return;
    setSending(true);
    try {
      await adminSend(openThread.id, t);
      setDraft('');
      setThreadMsgs((await adminThread(openThread.id)).messages || []);
      await loadThreads();
      say(tr('Message sent.', 'الرسالة اتبعتت.'));
    } catch { say(tr('Could not send.', 'مقدرتش أبعت.')); }
    setSending(false);
  };
  useEffect(() => { if (state && state.admin) loadThreads(); }, [state]);

  const activate = async (e) => {
    e.preventDefault();
    setBusy(true); setErr('');
    try { setState(await adminActivate(code)); setCode(''); say(tr('Admin access is on for this account.', 'دخول المسؤول اتفعّل على الحساب ده.')); }
    catch (e2) { setErr(portalError(e2.code)); }
    setBusy(false);
  };

  const removeAccount = async (id) => {
    if (wipe !== id) { setWipe(id); return; }
    setWipe('');
    try { setState(await adminDeleteAccount(id)); say(tr('Account deleted with its data.', 'الحساب اتمسح مع بياناته.')); }
    catch (e) { setErr(portalError(e.code)); }
  };

  const stepDown = async () => {
    if (!confirming) { setConfirming(true); return; }
    setConfirming(false);
    try { setState(await adminStepDown()); }
    catch (e) { setErr(portalError(e.code)); }
  };

  if (!state) {
    return (
      <div className="pb-10">
        <Top title="Admin dashboard" onBack={onBack} />
        <p className="px-5 text-sm text-slate-500">{err || tr('Loading…', 'بيحمّل…')}</p>
      </div>
    );
  }

  if (!state.admin) {
    return (
      <div className="pb-10">
        <Top title="Admin dashboard" onBack={onBack} />
        <div className="space-y-3 px-5">
          <div className="rounded-2xl bg-white p-4 shadow-sm">
            <p className="flex items-center gap-2 font-semibold text-slate-800"><ShieldCheck className="h-4 w-4 text-teal-600" /> {tr('The owner only', 'صاحب التطبيق بس')}</p>
            <p className="mt-1 text-sm text-slate-600">{tr('This dashboard belongs to the owner of the app. It shows running numbers and accounts, never anyone\'s health record. Activate it once on the owner account with the code you were given.', 'اللوحة دي لصاحب التطبيق. بتوري أرقام التشغيل والحسابات، ومابتعرضش سجل صحي لحد. بتتفعّل مرة واحدة على حساب صاحب التطبيق بالكود اللي معاه.')}</p>
          </div>
          {err && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{err}</p>}
          {state.setupAvailable ? (
            <form onSubmit={activate} className="space-y-3 rounded-2xl bg-white p-4 shadow-sm">
              <Field label="Activation code" value={code} onChange={(e) => setCode(e.target.value)} placeholder="CM-XXXX-XXXX" dir="ltr" />
              <button disabled={busy} className={`w-full rounded-xl py-3 font-semibold disabled:opacity-60 ${TEAL}`}>{busy ? tr('Checking…', 'بيتحقق…') : tr('Activate admin access', 'فعّل دخول المسؤول')}</button>
            </form>
          ) : (
            <p className="rounded-2xl bg-white p-4 text-sm text-slate-600 shadow-sm">{tr('No activation codes are left. To turn the dashboard on, set ADMIN_EMAILS on the server to the owner email.', 'مفيش كودات تفعيل فاضلة. عشان تشغّل اللوحة، حدّد ADMIN_EMAILS على السيرفر بإيميل صاحب التطبيق.')}</p>
          )}
        </div>
      </div>
    );
  }

  const s = state;
  return (
    <div className="pb-10">
      <Top title="Admin dashboard" onBack={onBack} right={s.viaEnv ? null : <button onClick={stepDown} aria-label={tr('Step down', 'إلغاء التفعيل')} className="rounded-full bg-white p-2 shadow-sm ring-1 ring-slate-200"><LogOut className="h-4 w-4 text-slate-600" /></button>} />
      <div className="space-y-3 px-5">
        <div className="grid grid-cols-2 gap-3">
          <Stat icon={Users} label={tr('Accounts', 'الحسابات')} value={s.accounts.total} sub={`${s.accounts.newThisWeek} ${tr('new this week', 'جديد الأسبوع ده')}`} />
          <Stat icon={Stethoscope} label={tr('Doctor accounts', 'حسابات دكاترة')} value={s.accounts.doctors} sub={`${s.consents.active} ${tr('active consents', 'موافقة شغالة')}`} />
          <Stat icon={ShieldCheck} label={tr('Waiting invitations', 'دعوات مستنية')} value={s.consents.pending} sub={`${s.consents.stopped} ${tr('stopped', 'متوقفة')}`} />
          <Stat icon={HardDrive} label={tr('Records stored', 'سجلات محفوظة')} value={s.accounts.withData} sub={<span dir="ltr">{kb(s.storage.bytes)}</span>} />
        </div>

        <div className="rounded-2xl bg-white p-4 shadow-sm">
          <p className="mb-2 flex items-center gap-2 font-semibold text-slate-800"><Users className="h-4 w-4 text-teal-600" /> {tr('Latest accounts', 'آخر الحسابات')}</p>
          <div className="divide-y divide-slate-100">
            {s.rows.length === 0 && <p className="py-2 text-sm text-slate-500">{tr('No accounts yet.', 'مفيش حسابات لسه.')}</p>}
            {s.rows.map((r, i) => (
              <div key={i} className="flex items-center justify-between gap-2 py-2">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-slate-800" dir="auto">{r.name}{r.role === 'doctor' && <span className="ms-1 rounded-full bg-blue-50 px-1.5 py-0.5 text-[10px] font-bold text-blue-700">{tr('doctor', 'دكتور')}</span>}</p>
                  <p dir="ltr" className="truncate text-xs text-slate-500">{r.email}</p>
                </div>
                <div className="shrink-0 text-end">
                  <p dir="ltr" className="text-xs text-slate-500">{kb(r.dataBytes)}</p>
                  <p className="text-[10px] text-slate-400">{when(r.createdAt)}</p>
                </div>
                <button onClick={() => removeAccount(r.id)} aria-label={tr('Delete account', 'امسح الحساب')} className={`shrink-0 rounded-full p-2 ${wipe === r.id ? 'bg-red-600 text-white' : 'bg-red-50 text-red-600'}`}><Trash2 className="h-3.5 w-3.5" /></button>
              </div>
            ))}
          </div>
          <p className="mt-2 text-[11px] text-slate-400">{tr('Emails are masked. The dashboard never opens a health record.', 'الإيميلات متخفي جزء منها. اللوحة مابتفتحش سجل صحي.')}</p>
          <p className="mt-1 text-[11px] text-red-500">{tr('The bin deletes the account, its data and its doctor consents for good. Tap it twice.', 'سلة المسح بتمسح الحساب وبياناته وموافقات الدكاترة بتاعته نهائي. دوس مرتين.')}</p>
        </div>

        <div className="rounded-2xl bg-white p-4 shadow-sm">
          <p className="mb-1 flex items-center gap-2 font-semibold text-slate-800"><MessageSquare className="h-4 w-4 text-teal-600" /> {tr('Messages', 'الرسائل')}</p>
          {openThread ? (
            <div>
              <button onClick={() => { setOpenThread(null); setThreadMsgs([]); setDraft(''); }} className="mb-2 flex items-center gap-1 text-xs font-semibold text-teal-700"><ChevronLeft className="h-3.5 w-3.5" /> {tr('All conversations', 'كل المحادثات')}</button>
              <p className="truncate text-sm font-medium text-slate-800" dir="auto">{openThread.name || tr('Account', 'حساب')}</p>
              <p dir="ltr" className="truncate text-xs text-slate-500">{openThread.email}</p>
              <div className="mt-2 max-h-72 space-y-2 overflow-y-auto">
                {threadMsgs.length === 0 && <p className="py-3 text-center text-xs text-slate-400">{tr('No messages in this thread yet.', 'مفيش رسائل في الخيط ده لسه.')}</p>}
                {threadMsgs.map((m) => (
                  <div key={m.id} className={`rounded-xl p-2.5 ${m.from === 'admin' ? 'bg-teal-50' : 'bg-slate-50'}`}>
                    <p className="text-[10px] font-semibold text-slate-500">{m.from === 'admin' ? tr('You (admin)', 'انت (مسؤول)') : tr('Account', 'الحساب')} · <span className="font-normal">{when(m.at)}</span>{m.from === 'user' && !m.readByAdmin ? <span className="ms-1 rounded-full bg-amber-100 px-1.5 text-[9px] font-bold text-amber-700">{tr('new', 'جديد')}</span> : null}</p>
                    <p dir="auto" className="mt-0.5 whitespace-pre-wrap text-sm text-slate-800">{m.text}</p>
                  </div>
                ))}
              </div>
              <textarea value={draft} onChange={(e) => setDraft(e.target.value)} rows={2} placeholder={tr('Write to this account', 'اكتب للحساب ده')} dir="auto" className="mt-2 w-full rounded-xl border border-slate-200 p-3 text-sm outline-none focus:border-teal-500" />
              <button disabled={sending || !draft.trim()} onClick={reply} className={`mt-2 flex w-full items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-semibold disabled:opacity-50 ${TEAL}`}><Send className="h-4 w-4" /> {sending ? tr('Sending…', 'بيبعت…') : tr('Send', 'ابعت')}</button>
            </div>
          ) : (
            <div>
              <p className="mb-2 text-[11px] text-slate-400">{tr('Every account in the app, with its last message, its time and anything new. Tap one to read the whole history.', 'كل حساب في التطبيق، مع آخر رسالة ووقتها والجديد. دوس على حساب عشان تقرا الخيط كله.')}</p>
              <div className="divide-y divide-slate-100">
                {s.rows.length === 0 && <p className="py-2 text-sm text-slate-500">{tr('No accounts yet.', 'مفيش حسابات لسه.')}</p>}
                {[...s.rows].sort((a, b) => {
                  const ta = threadRows.find((x) => x.id === a.id)?.lastAt || '';
                  const tb = threadRows.find((x) => x.id === b.id)?.lastAt || '';
                  if (ta && tb) return String(tb).localeCompare(String(ta));
                  if (ta) return -1;
                  if (tb) return 1;
                  return String(b.createdAt || '').localeCompare(String(a.createdAt || ''));
                }).map((r) => {
                  const row = threadRows.find((x) => x.id === r.id) || { unread: 0, lastText: '', lastAt: null, lastFrom: null, count: 0 };
                  return (
                    <button key={r.id} onClick={() => openWith({ id: r.id, name: r.name, email: r.email })} className="flex w-full items-start justify-between gap-2 py-2 text-start">
                      <div className="min-w-0">
                        <p className="truncate text-sm text-slate-800" dir="auto">{r.name || tr('Account', 'حساب')}{r.role === 'doctor' && <span className="ms-1 rounded-full bg-blue-50 px-1.5 py-0.5 text-[10px] font-bold text-blue-700">{tr('doctor', 'دكتور')}</span>}</p>
                        <p dir="ltr" className="truncate text-xs text-slate-500">{r.email}</p>
                        <p dir="auto" className="mt-0.5 truncate text-xs text-slate-500">{row.lastText ? `${row.lastFrom === 'admin' ? tr('You: ', 'انت: ') : ''}${row.lastText}` : tr('No messages yet', 'مفيش رسائل')}</p>
                      </div>
                      <div className="shrink-0 text-end">
                        {row.unread > 0 && <span className="rounded-full bg-teal-600 px-2 py-0.5 text-[10px] font-bold text-white">{row.unread}</span>}
                        {row.lastAt && <p className="mt-1 text-[10px] text-slate-400">{when(row.lastAt)}</p>}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
          <p className="mt-2 text-[11px] text-slate-400">{tr('Messages stay inside CareMate and never go by email. Each account sees only its own thread.', 'الرسائل بتفضل جوه CareMate ومابتتبعتش على الإيميل. كل حساب بيشوف خيطه هو بس.')}</p>
        </div>

        <div className="rounded-2xl bg-white p-4 shadow-sm">
          <p className="mb-2 flex items-center gap-2 font-semibold text-slate-800"><Stethoscope className="h-4 w-4 text-teal-600" /> {tr('Doctor consents', 'موافقات الدكاترة')}</p>
          {s.consentsList.length === 0 && <p className="py-2 text-sm text-slate-500">{tr('No doctor invitations yet.', 'مفيش دعوات دكاترة لسه.')}</p>}
          <div className="divide-y divide-slate-100">
            {s.consentsList.map((c, i) => {
              const [en, ar, chip] = STATUS[c.status] || STATUS.revoked;
              return (
                <div key={i} className="py-2">
                  <div className="flex items-center justify-between gap-2">
                    <p className="truncate text-sm text-slate-800"><span dir="auto">{c.patient}</span> → <span dir="auto">{c.doctor}</span></p>
                    <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${chip}`}>{tr(en, ar)}</span>
                  </div>
                  <p className="text-xs text-slate-500">{c.scope.length} {tr('parts shared', 'أجزاء متشاركة')} · {c.grantedAt ? `${tr('granted', 'اتعملت')} ${when(c.grantedAt)}` : `${tr('invited', 'اتعملت دعوة')} ${when(c.createdAt)}`}{c.expiresAt ? ` · ${tr('until', 'لحد')} ${when(c.expiresAt)}` : ''}</p>
                </div>
              );
            })}
          </div>
          <p className="mt-2 text-[11px] text-slate-400">{tr('The admin can see that a consent exists, not what it contains, and cannot change it. Only the patient grants or stops it.', 'المسؤول بيشوف إن فيه موافقة، مش اللي جواها، ومابيغيّرهاش. المريض بس هو اللي بيمنحها أو يوقفها.')}</p>
        </div>

        <div className="rounded-2xl bg-white p-4 shadow-sm">
          <p className="flex items-center gap-2 text-sm text-slate-600"><Activity className="h-4 w-4 text-teal-600" /> {tr('This dashboard is read-only. Every activation and every step down is recorded in the account activity log.', 'اللوحة دي للقراءة بس. كل تفعيل أو إلغاء بيتسجل في سجل التغييرات بتاع الحساب.')}</p>
        </div>
        <button onClick={stepDown} className={`flex w-full items-center justify-center gap-2 rounded-xl py-3 font-semibold ${s.viaEnv ? 'hidden' : confirming ? 'bg-red-600 text-white' : 'border border-red-200 text-red-600'}`}><Ban className="h-4 w-4" /> {confirming ? tr('Tap again to remove it', 'دوس تاني عشان تشيله') : tr('Remove admin access from this account', 'شيل دخول المسؤول من الحساب ده')}</button>
        {s.viaEnv && (
          <div className="rounded-2xl bg-white p-4 shadow-sm">
            <p className="flex items-center gap-2 text-sm text-slate-600"><KeyRound className="h-4 w-4 text-teal-600" /> {tr('This account is the owner because ADMIN_EMAILS is set on the server. Removing admin from the app does not turn it off; change that setting instead.', 'الحساب ده صاحب التطبيق لأن ADMIN_EMAILS متحدد على السيرفر. شيل الدخول من جوه التطبيق مش بيقفّله؛ غيّر الإعداد ده بدله.')}</p>
          </div>
        )}
      </div>
    </div>
  );
}
