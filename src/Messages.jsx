// رسائل بين الحسابات: اختار حساب وابعت له، وشوف الخيوط اللي انت طرف فيها بس
import { tr, LANG } from './i18n.js';
import React, { useEffect, useState } from 'react';
import { MessageSquare, Send, Search, ChevronLeft, Plus, User } from 'lucide-react';
import { TEAL, Top } from './ui.jsx';
import { directory, myConversations, threadWith, sendTo } from './messages.js';

const when = (ts) => (ts ? new Date(ts).toLocaleString(LANG === 'ar' ? 'ar-EG' : 'en-GB', { dateStyle: 'short', timeStyle: 'short' }) : '');

export default function Messages({ onBack, say }) {
  const [view, setView] = useState('list'); // list | new | thread
  const [rows, setRows] = useState([]);
  const [dir, setDir] = useState([]);
  const [q, setQ] = useState('');
  const [peer, setPeer] = useState(null);
  const [msgs, setMsgs] = useState([]);
  const [me, setMe] = useState('');
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);

  const loadList = async () => { try { setRows((await myConversations()).conversations || []); } catch { say(tr('Could not load your messages.', 'مقدرتش أجيب رسائلك.')); } };
  const loadDir = async (term) => { try { setDir((await directory(term)).accounts || []); } catch {} };
  const openThread = async (person) => {
    setPeer(person); setView('thread'); setMsgs([]);
    try { const d = await threadWith(person.id); setMsgs(d.messages || []); setMe(d.me || ''); } catch (e) { say(e.code === 'forbidden' ? tr('You are not part of this conversation.', 'انت مش طرف في المحادثة دي.') : tr('Could not open the conversation.', 'مقدرتش أفتح المحادثة.')); }
  };
  useEffect(() => { loadList(); }, []);

  const send = async () => {
    const t = text.trim();
    if (!t || !peer) return;
    setBusy(true);
    try { await sendTo(peer.id, t); setText(''); const d = await threadWith(peer.id); setMsgs(d.messages || []); }
    catch (e) { say(e.code === 'suspended' ? tr('Messaging is blocked on one of these accounts.', 'المراسلة موقوفة على واحد من الحسابين.') : tr('Could not send.', 'مقدرتش أبعت.')); }
    setBusy(false);
  };

  if (view === 'thread') {
    return (
      <div className="pb-28">
        <Top title={peer?.name || peer?.email || tr('Conversation', 'محادثة')} onBack={() => { setView('list'); setPeer(null); loadList(); }} />
        <div className="px-5">
          <p dir="ltr" className="mb-2 text-xs text-slate-500">{peer?.email}</p>
          <div className="space-y-2">
            {msgs.length === 0 && <p className="rounded-2xl bg-white p-6 text-center text-sm text-slate-400 shadow-sm">{tr('No messages yet. Say hello.', 'مفيش رسائل لسه. ابدأ الكلام.')}</p>}
            {msgs.map((m) => {
              const mine = m.from === me;
              return (
                <div key={m.id} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
                  <div className={`max-w-[80%] rounded-2xl px-3 py-2 shadow-sm ${mine ? 'bg-teal-600 text-white' : 'bg-white text-slate-800'}`}>
                    <p dir="auto" className="whitespace-pre-wrap text-sm">{m.text}</p>
                    <p className={`mt-1 text-[10px] ${mine ? 'text-teal-100' : 'text-slate-400'}`}>{when(m.at)}</p>
                  </div>
                </div>
              );
            })}
          </div>
          <div className="mt-3 rounded-2xl bg-white p-3 shadow-sm">
            <textarea value={text} onChange={(e) => setText(e.target.value)} rows={2} placeholder={tr('Write a message', 'اكتب رسالة')} dir="auto" className="w-full resize-none rounded-xl border border-slate-200 p-3 text-sm outline-none focus:border-teal-500" />
            <button disabled={busy || !text.trim()} onClick={send} className={`mt-2 flex w-full items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-semibold disabled:opacity-50 ${TEAL}`}><Send className="h-4 w-4" /> {busy ? tr('Sending…', 'بيبعت…') : tr('Send', 'ابعت')}</button>
          </div>
        </div>
      </div>
    );
  }

  if (view === 'new') {
    return (
      <div className="pb-28">
        <Top title={tr('New message', 'رسالة جديدة')} onBack={() => setView('list')} />
        <div className="space-y-3 px-5">
          <div className="flex items-center gap-2 rounded-2xl bg-white p-3 shadow-sm">
            <Search className="h-4 w-4 text-slate-400" />
            <input value={q} onChange={(e) => { setQ(e.target.value); loadDir(e.target.value); }} placeholder={tr('Search by name or email', 'دوّر بالاسم أو الإيميل')} dir="auto" className="w-full text-sm outline-none" />
          </div>
          <div className="divide-y divide-slate-100 rounded-2xl bg-white shadow-sm">
            {dir.length === 0 && <p className="p-4 text-center text-sm text-slate-400">{tr('No accounts match.', 'مفيش حساب بالاسم ده.')}</p>}
            {dir.map((u) => (
              <button key={u.id} onClick={() => openThread(u)} className="flex w-full items-center gap-3 p-3 text-start">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-teal-50 text-teal-700"><User className="h-4 w-4" /></span>
                <span className="min-w-0">
                  <span className="block truncate text-sm font-medium text-slate-800" dir="auto">{u.name || tr('Account', 'حساب')}</span>
                  <span dir="ltr" className="block truncate text-xs text-slate-500">{u.email}</span>
                </span>
              </button>
            ))}
          </div>
          <p className="text-[11px] text-slate-400">{tr('Only names and emails are shown here. Nothing else about an account is visible.', 'بيظهر هنا الاسم والإيميل بس. مفيش أي حاجة تانية عن الحساب ظاهرة.')}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="pb-28">
      <Top title={tr('Messages', 'الرسائل')} onBack={onBack} />
      <div className="space-y-3 px-5">
        <button onClick={() => { setView('new'); setQ(''); loadDir(''); }} className={`flex w-full items-center justify-center gap-2 rounded-xl py-3 font-semibold ${TEAL}`}><Plus className="h-4 w-4" /> {tr('New message', 'رسالة جديدة')}</button>
        <div className="divide-y divide-slate-100 rounded-2xl bg-white shadow-sm">
          {rows.length === 0 && <p className="p-6 text-center text-sm text-slate-400">{tr('No conversations yet.', 'مفيش محادثات لسه.')}</p>}
          {rows.map((c) => (
            <button key={c.pair} onClick={() => openThread(c.with)} className="flex w-full items-center gap-3 p-3 text-start">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-600"><MessageSquare className="h-4 w-4" /></span>
              <span className="min-w-0 flex-1">
                <span className="flex items-center justify-between gap-2">
                  <span className="truncate text-sm font-semibold text-slate-800" dir="auto">{c.with.name || c.with.email}</span>
                  <span className="shrink-0 text-[10px] text-slate-400">{when(c.last.at)}</span>
                </span>
                <span className="mt-0.5 flex items-center justify-between gap-2">
                  <span dir="auto" className="truncate text-xs text-slate-500">{c.last.mine ? `${tr('You: ', 'انت: ')}` : ''}{c.last.text}</span>
                  {c.unread > 0 && <span className="shrink-0 rounded-full bg-teal-600 px-2 py-0.5 text-[10px] font-bold text-white">{c.unread}</span>}
                </span>
              </span>
            </button>
          ))}
        </div>
        <p className="text-[11px] text-slate-400">{tr('Messages stay inside CareMate and never go by email. Only you and the account you write to can read a conversation.', 'الرسائل جوه CareMate ومابتتبعتش على الإيميل. انت والحساب اللي بتبعتله بس اللي يقدروا يقراوا المحادثة.')}</p>
      </div>
    </div>
  );
}
