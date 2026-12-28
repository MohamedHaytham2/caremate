// رسائل بين الحسابات ومجموعات: أي حساب يبعت لأي حساب، ويعمل جروب مع كذا حساب
import { tr, LANG } from './i18n.js';
import React, { useEffect, useRef, useState } from 'react';
import { MessageSquare, Send, Search, ChevronLeft, Plus, User, Users, LogOut, X, Check, Mic } from 'lucide-react';
import { TEAL, Top, Footer } from './ui.jsx';
import { directory, recentContacts, myConversations, myGroups, threadWith, sendTo, groupThread, createGroup, groupSend, groupLeave, groupAdd, groupRemove } from './messages.js';

const when = (ts) => (ts ? new Date(ts).toLocaleString(LANG === 'ar' ? 'ar-EG' : 'en-GB', { dateStyle: 'short', timeStyle: 'short' }) : '');

export default function Messages({ onBack, say, initial, meId }) {
  const [view, setView] = useState('list');
  const [rows, setRows] = useState([]);
  const [dir, setDir] = useState([]);
  const [recent, setRecent] = useState([]);
  const [q, setQ] = useState('');
  const [tab, setTab] = useState('all'); // direct | group
  const [picked, setPicked] = useState([]);
  const [gname, setGname] = useState('');
  const [open, setOpen] = useState(null); // {kind:'dm'|'group', id, name}
  const [msgs, setMsgs] = useState([]);
  const [meta, setMeta] = useState(null); // group info
  const [me, setMe] = useState(meId || '');
  const [text, setText] = useState('');
  const secsRef = useRef(0);
  const streamRef = useRef(null);
  const startedRef = useRef(0);
  const [micErr, setMicErr] = useState('');
  const [busy, setBusy] = useState(false);

  const load = async () => {
    try {
      const [dm, gr] = await Promise.all([myConversations(), myGroups()]);
      const list = [
        ...(dm.conversations || []).map((c) => ({ kind: 'dm', id: c.with.id, name: c.with.name || c.with.email, email: c.with.email, last: c.last, unread: c.unread })),
        ...(gr.groups || []).filter((g) => g.last).map((g) => ({ kind: 'group', id: g.id, name: g.name, members: g.members, owner: g.owner, last: g.last, unread: g.unread })),
      ];
      list.sort((a, b) => String(b.last?.at || '').localeCompare(String(a.last?.at || '')));
      setRows(list);
    } catch { say(tr('Could not load your messages.', 'مقدرتش أجيب رسائلك.')); }
  };
  const loadDir = async (term) => { try { setDir((await directory(term)).accounts || []); } catch {} };
  useEffect(() => { load(); }, []);
  // إشعار اتفتح على محادثة معيّنة: بنفتحها على طول
  useEffect(() => {
    if (!initial || initial.kind === 'list') return;
    if (initial.kind === 'group') openThread({ kind: 'group', id: initial.id, name: '' });
    else openThread({ kind: 'dm', id: initial.id });
  }, [initial && initial.kind, initial && initial.id]);


  // كاش الرسايل على الجهاز نفسه: أول ما تفتح المحادثة بتترسم من هنا فورًا، والسيرفر بيصحح بعدها.
  // المفتاح فيه رقم الحساب، فمستحيل تظهر رسايل جلسة تانية على حساب مختلف.
  const cacheKey = (item) => `caremate2:dmcache:${meId || me || 'me'}:${item.kind}:${item.id}`;
  const readCache = (item) => {
    try {
      const raw = localStorage.getItem(cacheKey(item));
      const d = raw ? JSON.parse(raw) : null;
      return d && Array.isArray(d.messages) ? d.messages : null;
    } catch { return null; }
  };
  const writeCache = (item, list) => {
    try { localStorage.setItem(cacheKey(item), JSON.stringify({ messages: (list || []).slice(-80), at: Date.now() })); } catch {}
  };
  const openThread = async (item) => {
    setOpen(item); setView('thread'); setMeta(null);
    // الرسم الفوري: الرسايل اللي على الجهاز بتظهر في نفس اللحظة، والسيرفر بيحدّثها تحت
    const cached = readCache(item);
    setMsgs(cached || []);
    try {
      const d = item.kind === 'group' ? await groupThread(item.id) : await threadWith(item.id);
      const fresh = [...(d.messages || [])].sort((a, b) => String(a.at || '').localeCompare(String(b.at || '')));
      setMsgs(fresh); writeCache(item, fresh); setMe(meId || d.me || ''); if (d.group) setMeta(d.group);
      if (item.kind !== 'group' && (!item.name || !item.email)) {
        const other = Object.values(d.people || {}).find((u) => u.id !== d.me) || {};
        setOpen({ ...item, name: other.name || '', email: other.email || '' });
      }
    } catch (e) { say(e.code === 'forbidden' ? tr('You are not part of this conversation.', 'انت مش طرف في المحادثة دي.') : tr('Could not open it.', 'مقدرتش أفتحها.')); }
  };

  const listRef = useRef(null);
  const recRef = useRef(null);
  const chunksRef = useRef([]);
  const discardRef = useRef(false);
  const timerRef = useRef(null);
  const [recording, setRecording] = useState(false);
  const [secs, setSecs] = useState(0);

  useEffect(() => { if (listRef.current) listRef.current.scrollTop = listRef.current.scrollHeight; }, [msgs, view]);
  // والمحادثة مفتوحة: بنسحب الجديد كل ٣ ثواني، وبنقارن بصمة الرسايل والقراءة مع بعض.
  // قبل كده كنا بنقارن عدد الرسايل بس، فعلامة ✓✓ ماكانتش بتتحدث أبدًا لأن القراءة مش بتغير العدد.
  useEffect(() => {
    if (view !== 'thread' || !open) return;
    let stop = false;
    let last = '';
    const sig = (list) => list.map((m) => `${m.id}:${(m.readBy || []).length}`).join('|');
    const pull = async () => {
      if (stop || document.hidden) return;
      try {
        const d = open.kind === 'group' ? await groupThread(open.id) : await threadWith(open.id);
        if (stop) return;
        const next = [...(d.messages || [])].sort((a, b) => String(a.at || '').localeCompare(String(b.at || '')));
        const s = sig(next);
        if (s !== last) { last = s; setMsgs(next); writeCache(open, next); }
        if (d.group) setMeta(d.group);
      } catch {}
    };
    pull();
    const id = setInterval(pull, 3000);
    const onVis = () => { if (!document.hidden) pull(); };
    document.addEventListener('visibilitychange', onVis);
    return () => { stop = true; clearInterval(id); document.removeEventListener('visibilitychange', onVis); };
  }, [view, open && open.id, open && open.kind]);

  const mmss = (n) => `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`;

  const stopTracks = () => { try { streamRef.current?.getTracks?.().forEach((t) => t.stop()); } catch {} try { streamRef.current = null; } catch {} };

  const startRec = async () => {
    setMicErr('');
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setMicErr(tr('This browser cannot record audio, or the page is not on https.', 'المتصفح ده مش بيسجل صوت، أو الصفحة مش على https.'));
      return;
    }
    if (typeof MediaRecorder === 'undefined') {
      setMicErr(tr('This browser does not support recording.', 'المتصفح ده مش بيدعم التسجيل.'));
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const type = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4'].find((t) => { try { return MediaRecorder.isTypeSupported(t); } catch { return false; } });
      const mr = type ? new MediaRecorder(stream, { mimeType: type }) : new MediaRecorder(stream);
      chunksRef.current = [];
      discardRef.current = false;
      mr.ondataavailable = (e) => { if (e.data && e.data.size) chunksRef.current.push(e.data); };
      mr.onerror = (e) => { setMicErr(String((e && e.error && e.error.name) || 'recorder error')); setRecording(false); };
      mr.onstop = async () => {
        stopTracks();
        const duration = Math.max(1, Math.round((Date.now() - startedRef.current) / 1000));
        if (discardRef.current) { setRecording(false); return; }
        const blob = new Blob(chunksRef.current, { type: mr.mimeType || 'audio/webm' });
        if (!blob.size) { setMicErr(tr('Nothing was recorded. Try again.', 'مفيش صوت اتسجل. جرب تاني.')); setRecording(false); return; }
        await uploadVoice(blob, duration);
      };
      recRef.current = mr;
      startedRef.current = Date.now();
      setSecs(0); secsRef.current = 0;
      mr.start(500);
      setRecording(true);
      timerRef.current = setInterval(() => { setSecs((s) => { const n = s + 1; secsRef.current = n; if (n >= 120) { try { recRef.current.stop(); } catch {} } return n; }); }, 1000);
    } catch (e) {
      const name = (e && e.name) || '';
      setMicErr(name === 'NotAllowedError' || name === 'SecurityError'
        ? tr('The microphone is blocked. Allow it from the browser (the lock icon in the address bar), then try again.', 'المايك مرفوض. اسمح به من المتصفح (أيقونة القفل جنب العنوان) وبعدين جرب تاني.')
        : `${tr('The microphone did not start.', 'المايك ماشتغلش.')} ${name || (e && e.message) || ''}`.trim());
      say(tr('Microphone is not available.', 'المايك مش متاح.'));
    }
  };
  const stopRec = () => { clearInterval(timerRef.current); setRecording(false); try { recRef.current.stop(); } catch {} };
  const cancelRec = () => { discardRef.current = true; clearInterval(timerRef.current); setRecording(false); try { recRef.current.stop(); } catch {} };

  const uploadVoice = async (blob, duration) => {
    setBusy(true);
    try {
      const b64 = await new Promise((res, rej) => { const fr = new FileReader(); fr.onload = () => res(String(fr.result).split(',')[1] || ''); fr.onerror = rej; fr.readAsDataURL(blob); });
      const audio = { data: b64, mime: (blob.type || 'audio/webm').split(';')[0], dur: duration };
      if (open.kind === 'group') await groupSend(open.id, '', audio); else await sendTo(open.id, '', audio);
      const d = open.kind === 'group' ? await groupThread(open.id) : await threadWith(open.id);
      setMsgs(d.messages || []); if (d.group) setMeta(d.group);
    } catch (e) { say(e.code === 'too_large' || e.code === 'too_long' ? tr('That voice message is too long.', 'الرسالة الصوتية طويلة زيادة.') : tr('Could not send the voice message.', 'مقدرتش أبعت الرسالة الصوتية.')); }
    setBusy(false);
  };

  const send = async () => {
    const t = text.trim();
    if (!t || !open) return;
    setBusy(true);
    try {
      if (open.kind === 'group') await groupSend(open.id, t); else await sendTo(open.id, t);
      setText('');
      const d = open.kind === 'group' ? await groupThread(open.id) : await threadWith(open.id);
      setMsgs(d.messages || []); writeCache(open, d.messages || []); if (d.group) setMeta(d.group);
    } catch (e) { say(e.code === 'suspended' ? tr('Messaging is blocked on this account.', 'المراسلة موقوفة على الحساب ده.') : tr('Could not send.', 'مقدرتش أبعت.')); }
    setBusy(false);
  };

  const makeGroup = async () => {
    const name = gname.trim();
    if (!name || picked.length < 2) return;
    setBusy(true);
    try { const d = await createGroup(name, picked); setGname(''); setPicked([]); await load(); setView('list'); say(tr('Group created.', 'الجروب اتعمل.')); openThread({ kind: 'group', id: d.group.id, name: d.group.name }); }
    catch (e) { say(tr('Could not create the group. Pick at least two accounts.', 'مقدرتش أعمل الجروب. اختار حسابين على الأقل.')); }
    setBusy(false);
  };

  const leave = async () => {
    if (!open || open.kind !== 'group') return;
    setBusy(true);
    try { await groupLeave(open.id); setView('list'); setOpen(null); await load(); say(tr('You left the group.', 'خرجت من الجروب.')); }
    catch { say(tr('Could not leave.', 'مقدرتش أخرج.')); }
    setBusy(false);
  };
  const addMember = async (id) => {
    if (!open) return;
    try { await groupAdd(open.id, id); const d = await groupThread(open.id); setMeta(d.group); await load(); } catch { say(tr('Could not add.', 'مقدرتش أضيف.')); }
  };
  const removeMember = async (id) => {
    if (!open) return;
    try { await groupRemove(open.id, id); const d = await groupThread(open.id); setMeta(d.group); await load(); } catch { say(tr('Could not remove.', 'مقدرتش أشيل.')); }
  };

  if (view === 'thread' && open) {
    const isOwner = meta?.owner === me;
    const mmss = (n) => `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`;
    return (
      <div className="flex h-[100dvh] flex-col bg-slate-50">
        <div className="shrink-0">
          <Top title={open.kind === 'group' ? open.name : (open.name || tr('Conversation', 'محادثة'))} onBack={() => { setView('list'); setOpen(null); load(); }} />
        </div>
        <div ref={listRef} className="min-h-0 flex-1 overflow-y-auto px-5 pb-3">
          {open.kind === 'group' ? (
            <div className="mb-2 rounded-2xl bg-white p-3 shadow-sm">
              <p className="flex items-center gap-2 text-xs font-semibold text-slate-600"><Users className="h-3.5 w-3.5 text-teal-600" /> {meta?.members?.length || 0} {tr('members', 'عضو')}</p>
              <div className="mt-1 flex flex-wrap gap-1">
                {(meta?.members || []).map((m) => (
                  <span key={m.id} className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] text-slate-700">
                    <span dir="auto">{m.name || m.email}</span>
                    {isOwner && m.id !== me && <button onClick={() => removeMember(m.id)} aria-label={tr('Remove', 'شيل')} className="text-slate-400"><X className="h-3 w-3" /></button>}
                  </span>
                ))}
              </div>
              <div className="mt-2 flex items-center gap-2">
                <button onClick={leave} className="flex items-center gap-1 rounded-full border border-red-200 px-2 py-1 text-[11px] font-semibold text-red-600"><LogOut className="h-3 w-3" /> {tr('Leave group', 'اخرج من الجروب')}</button>
                {isOwner && <button onClick={() => { setView('addmember'); loadDir(''); }} className="flex items-center gap-1 rounded-full border border-teal-600 px-2 py-1 text-[11px] font-semibold text-teal-700"><Plus className="h-3 w-3" /> {tr('Add member', 'ضيف عضو')}</button>}
              </div>
            </div>
          ) : (
            <p dir="ltr" className="mb-2 text-xs text-slate-500">{open.email}</p>
          )}
          <div className="space-y-2">
            {msgs.length === 0 && <p className="rounded-2xl bg-white p-6 text-center text-sm text-slate-400 shadow-sm">{tr('No messages yet. Say hello.', 'مفيش رسائل لسه. ابدأ الكلام.')}</p>}
            {msgs.map((m, idx) => {
              // مين صاحب الرسالة: مقارنة معرّف الحساب الداخل على الجهاز ده، مش الاسم ولا الإيميل
              const mine = !!m.from && m.from === (meId || me);
              const sender = open.kind === 'group' ? ((meta?.members || []).find((x) => x.id === m.from) || {}) : {};
              const day = m.at ? new Date(m.at).toDateString() : '';
              const prevDay = idx > 0 && msgs[idx - 1].at ? new Date(msgs[idx - 1].at).toDateString() : '';
              const readByOther = (m.readBy || []).some((x) => x !== (meId || me));
              return (
                <React.Fragment key={m.id}>
                {day !== prevDay && <p className="my-2 text-center text-[11px] font-semibold text-slate-400">{new Date(m.at).toLocaleDateString(LANG === 'ar' ? 'ar-EG' : 'en-GB', { dateStyle: 'medium' })}</p>}
                <div className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
                  <div className={`max-w-[82%] rounded-2xl px-3 py-2 shadow-sm ${mine ? 'bg-teal-600 text-white' : 'bg-white text-slate-800'}`}>
                    {!mine && <p className="text-[10px] font-bold text-slate-500" dir="auto">{open.kind === 'group' ? (sender.name || sender.email || '') : (open.name || open.email || '')}</p>}
                    {m.audio && (
                      <div className="flex items-center gap-2">
                        <audio controls preload="none" src={`/api/messages?audio=${m.audio.id}`} className="h-9 w-52 max-w-full" />
                      </div>
                    )}
                    {m.audio && <p className={`text-[10px] ${mine ? 'text-teal-100' : 'text-slate-400'}`}>{tr('Voice message', 'رسالة صوتية')} · {mmss(m.audio.dur || 0)}</p>}
                    {m.text && <p dir="auto" className="whitespace-pre-wrap text-sm">{m.text}</p>}
                    <p className={`mt-1 flex items-center gap-1 text-[10px] ${mine ? 'text-teal-100' : 'text-slate-400'}`}>
                      {when(m.at)}
                      {mine && (() => {
                        const delivered = (m.deliveredBy || []).some((x) => x !== (meId || me));
                        if (readByOther) return <span className="text-white" aria-label={tr('Read', 'اتقرت')}>✓✓</span>;
                        if (delivered) return <span className="text-teal-200" aria-label={tr('Delivered', 'وصلت')}>✓✓</span>;
                        return <span className="text-teal-200" aria-label={tr('Sent', 'اتبعتت')}>✓</span>;
                      })()}
                    </p>
                  </div>
                </div>
                </React.Fragment>
              );
            })}
          </div>
          <Footer className="pb-1" />
        </div>
        <div className="shrink-0 border-t border-slate-200 bg-white px-3 py-2" style={{ paddingBottom: 'max(0.5rem, env(safe-area-inset-bottom))' }}>
          {micErr && <p className="mb-1 rounded-lg bg-amber-50 px-2 py-1 text-[11px] text-amber-800" dir="auto">{micErr}</p>}
          {recording ? (
            <div className="flex items-center gap-2">
              <span className="flex items-center gap-1 text-sm font-bold text-red-600"><span className="h-2 w-2 animate-pulse rounded-full bg-red-600" /> {mmss(secs)}</span>
              <span className="flex-1 text-xs text-slate-500">{tr('Recording…', 'بيسجل…')}</span>
              <button onClick={cancelRec} aria-label={tr('Cancel', 'إلغاء')} className="rounded-full bg-slate-100 p-2 text-slate-600"><X className="h-4 w-4" /></button>
              <button onClick={stopRec} disabled={busy} aria-label={tr('Send voice message', 'ابعت الرسالة الصوتية')} className={`rounded-full p-2 text-white ${busy ? 'bg-teal-400' : 'bg-teal-600'}`}><Send className="h-4 w-4" /></button>
            </div>
          ) : (
            <div className="flex items-end gap-2">
              <textarea value={text} onChange={(e) => setText(e.target.value)} rows={1} placeholder={tr('Write a message', 'اكتب رسالة')} dir="auto" className="max-h-28 min-h-[42px] flex-1 resize-none rounded-2xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-teal-500" />
              <button onClick={startRec} disabled={busy} aria-label={tr('Record a voice message', 'سجل رسالة صوتية')} className="rounded-full bg-slate-100 p-2.5 text-slate-600"><Mic className="h-5 w-5" /></button>
              <button onClick={send} disabled={busy || !text.trim()} aria-label={tr('Send', 'ابعت')} className={`rounded-full p-2.5 text-white disabled:opacity-40 ${TEAL}`}><Send className="h-5 w-5" /></button>
            </div>
          )}
        </div>
      </div>
    );
  }

  if (view === 'addmember') {
    return (
      <div className="pb-28">
        <Top title={tr('Add member', 'ضيف عضو')} onBack={() => setView('thread')} />
        <div className="space-y-3 px-5">
          <div className="flex items-center gap-2 rounded-2xl bg-white p-3 shadow-sm">
            <Search className="h-4 w-4 text-slate-400" />
            <input value={q} onChange={(e) => { setQ(e.target.value); loadDir(e.target.value); }} placeholder={tr('Search by name or email', 'دوّر بالاسم أو الإيميل')} dir="auto" className="w-full text-sm outline-none" />
          </div>
          <div className="divide-y divide-slate-100 rounded-2xl bg-white shadow-sm">
            {dir.filter((u) => !(meta?.members || []).some((m) => m.id === u.id)).map((u) => (
              <button key={u.id} onClick={async () => { await addMember(u.id); say(tr('Added.', 'اتضاف.')); }} className="flex w-full items-center gap-3 p-3 text-start">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-teal-50 text-teal-700"><User className="h-4 w-4" /></span>
                <span className="min-w-0"><span className="block truncate text-sm font-medium text-slate-800" dir="auto">{u.name || u.email}</span><span dir="ltr" className="block truncate text-xs text-slate-500">{u.email}</span></span>
              </button>
            ))}
            {dir.length === 0 && <p className="p-4 text-center text-sm text-slate-400">{tr('No accounts match.', 'مفيش حساب بالاسم ده.')}</p>}
          </div>
        </div>
      </div>
    );
  }

  if (view === 'new') {
    const chips = picked.map((id) => dir.find((u) => u.id === id) || { id, name: '', email: '' });
    return (
      <div className="pb-28">
        <Top title={tr('New message', 'رسالة جديدة')} onBack={() => { setView('list'); setPicked([]); setGname(''); setQ(''); setDir([]); }} />
        <div className="space-y-3 px-5">
          <div className="flex items-center gap-2 rounded-2xl bg-white p-3 shadow-sm">
            <Search className="h-4 w-4 text-slate-400" />
            <input autoFocus value={q} onChange={(e) => { const v = e.target.value; setQ(v); if (v.trim().length >= 2) loadDir(v); else setDir([]); }} placeholder={tr('Search by name or email', 'دوّر بالاسم أو الإيميل')} dir="auto" className="w-full text-sm outline-none" />
          </div>
          {picked.length > 0 && (
            <div className="flex flex-wrap gap-1">
              {chips.map((u) => (
                <span key={u.id} className="inline-flex items-center gap-1 rounded-full bg-teal-50 px-2.5 py-1 text-[11px] font-semibold text-teal-800">
                  <span dir="auto">{u.name || u.email}</span>
                  <button onClick={() => setPicked(picked.filter((x) => x !== u.id))} aria-label={tr('Remove', 'شيل')}><X className="h-3 w-3" /></button>
                </span>
              ))}
            </div>
          )}
          {q.trim().length < 2 ? (
            <div className="space-y-2">
              <p className="px-1 text-xs font-semibold text-slate-500">{tr('Recent', 'الأخير')}</p>
              {recent.length === 0 ? (
                <p className="rounded-2xl bg-white p-6 text-center text-sm text-slate-400 shadow-sm">{tr('Type a name or an email to find an account.', 'اكتب اسم أو إيميل عشان تلاقي حساب.')}</p>
              ) : (
                <div className="divide-y divide-slate-100 rounded-2xl bg-white shadow-sm">
                  {recent.map((u) => {
                    const on = picked.includes(u.id);
                    return (
                      <button key={u.id} onClick={() => setPicked(on ? picked.filter((x) => x !== u.id) : [...picked, u.id])} className="flex w-full items-center gap-3 p-3 text-start">
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-teal-50 text-teal-700"><User className="h-4 w-4" /></span>
                        <span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium text-slate-800" dir="auto">{u.name || tr('Account', 'حساب')}</span><span dir="ltr" className="block truncate text-xs text-slate-500">{u.email}</span></span>
                        <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${on ? 'bg-teal-600 text-white' : 'bg-slate-100 text-slate-300'}`}><Check className="h-3 w-3" /></span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          ) : (
            <div className="divide-y divide-slate-100 rounded-2xl bg-white shadow-sm">
              {dir.length === 0 && <p className="p-4 text-center text-sm text-slate-400">{tr('No accounts match.', 'مفيش حساب بالاسم ده.')}</p>}
              {dir.slice(0, 6).map((u) => {
                const on = picked.includes(u.id);
                return (
                  <button key={u.id} onClick={() => setPicked(on ? picked.filter((x) => x !== u.id) : [...picked, u.id])} className="flex w-full items-center gap-3 p-3 text-start">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-teal-50 text-teal-700"><User className="h-4 w-4" /></span>
                    <span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium text-slate-800" dir="auto">{u.name || tr('Account', 'حساب')}</span><span dir="ltr" className="block truncate text-xs text-slate-500">{u.email}</span></span>
                    <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${on ? 'bg-teal-600 text-white' : 'bg-slate-100 text-slate-300'}`}><Check className="h-3 w-3" /></span>
                  </button>
                );
              })}
            </div>
          )}
          {picked.length === 1 && (
            <button onClick={() => openThread({ kind: 'dm', id: chips[0].id, name: chips[0].name, email: chips[0].email })} className={`w-full rounded-xl py-3 font-semibold ${TEAL}`}>{tr('Open the conversation', 'افتح المحادثة')}</button>
          )}
          {picked.length >= 2 && (
            <div className="rounded-2xl bg-white p-3 shadow-sm">
              <label className="text-xs font-semibold text-slate-500">{tr('Group name', 'اسم الجروب')}</label>
              <input value={gname} onChange={(e) => setGname(e.target.value)} placeholder={tr('Family, work team…', 'العيلة، فريق الشغل…')} dir="auto" className="mt-1 w-full rounded-xl border border-slate-200 p-2.5 text-sm outline-none focus:border-teal-500" />
              <button disabled={busy || !gname.trim()} onClick={makeGroup} className={`mt-2 w-full rounded-xl py-2.5 text-sm font-semibold disabled:opacity-50 ${TEAL}`}>{tr('Create group with', 'اعمل جروب مع')} {picked.length} {tr('people', 'أشخاص')}</button>
            </div>
          )}
          <p className="text-[11px] text-slate-400">{tr('One account opens a private conversation; two or more make a group. Only names and emails are shown.', 'حساب واحد بيفتح محادثة خاصة؛ اتنين أو أكتر بيعملوا جروب. بيظهر الاسم والإيميل بس.')}</p>
        </div>
      </div>
    );
  }

  const listTerm = q.trim().toLowerCase();
  const visible = rows
    .filter((c) => (tab === 'unread' ? c.unread > 0 : tab === 'groups' ? c.kind === 'group' : true))
    .filter((c) => !listTerm || `${c.name || ''} ${c.email || ''}`.toLowerCase().includes(listTerm));
  const counts = { all: rows.length, unread: rows.filter((c) => c.unread > 0).length, groups: rows.filter((c) => c.kind === 'group').length };
  return (
    <div className="pb-28">
      <Top title={tr('Messages', 'الرسائل')} onBack={onBack} />
      <div className="space-y-3 px-5">
        <div className="flex items-center gap-2 rounded-2xl bg-white px-3 py-2.5 shadow-sm">
          <Search className="h-4 w-4 text-slate-400" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={tr('Search conversations', 'دوّر في المحادثات')} dir="auto" className="w-full bg-transparent text-sm outline-none" />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {[['all', tr('All', 'الكل'), counts.all], ['unread', tr('Unread', 'غير مقروءة'), counts.unread], ['groups', tr('Groups', 'المجموعات'), counts.groups]].map(([k, l, n]) => (
            <button key={k} onClick={() => setTab(k)} className={`rounded-full px-3 py-1.5 text-xs font-semibold ${tab === k ? 'bg-teal-600 text-white' : 'bg-white text-slate-600 shadow-sm'}`}>{l} <span className={tab === k ? 'text-teal-100' : 'text-slate-400'}>{n}</span></button>
          ))}
        </div>
        <div className="divide-y divide-slate-100 overflow-hidden rounded-2xl bg-white shadow-sm">
          {visible.length === 0 && <p className="p-6 text-center text-sm text-slate-400">{tr('No conversations yet.', 'مفيش محادثات لسه.')}</p>}
          {visible.map((c) => (
            <button key={c.kind + c.id} onClick={() => openThread(c)} className="flex w-full items-center gap-3 px-3 py-3 text-start active:bg-slate-50">
              <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-sm font-bold ${c.kind === 'group' ? 'bg-teal-50 text-teal-700' : 'bg-slate-100 text-slate-600'}`}>
                {c.kind === 'group' ? <Users className="h-5 w-5" /> : (c.name || c.email || '?').trim()[0]}
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-center justify-between gap-2">
                  <span className="truncate text-[15px] font-semibold text-slate-800" dir="auto">{c.kind === 'group' ? `${c.name} · ${c.members}` : (c.name || c.email)}</span>
                  <span className="shrink-0 text-[11px] text-slate-400">{when(c.last?.at)}</span>
                </span>
                <span className="mt-0.5 flex items-center justify-between gap-2">
                  <span dir="auto" className="truncate text-[13px] text-slate-500">
                    {c.last?.mine && (c.last?.read
                      ? <Check className="me-1 inline h-3.5 w-3.5 text-sky-600" aria-label={tr('Read', 'اتقرت')} />
                      : c.last?.delivered
                        ? <Check className="me-1 inline h-3.5 w-3.5 text-teal-500" aria-label={tr('Delivered', 'وصلت')} />
                        : <Check className="me-1 inline h-3.5 w-3.5 text-slate-400" aria-label={tr('Sent', 'اتبعتت')} />)}
                    {c.kind === 'group' && !c.last?.mine && c.last?.fromName ? `${c.last.fromName}: ` : ''}{c.last?.text}
                  </span>
                  {c.unread > 0 && <span className="shrink-0 rounded-full bg-teal-600 px-2 py-0.5 text-[10px] font-bold text-white">{c.unread}</span>}
                </span>
              </span>
            </button>
          ))}
        </div>
        <button onClick={async () => { setView('new'); setQ(''); setPicked([]); setGname(''); setDir([]); try { setRecent((await recentContacts()).accounts || []); } catch { setRecent([]); } }} className={`flex w-full items-center justify-center gap-2 rounded-xl py-3 font-semibold ${TEAL}`}><Plus className="h-4 w-4" /> {tr('New message or group', 'رسالة أو جروب جديد')}</button>
        <p className="text-[11px] text-slate-400">{tr('Messages stay inside CareMate and never go by email. Only the people in a conversation can read it.', 'الرسائل جوه CareMate ومابتتبعتش على الإيميل. اللي في المحادثة بس هما اللي يقدروا يقراوا.')}</p>
      </div>
      <Footer />
    </div>
  );
}
