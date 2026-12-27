// لوحة الإدارة: لصاحب التطبيق بس. أرقام التشغيل والحسابات والدعوات،
// ومابتفتحش أي بيانات صحية ومابتغيّرش أي موافقة. التفعيل بكود مرة واحدة.
import { tr, LANG } from './i18n.js';
import React, { useEffect, useState } from 'react';
import { ShieldCheck, Users, Stethoscope, KeyRound, HardDrive, LogOut, Ban, Activity, Trash2, MessageSquare, Send, ChevronLeft } from 'lucide-react';
import { TEAL, Top, Field } from './ui.jsx';
import { adminState, adminActivate, adminStepDown, adminDeleteAccount, portalError } from './portal.js';
import { adminConversations, adminThread, adminDeleteMessage, adminDeleteGroupMessage, adminSuspend } from './messages.js';
import { groupThread } from './messages.js';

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
  const [convs, setConvs] = useState([]);
  const [groups, setGroups] = useState([]);
  const [openGrp, setOpenGrp] = useState(null);
  const [grpMsgs, setGrpMsgs] = useState([]);
  const [grpMeta, setGrpMeta] = useState(null);
  const [openPair, setOpenPair] = useState(null);
  const [pairMsgs, setPairMsgs] = useState([]);
  const [people, setPeople] = useState({});
  const [working, setWorking] = useState(false);

  const load = async () => {
    try { setState(await adminState()); }
    catch (e) { setErr(portalError(e.code)); setState({ admin: false, setupAvailable: false }); }
  };
  useEffect(() => { load(); }, []);

  const loadConvs = async () => { try { const d = await adminConversations(); setConvs(d.conversations || []); setGroups(d.groups || []); } catch {} };
  const openOne = async (pair) => {
    setOpenPair(pair); setPairMsgs([]);
    try { const d = await adminThread(pair); setPairMsgs(d.messages || []); setPeople(d.people || {}); await loadConvs(); }
    catch { say(tr('Could not open the conversation.', 'مقدرتش أفتح المحادثة.')); }
  };
  const removeMsg = async (id) => {
    if (!openPair) return;
    setWorking(true);
    try { await adminDeleteMessage(openPair, id); const d = await adminThread(openPair); setPairMsgs(d.messages || []); await loadConvs(); say(tr('Message deleted and recorded in the log.', 'الرسالة اتمسحت واتسجلت في السجل.')); }
    catch { say(tr('Could not delete the message.', 'مقدرتش أمسح الرسالة.')); }
    setWorking(false);
  };
  const openGroup = async (id) => {
    setOpenGrp(id); setGrpMsgs([]); setGrpMeta(null);
    try { const d = await groupThread(id); setGrpMsgs(d.messages || []); setGrpMeta(d.group); await loadConvs(); }
    catch { say(tr('Could not open the group.', 'مقدرتش أفتح الجروب.')); }
  };
  const removeGrpMsg = async (id) => {
    if (!openGrp) return;
    setWorking(true);
    try { await adminDeleteGroupMessage(openGrp, id); const d = await groupThread(openGrp); setGrpMsgs(d.messages || []); await loadConvs(); say(tr('Message deleted and recorded in the log.', 'الرسالة اتمسحت واتسجلت في السجل.')); }
    catch { say(tr('Could not delete the message.', 'مقدرتش أمسح الرسالة.')); }
    setWorking(false);
  };
  const setSuspend = async (id, suspend) => {
    setWorking(true);
    try { await adminSuspend(id, suspend); await load(); await loadConvs(); if (openPair) { const d = await adminThread(openPair); setPeople(d.people || {}); } say(suspend ? tr('Account suspended.', 'الحساب اتوقف.') : tr('Account restored.', 'الحساب رجع شغال.')); }
    catch { say(tr('Could not change the account.', 'مقدرتش أغيّر الحساب.')); }
    setWorking(false);
  };
  useEffect(() => { if (state && state.admin) loadConvs(); }, [state]);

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
          <p className="mb-1 flex items-center gap-2 font-semibold text-slate-800"><MessageSquare className="h-4 w-4 text-teal-600" /> {tr('Messages between accounts', 'الرسائل بين الحسابات')}</p>
          {openGrp ? (
            <div>
              <button onClick={() => { setOpenGrp(null); setGrpMsgs([]); setGrpMeta(null); }} className="mb-2 flex items-center gap-1 text-xs font-semibold text-teal-700"><ChevronLeft className="h-3.5 w-3.5" /> {tr('All conversations', 'كل المحادثات')}</button>
              <p className="flex items-center gap-2 text-sm font-medium text-slate-800"><Users className="h-4 w-4 text-teal-600" /> <span dir="auto">{grpMeta?.name || tr('Group', 'جروب')}</span></p>
              <div className="mt-1 flex flex-wrap gap-1">
                {(grpMeta?.members || []).map((m) => (
                  <span key={m.id} className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] text-slate-700">
                    <span dir="auto">{m.name || m.email}</span>
                    {m.suspended && <span className="rounded-full bg-red-100 px-1 text-[9px] font-bold text-red-700">{tr('suspended', 'موقوف')}</span>}
                    <button disabled={working} onClick={() => setSuspend(m.id, !m.suspended)} className="text-[9px] font-bold text-teal-700">{m.suspended ? tr('restore', 'رجّعه') : tr('suspend', 'وقفه')}</button>
                  </span>
                ))}
              </div>
              <div className="mt-2 max-h-72 space-y-2 overflow-y-auto">
                {grpMsgs.length === 0 && <p className="py-3 text-center text-xs text-slate-400">{tr('No messages in this group.', 'مفيش رسائل في الجروب ده.')}</p>}
                {grpMsgs.map((m) => {
                  const who = (grpMeta?.members || []).find((x) => x.id === m.from);
                  return (
                    <div key={m.id} className="rounded-xl bg-slate-50 p-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-[10px] font-semibold text-slate-500" dir="auto">{who?.name || who?.email || tr('Member', 'عضو')} · <span className="font-normal">{when(m.at)}</span></p>
                        <button disabled={working} onClick={() => removeGrpMsg(m.id)} aria-label={tr('Delete message', 'امسح الرسالة')} className="shrink-0 rounded-full bg-red-50 p-1 text-red-600"><Trash2 className="h-3 w-3" /></button>
                      </div>
                      <p dir="auto" className="mt-0.5 whitespace-pre-wrap text-sm text-slate-800">{m.text}</p>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : openPair ? (
            <div>
              <button onClick={() => { setOpenPair(null); setPairMsgs([]); }} className="mb-2 flex items-center gap-1 text-xs font-semibold text-teal-700"><ChevronLeft className="h-3.5 w-3.5" /> {tr('All conversations', 'كل المحادثات')}</button>
              <div className="mb-2 space-y-1">
                {Object.values(people).map((u) => (
                  <div key={u.id} className="flex items-center justify-between gap-2 rounded-xl bg-slate-50 px-2 py-1.5">
                    <div className="min-w-0">
                      <p className="truncate text-xs font-medium text-slate-800" dir="auto">{u.name || tr('Account', 'حساب')}{u.suspended ? <span className="ms-1 rounded-full bg-red-100 px-1.5 text-[9px] font-bold text-red-700">{tr('suspended', 'موقوف')}</span> : null}</p>
                      <p dir="ltr" className="truncate text-[10px] text-slate-500">{u.email}</p>
                    </div>
                    <button disabled={working} onClick={() => setSuspend(u.id, !u.suspended)} className={`shrink-0 rounded-full px-2 py-1 text-[10px] font-bold ${u.suspended ? 'bg-teal-600 text-white' : 'bg-red-50 text-red-600'}`}>{u.suspended ? tr('Restore', 'رجّعه') : tr('Suspend', 'وقفه')}</button>
                  </div>
                ))}
              </div>
              <div className="max-h-72 space-y-2 overflow-y-auto">
                {pairMsgs.length === 0 && <p className="py-3 text-center text-xs text-slate-400">{tr('No messages in this conversation.', 'مفيش رسائل في المحادثة دي.')}</p>}
                {pairMsgs.map((m) => (
                  <div key={m.id} className="rounded-xl bg-slate-50 p-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-[10px] font-semibold text-slate-500" dir="auto">{(people[m.from]?.name || people[m.from]?.email || tr('Account', 'حساب'))} · <span className="font-normal">{when(m.at)}</span></p>
                      <button disabled={working} onClick={() => removeMsg(m.id)} aria-label={tr('Delete message', 'امسح الرسالة')} className="shrink-0 rounded-full bg-red-50 p-1 text-red-600"><Trash2 className="h-3 w-3" /></button>
                    </div>
                    <p dir="auto" className="mt-0.5 whitespace-pre-wrap text-sm text-slate-800">{m.text}</p>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div>
              <p className="mb-2 text-[11px] text-slate-400">{tr('Every conversation between any two accounts, including ones you are not part of. Tap one to read it.', 'كل محادثة بين أي حسابين، حتى اللي انت مش طرف فيها. دوس على واحدة عشان تقراها.')}</p>
              <div className="divide-y divide-slate-100">
                {convs.length === 0 && <p className="py-2 text-sm text-slate-500">{tr('No conversations yet.', 'مفيش محادثات لسه.')}</p>}
                {convs.map((c) => (
                  <button key={c.pair} onClick={() => openOne(c.pair)} className="flex w-full items-start justify-between gap-2 py-2 text-start">
                    <div className="min-w-0">
                      <p className="truncate text-sm text-slate-800" dir="auto">{(c.a.name || c.a.email || '—')} ↔ {(c.b.name || c.b.email || '—')}</p>
                      <p dir="auto" className="mt-0.5 truncate text-xs text-slate-500">{c.last.text}</p>
                      <p dir="ltr" className="truncate text-[10px] text-slate-400">{c.a.email} · {c.b.email}</p>
                    </div>
                    <div className="shrink-0 text-end">
                      <p className="text-[10px] text-slate-400">{when(c.last.at)}</p>
                      <p className="text-[10px] text-slate-400">{c.count} {tr('messages', 'رسالة')}</p>
                    </div>
                  </button>
                ))}
              </div>
              {groups.length > 0 && (
                <div className="mt-3">
                  <p className="mb-1 flex items-center gap-2 text-xs font-semibold text-slate-600"><Users className="h-3.5 w-3.5 text-teal-600" /> {tr('Groups', 'المجموعات')}</p>
                  <div className="divide-y divide-slate-100">
                    {groups.map((g) => (
                      <button key={g.id} onClick={() => openGroup(g.id)} className="flex w-full items-start justify-between gap-2 py-2 text-start">
                        <div className="min-w-0">
                          <p className="truncate text-sm text-slate-800" dir="auto">{g.name}</p>
                          <p dir="auto" className="mt-0.5 truncate text-xs text-slate-500">{g.last ? g.last.text : tr('No messages yet', 'مفيش رسائل')}</p>
                          <p className="truncate text-[10px] text-slate-400">{g.members.length} {tr('members', 'عضو')}</p>
                        </div>
                        <p className="shrink-0 text-[10px] text-slate-400">{g.last ? when(g.last.at) : ''}</p>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
          <p className="mt-2 text-[11px] text-slate-400">{tr('Messages never go by email. Every message deleted or account suspended from here is written to the change log with what was done and to whom.', 'الرسائل مابتتبعتش على الإيميل. أي رسالة تتمسح أو حساب يتوقف من هنا بيتسجل في سجل التغييرات باللي اتعمل ولمين.')}</p>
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
