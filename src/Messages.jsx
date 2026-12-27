// رسائل الإدارة: الخيط اللي بين الحساب وصاحب التطبيق، والرد من جوه التطبيق
import { tr, LANG } from './i18n.js';
import React, { useEffect, useState } from 'react';
import { MessageSquare, Send } from 'lucide-react';
import { TEAL, Top, Area } from './ui.jsx';
import { myThread, sendToAdmin } from './messages.js';

const when = (ts) => (ts ? new Date(ts).toLocaleString(LANG === 'ar' ? 'ar-EG' : 'en-GB', { dateStyle: 'medium', timeStyle: 'short' }) : '');

export default function Messages({ onBack, say }) {
  const [list, setList] = useState([]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const load = async () => { try { setList((await myThread()).messages || []); } catch { say(tr('Could not load the messages.', 'مقدرتش أجيب الرسائل.')); } };
  useEffect(() => { load(); }, []);
  const send = async () => {
    const t = text.trim();
    if (!t) return;
    setBusy(true);
    try { await sendToAdmin(t); setText(''); await load(); say(tr('Sent.', 'اتبعتت.')); }
    catch { say(tr('Could not send.', 'مقدرتش أبعت.')); }
    setBusy(false);
  };
  return (
    <div className="pb-28">
      <Top title={tr('Messages', 'الرسائل')} onBack={onBack} />
      <div className="px-5 space-y-3">
        <p className="rounded-2xl bg-white p-4 text-sm text-slate-600 shadow-sm">{tr('This is a private thread between you and the CareMate team. Replies come here, not by email.', 'ده خيط خاص بينك وبين فريق CareMate. الردود بتيجي هنا، مش على الإيميل.')}</p>
        {list.length === 0 ? (
          <p className="rounded-2xl bg-white p-6 text-center text-sm text-slate-400 shadow-sm">{tr('No messages yet.', 'مفيش رسائل لسه.')}</p>
        ) : list.map((m) => (
          <div key={m.id} className={`rounded-2xl p-3 shadow-sm ${m.from === 'admin' ? 'bg-teal-50' : 'bg-white'}`}>
            <p className="flex items-center gap-1 text-xs font-semibold text-teal-700"><MessageSquare className="h-3.5 w-3.5" /> {m.from === 'admin' ? tr('CareMate team', 'فريق CareMate') : tr('You', 'انت')} · <span className="font-normal text-slate-400">{when(m.at)}</span></p>
            <p dir="auto" className="mt-1 whitespace-pre-wrap text-sm text-slate-800">{m.text}</p>
          </div>
        ))}
        <div className="rounded-2xl bg-white p-4 shadow-sm">
          <Area label={tr('Write a reply', 'اكتب رد')} value={text} onChange={(e) => setText(e.target.value)} />
          <button disabled={busy || !text.trim()} onClick={send} className={`mt-2 flex w-full items-center justify-center gap-2 rounded-xl py-3 font-semibold disabled:opacity-50 ${TEAL}`}><Send className="h-4 w-4" /> {busy ? tr('Sending…', 'بيبعت…') : tr('Send', 'ابعت')}</button>
        </div>
      </div>
    </div>
  );
}
