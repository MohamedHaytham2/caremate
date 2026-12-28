// لوحة الإدارة: لصاحب التطبيق بس. أرقام التشغيل والحسابات والدعوات،
// ومابتفتحش أي بيانات صحية ومابتغيّرش أي موافقة. التفعيل بكود مرة واحدة.
import { tr, LANG } from './i18n.js';
import React, { useEffect, useState } from 'react';
import { ShieldCheck, Users, Stethoscope, KeyRound, HardDrive, LogOut, Ban, Activity, Trash2, MessageSquare, ChevronRight, Search } from 'lucide-react';
import { TEAL, Top, Field } from './ui.jsx';
import { adminState, adminActivate, adminStepDown, adminDeleteAccount, portalError } from './portal.js';
import { adminConversations, adminThread, adminDeleteMessage, adminDeleteGroupMessage, adminSuspend, groupThread } from './messages.js';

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
  const [open, setOpen] = useState(null);
  const [msgs, setMsgs] = useState([]);
  const [people, setPeople] = useState({});
  const [grpMeta, setGrpMeta] = useState(null);
  const [working, setWorking] = useState(false);
  const [mq, setMq] = useState('');
  const [filter, setFilter] = useState('all');
  const [msgOpen, setMsgOpen] = useState(false);
  const [accOpen, setAccOpen] = useState(false);
  const [aq, setAq] = useState('');

  const load = async () => {
    try { setState(await adminState()); }
    catch (e) { setErr(portalError(e.code)); setState({ admin: false, setupAvailable: false }); }
  };
  useEffect(() => { load(); }, []);

  const loadConvs = async () => { try { const d = await adminConversations(); setConvs(d.conversations || []); setGroups(d.groups || []); } catch {} };
  const openConv = async (conv) => {
    setOpen(conv); setMsgs([]); setPeople({});
    try {
      if (conv.kind === 'group') { const d = await groupThread(conv.id); setMsgs(d.messages || []); setGrpMeta(d.group); const m = {}; (d.group?.members || []).forEach((u) => { m[u.id] = u; }); setPeople(m); }
      else { const d = await adminThread(conv.id); setMsgs(d.messages || []); setPeople(d.people || {}); }
      await loadConvs();
    } catch { say(tr('Could not open the conversation.', 'مقدرتش أفتح المحادثة.')); }
  };
  const closeConv = () => { setOpen(null); setMsgs([]); setPeople({}); setGrpMeta(null); };
  const removeMsg = async (id) => {
    if (!open) return;
    setWorking(true);
    try {
      if (open.kind === 'group') await adminDeleteGroupMessage(open.id, id); else await adminDeleteMessage(open.id, id);
      const d = open.kind === 'group' ? await groupThread(open.id) : await adminThread(open.id);
      setMsgs(d.messages || []); await loadConvs(); say(tr('Message deleted and recorded in the log.', 'الرسالة اتمسحت واتسجلت في السجل.'));
    } catch { say(tr('Could not delete the message.', 'مقدرتش أمسح الرسالة.')); }
    setWorking(false);
  };
  const setSuspend = async (id, suspend) => {
    setWorking(true);
    try {
      await adminSuspend(id, suspend); await load(); await loadConvs();
      if (open) {
        if (open.kind === 'group') { const d = await groupThread(open.id); setGrpMeta(d.group); const m = {}; (d.group?.members || []).forEach((u) => { m[u.id] = u; }); setPeople(m); }
        else { const d = await adminThread(open.id); setPeople(d.people || {}); }
      }
      say(suspend ? tr('Account suspended.', 'الحساب اتوقف.') : tr('Account restored.', 'الحساب رجع شغال.'));
    } catch { say(tr('Could not change the account.', 'مقدرتش أغيّر الحساب.')); }
    setWorking(false);
  };
  useEffect(() => { if (state && state.admin) loadConvs(); }, [state]);
  // المتصفح بيسحب المحادثات كل ١٠ ثواني: أي خيط جديد بيتعمل بعد ما فتحت الشاشة بيظهر لوحده
  useEffect(() => {
    if (!state || !state.admin || !msgOpen) return;
    let stop = false;
    const id = setInterval(() => { if (!stop) loadConvs(); }, 10000);
    return () => { stop = true; clearInterval(id); };
  }, [state && state.admin, msgOpen, open && open.id]);
  // شاشة الحسابات بتحدّث نفسها كل ١٠ ثواني زي متصفح المحادثات
  useEffect(() => {
    if (!state || !state.admin || !accOpen) return;
    let stop = false;
    const id = setInterval(() => { if (!stop) load(); }, 10000);
    return () => { stop = true; clearInterval(id); };
  }, [state && state.admin, accOpen]);
  // والمحادثة المفتوحة بتتحدث كل ٨ ثواني زي شاشة المستخدم
  useEffect(() => {
    if (!open) return;
    let stop = false;
    const id = setInterval(async () => {
      if (stop) return;
      try {
        if (open.kind === 'group') { const d = await groupThread(open.id); if (stop) return; setMsgs(d.messages || []); setGrpMeta(d.group); const m = {}; (d.group?.members || []).forEach((u) => { m[u.id] = u; }); setPeople(m); }
        else { const d = await adminThread(open.id); if (stop) return; setMsgs(d.messages || []); setPeople(d.people || {}); }
      } catch {}
    }, 8000);
    return () => { stop = true; clearInterval(id); };
  }, [open && open.kind, open && open.id]);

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

  if (msgOpen && state && state.admin) {
    const term = mq.trim().toLowerCase();
    const dm = (filter === 'all' || filter === 'unread' || filter === 'direct') ? convs : [];
    const gr = (filter === 'all' || filter === 'unread' || filter === 'groups') ? groups : [];
    const rows = [
      ...dm.map((c) => ({ kind: 'pair', id: c.pair, title: `${c.a.name || c.a.email || '—'} ↔ ${c.b.name || c.b.email || '—'}`, sub: `${c.a.email} · ${c.b.email}`, last: c.last, count: c.count, unseen: c.unseen, conv: { kind: 'pair', id: c.pair, a: c.a.id, b: c.b.id } })),
      ...gr.map((g) => ({ kind: 'group', id: g.id, title: `${g.name}`, sub: `${g.members.length} ${tr('members', 'عضو')} · ${(g.members || []).map((m) => m.name || m.email).join(' · ')}`, last: g.last, count: g.count, unseen: g.unseen, conv: { kind: 'group', id: g.id } })),
    ].filter((r) => (filter === 'unread' ? r.unseen : true))
      .filter((r) => !term || `${r.title} ${r.sub}`.toLowerCase().includes(term))
      .sort((x, y) => String(y.last?.at || '').localeCompare(String(x.last?.at || '')));
    const unreadCount = convs.filter((c) => c.unseen).length + groups.filter((g) => g.unseen).length;
    const title = open ? (open.kind === 'group' ? `${grpMeta?.name || tr('Group', 'جروب')} · ${(grpMeta?.members || []).length}` : `${(people[open.a]?.name || people[open.a]?.email || '')} ↔ ${(people[open.b]?.name || people[open.b]?.email || '')}`) : tr('Messages between accounts', 'الرسائل بين الحسابات');
    return (
      <div className="pb-6">
        <Top title={title} onBack={open ? closeConv : () => setMsgOpen(false)} />
        {open ? (
          <div>
            <div className="mx-4 mb-2 flex flex-wrap items-center gap-1">
              {Object.values(people).map((u) => (
                <button key={u.id} disabled={working} onClick={() => setSuspend(u.id, !u.suspended)} className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${u.suspended ? 'bg-teal-600 text-white' : 'bg-red-50 text-red-600'}`}>
                  {u.suspended ? tr('Restore', 'رجّعه') : tr('Suspend', 'وقفه')} · {(u.name || u.email || '').split(' ')[0]}
                </button>
              ))}
            </div>
            <div className="space-y-2 px-4">
              {msgs.length === 0 && <p className="rounded-2xl bg-white p-6 text-center text-sm text-slate-400 shadow-sm">{tr('No messages in this conversation.', 'مفيش رسائل في المحادثة دي.')}</p>}
              {msgs.map((m) => {
                const who = people[m.from] || {};
                const right = open.kind !== 'group' ? m.from === open.b : m.from !== grpMeta?.owner;
                return (
                  <div key={m.id} className={`flex ${right ? 'justify-start' : 'justify-end'}`}>
                    <div className="max-w-[85%] rounded-2xl bg-white px-3 py-2 shadow-sm">
                      <div className="flex items-center justify-between gap-3">
                        <p className="text-[11px] font-bold text-teal-700" dir="auto">{who.name || who.email || tr('Account', 'حساب')}</p>
                        <button disabled={working} onClick={() => removeMsg(m.id)} aria-label={tr('Delete message', 'امسح الرسالة')} className="rounded-full bg-red-50 p-1 text-red-600"><Trash2 className="h-3.5 w-3.5" /></button>
                      </div>
                      {m.audio && <audio controls preload="none" src={`/api/messages?audio=${m.audio.id}`} className="mt-1 h-9 w-56 max-w-full" />}
                      {m.text && <p dir="auto" className="mt-1 whitespace-pre-wrap text-[15px] leading-relaxed text-slate-800">{m.text}</p>}
                      <p className="mt-1 text-[11px] text-slate-400">{when(m.at)}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="px-4">
            <div className="mb-2 flex items-center gap-2 rounded-2xl bg-white px-3 py-2.5 shadow-sm">
              <Search className="h-4 w-4 text-slate-400" />
              <input value={mq} onChange={(e) => setMq(e.target.value)} placeholder={tr('Search by name or email', 'دوّر بالاسم أو الإيميل')} dir="auto" className="w-full bg-transparent text-sm outline-none" />
            </div>
            <div className="mb-2 flex flex-wrap gap-1.5">
              {[['all', tr('All', 'الكل'), convs.length + groups.length], ['unread', tr('Unread', 'جديد'), unreadCount], ['direct', tr('Two people', 'حسابين'), convs.length], ['groups', tr('Groups', 'مجموعات'), groups.length]].map(([k, l, n]) => (
                <button key={k} onClick={() => setFilter(k)} className={`rounded-full px-3 py-1.5 text-xs font-semibold ${filter === k ? 'bg-teal-600 text-white' : 'bg-white text-slate-600 shadow-sm'}`}>{l} <span className={filter === k ? 'text-teal-100' : 'text-slate-400'}>{n}</span></button>
              ))}
            </div>
            <div className="divide-y divide-slate-100 overflow-hidden rounded-2xl bg-white shadow-sm">
              {rows.length === 0 && <p className="p-6 text-center text-sm text-slate-500">{tr('No conversations match.', 'مفيش محادثات مطابقة.')}</p>}
              {rows.map((r) => (
                <button key={r.kind + r.id} onClick={() => openConv(r.conv)} className="flex w-full items-center gap-3 px-3 py-3 text-start active:bg-slate-50">
                  <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-sm font-bold ${r.kind === 'group' ? 'bg-teal-50 text-teal-700' : 'bg-slate-100 text-slate-600'}`}>
                    {r.kind === 'group' ? <Users className="h-5 w-5" /> : (r.title.trim()[0] || '?')}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center justify-between gap-2">
                      <span className="line-clamp-2 text-[15px] font-semibold text-slate-800" dir="auto">{r.title}</span>
                      <span className="shrink-0 text-[11px] text-slate-400">{r.last ? when(r.last.at) : ''}</span>
                    </span>
                    <span className="mt-0.5 flex items-center justify-between gap-2">
                      <span dir="auto" className="truncate text-[13px] text-slate-500">{r.last ? `${r.last.fromName ? r.last.fromName + ': ' : ''}${r.last.text}` : tr('No messages yet', 'مفيش رسائل')}</span>
                      {r.unseen && <span className="shrink-0 rounded-full bg-teal-600 px-2 py-0.5 text-[10px] font-bold text-white">{tr('new', 'جديد')}</span>}
                    </span>
                    <span dir="ltr" className="mt-0.5 block truncate text-[11px] text-slate-400">{r.sub}</span>
                  </span>
                  <ChevronRight className="h-4 w-4 shrink-0 text-slate-300" />
                </button>
              ))}
            </div>
            <p className="mt-3 px-1 text-[11px] text-slate-400">{tr('Reading a conversation here never marks it read for the two accounts: it stays exactly as they left it. Deleting a message or suspending an account is written to the change log.', 'القراءة من هنا مابتعلّمش المحادثة مقروءة عند الحسابين: بتفضل زي ما هي. لكن مسح رسالة أو إيقاف حساب بيتسجل في سجل التغييرات.')}</p>
          </div>
        )}
      </div>
    );
  }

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

  // شاشة الحسابات: مين سجل، مين دخل آخر مرة، مين نشط، ومين بيبعت رسايل
  if (accOpen && state && state.admin) {
    const term = aq.trim().toLowerCase();
    const all = (state.rows || []).filter((r) => !term || `${r.name} ${r.email} ${r.id}`.toLowerCase().includes(term));
    const CHIP = {
      active: [tr('Active', 'نشط'), 'bg-teal-50 text-teal-700'],
      idle: [tr('Not active', 'مش نشط'), 'bg-slate-100 text-slate-500'],
      new: [tr('New', 'جديد'), 'bg-amber-50 text-amber-700'],
      suspended: [tr('Suspended', 'موقوف'), 'bg-red-50 text-red-600'],
    };
    return (
      <div className="pb-10">
        <Top title={tr('Accounts', 'الحسابات')} onBack={() => { setAccOpen(false); setAq(''); }} />
        <div className="space-y-3 px-5">
          <div className="rounded-2xl bg-white p-4 shadow-sm">
            <div className="grid grid-cols-3 gap-2 text-center">
              <div>
                <p className="text-xl font-bold text-slate-800">{state.accounts.total}</p>
                <p className="text-[11px] text-slate-500">{tr('accounts', 'حساب')}</p>
              </div>
              <div>
                <p className="text-xl font-bold text-teal-700">{state.accounts.activeToday ?? 0}</p>
                <p className="text-[11px] text-slate-500">{tr('active in 24h', 'نشط آخر ٢٤ ساعة')}</p>
              </div>
              <div>
                <p className="text-xl font-bold text-slate-800">{state.accounts.messagesToday ?? '—'}</p>
                <p className="text-[11px] text-slate-500">{tr('messages today', 'رسالة النهاردة')}</p>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2 rounded-2xl bg-white px-3 py-2.5 shadow-sm">
            <Search className="h-4 w-4 text-slate-400" />
            <input value={aq} onChange={(e) => setAq(e.target.value)} placeholder={tr('Search by name or email', 'دوّر بالاسم أو الإيميل')} dir="auto" className="w-full bg-transparent text-sm outline-none" />
          </div>
          <div className="divide-y divide-slate-100 overflow-hidden rounded-2xl bg-white shadow-sm">
            {all.length === 0 && <p className="p-6 text-center text-sm text-slate-500">{tr('No accounts match.', 'مفيش حسابات مطابقة.')}</p>}
            {all.map((r) => {
              const [label, chip] = CHIP[r.state] || CHIP.idle;
              return (
                <div key={r.id} className="px-3 py-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-[15px] font-semibold text-slate-800" dir="auto">{r.name || '—'}</p>
                      <p dir="ltr" className="truncate text-xs text-slate-500">{r.email}</p>
                      <p dir="ltr" className="truncate text-[10px] text-slate-400">{r.id}</p>
                    </div>
                    <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${chip}`}>{label}</span>
                  </div>
                  <div className="mt-1.5 space-y-0.5 text-[11px] text-slate-500">
                    <p>{tr('Signed up', 'سجّل')}: {when(r.createdAt)}</p>
                    <p>{tr('Last sign-in', 'آخر دخول')}: {when(r.lastLoginAt)}</p>
                    <p>{tr('Last active', 'آخر نشاط')}: {when(r.lastActiveAt)}</p>
                    <p>{tr('Messages sent', 'رسايل بعتها')}: {r.sent === null || r.sent === undefined ? '—' : r.sent}</p>
                    <p>{tr('Last message', 'آخر رسالة')}: {when(r.lastSentAt)}</p>
                  </div>
                </div>
              );
            })}
          </div>
          <p className="px-1 text-[11px] font-semibold text-slate-500">{tr('The rule: new = the account was created in the last 48 hours. Active = it signed in or was used in the last 7 days. Not active = its last activity is older than 7 days. Suspended = you stopped it from here.', 'القاعدة: جديد = الحساب اتعمل خلال آخر ٤٨ ساعة · نشط = دخل أو استخدم التطبيق خلال آخر ٧ أيام · مش نشط = آخر نشاط ليه أقدم من ٧ أيام · موقوف = إنت وقفته من هنا.')}</p>
          <p className="px-1 text-[11px] text-slate-400">{tr('Latest 60 accounts, newest first. Counts are written as they happen, so an account with no messages yet shows 0. A dash means the number was not recorded for that account.', 'آخر ٦٠ حساب، الأحدث الأول. الأرقام بتتكتب وقت حدوثها، فالحساب اللي مبعتش بيتكتب له ٠. والشرطة معناها الرقم مش متسجل للحساب ده.')}</p>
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

        <button onClick={() => setAccOpen(true)} className="flex w-full items-center justify-between gap-2 rounded-2xl bg-white p-4 text-start shadow-sm">
          <span className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-teal-50 text-teal-700"><Users className="h-5 w-5" /></span>
            <span>
              <span className="block text-sm font-semibold text-slate-800">{tr('Accounts and activity', 'الحسابات والنشاط')}</span>
              <span className="block text-xs text-slate-500">{tr('Who signed up, who is active, who writes', 'مين سجل، مين نشط، ومين بيبعت')}</span>
            </span>
          </span>
          <ChevronRight className="h-4 w-4 text-slate-400" />
        </button>

        <button onClick={() => setMsgOpen(true)} className="flex w-full items-center justify-between gap-2 rounded-2xl bg-white p-4 text-start shadow-sm">
          <span className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-teal-50 text-teal-700"><MessageSquare className="h-5 w-5" /></span>
            <span>
              <span className="block text-sm font-semibold text-slate-800">{tr('Messages between accounts', 'الرسائل بين الحسابات')}</span>
              <span className="block text-xs text-slate-500">{tr('Every conversation and group, read-only', 'كل محادثة وكل جروب، للقراءة بس')}</span>
            </span>
          </span>
          <span className="flex items-center gap-2">
            {(convs.filter((c) => c.unseen).length + groups.filter((g) => g.unseen).length) > 0 && <span className="rounded-full bg-teal-600 px-2 py-0.5 text-[10px] font-bold text-white">{convs.filter((c) => c.unseen).length + groups.filter((g) => g.unseen).length}</span>}
            <ChevronRight className="h-4 w-4 text-slate-400" />
          </span>
        </button>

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
