import { tr, LANG, switchLang } from './i18n.js';
import React, { useState, useEffect, useRef } from 'react';
import { Send, Mic, Square, Volume2, Copy, Trash2, Phone, ImagePlus, X } from 'lucide-react';
import { TEAL, Top } from './ui.jsx';
import { askAI, prepareFile, toPayload } from './ai.js';
import { canRecord, startListening, isSpeaking, speak, stopSpeaking, unlockSpeech } from './speech.js';

const IDEAS = [
  tr('Summarize my medical history', 'لخّص لي تاريخي المرضي'),
  tr('Do my medicines conflict with my allergies?', 'في تعارض بين أدويتي والحساسية؟'),
  tr('What should I ask the doctor next visit?', 'أسأل الدكتور عن إيه في الزيارة الجاية؟'),
];

// كلمات ممكن تدل على طوارئ: بنظهر زر الإسعاف فورًا من غير ما نستنى رد المساعد
const URGENT = /(ألم|الم|وجع)[^.]{0,15}صدر|صدري (بيوجعني|واجعني)|(مش|مو) قادر[ةه]? [أا]تنفس|ضيق (في )?(ال)?(نفس|تنفس)|[إا]غماء|[أا]غمى|نزيف|جلطة|جرعة (زيادة|زائدة)|[أا]نتحر|[أا]موت نفسي|[أا][ذئ]ي نفسي|chest pain|can'?t breathe|trouble breathing|fainted|heavy bleeding|stroke|overdose|suicid|kill myself|hurt myself/i;

export default function Assistant({ chat, setChat, record, question, onSent, onBack }) {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [img, setImg] = useState(null); // صورة مرفقة مع السؤال
  const fileRef = useRef(null);
  const pickImage = async (e) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    try {
      const dataUrl = await prepareFile(f);
      setImg({ dataUrl, name: f.name });
      setError('');
    } catch (err) { setError(err.message); }
  };
  const end = useRef(null);
  useEffect(() => { end.current?.scrollIntoView({ block: 'end' }); }, [chat, busy, error]);

  // المايك بيفتح بالضغط عليه بس، وGemini بيعرف لغة كل جملة، مهما كانت لغة التطبيق
  const [micOn, setMicOn] = useState(false);
  const [hearing, setHearing] = useState(false);
  const [pending, setPending] = useState(0); // جمل لسه بتتكتب
  const mic = useRef(null);
  const flush = useRef(false);
  const queue = useRef(Promise.resolve()); // عشان الجمل تتكتب بترتيبها
  const voiced = useRef(false); // الرسالة جاية من فويس؟ يبقى الرد يتقال بالصوت
  const working = useRef(false);
  working.current = busy;
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => { alive.current = false; stopSpeaking(); };
  }, []);

  const addPhrase = (audio) => {
    setPending((n) => n + 1);
    const result = audio().then((file) => askAI({ task: 'transcribe', file }));
    result.catch(() => {});
    queue.current = queue.current.then(async () => {
      try {
        const { text: said } = await result;
        if (alive.current) {
          voiced.current = true;
          setText((old) => `${old.trim()} ${said}`.trim());
        }
      } catch (e) {
        // no_answer هنا معناها إن مفيش كلام في المقطع
        if (e.code !== 'no_answer') { setError(e.message); setMicOn(false); }
      }
      setPending((n) => n - 1);
    });
  };

  useEffect(() => {
    if (!micOn) return;
    let closed = false;
    const blocked = () => {
      setMicOn(false);
      setError(tr('Press the mic and allow microphone access.', 'اضغط على المايك واسمح باستخدامه.'));
    };
    startListening({
      // ما نسمعش وإحنا بنبعت أو المساعد بيتكلم، عشان ما يكتبش كلامه هو
      paused: () => working.current || isSpeaking() || document.hidden,
      onPhrase: addPhrase,
      onVoice: setHearing,
      onIdle: () => setMicOn(false),
      onBlocked: blocked,
    }).then((session) => {
      if (closed) return session.stop(false);
      mic.current = session;
    }, () => { if (!closed) blocked(); });
    return () => {
      closed = true;
      mic.current?.stop(flush.current && alive.current);
      mic.current = null;
      flush.current = false;
    };
  }, [micOn]);

  const toggleMic = () => {
    setError('');
    if (micOn) { flush.current = true; return setMicOn(false); }
    stopSpeaking(); unlockSpeech(); setMicOn(true);
  };
  const writing = hearing || pending > 0;
  // عداد ثواني واضح وقت الانتظار: قبل كده الشاشة كانت بتقف من غير أي إشارة إن فيه حاجة بتحصل
  const [waited, setWaited] = useState(0);
  useEffect(() => {
    if (!busy) { setWaited(0); return undefined; }
    const id = setInterval(() => setWaited((w) => w + 1), 1000);
    return () => clearInterval(id);
  }, [busy]);

  const sent = useRef(false);
  const send = async (q, spoken = false) => {
    q = (q || '').trim();
    const pic = img;
    if ((!q && !pic) || busy) return;
    const ask = q || tr('Read this and tell me what is in it', 'اقرا الصورة دي وقولي فيها إيه');
    working.current = true;
    setMicOn(false);
    const next = [...chat, { role: 'user', content: pic ? `${ask} 📷` : ask }];
    setChat(next); setText(''); setImg(null); setError(''); setBusy(true);
    voiced.current = false;
    try {
      const { text: reply } = await askAI({
        task: 'chat',
        messages: next,
        record: { ...record, now: new Date().toString() },
        ...(pic ? { file: toPayload(pic.dataUrl) } : {}),
      });
      setChat([...next, { role: 'assistant', content: reply }]);
      if (spoken && alive.current) speak(reply);
    } catch (e) {
      setChat(chat); setText(q); setImg(pic); setError(e.message);
      voiced.current = spoken;
    }
    setBusy(false);
  };

  // السؤال المكتوب في الشاشة الرئيسية بيتبعت أول ما الشاشة تفتح (مرة واحدة)
  useEffect(() => {
    if (!question || sent.current) return;
    sent.current = true;
    onSent();
    send(question);
  }, []);

  const urgent = URGENT.test(`${[...chat].reverse().find((m) => m.role === 'user')?.content || ''} ${text}`);
  const clear = () => {
    if (window.confirm(tr('Clear this conversation?', 'تمسح المحادثة؟'))) { stopSpeaking(); setChat([]); setError(''); }
  };

  return (
    <div className="min-h-screen flex flex-col">
      <Top title="AI Assistant" onBack={onBack} right={chat.length > 0 && !busy && <button onClick={clear} aria-label={tr('Clear chat', 'مسح المحادثة')} className="p-1 text-slate-400"><Trash2 className="w-5 h-5" /></button>} />
      {urgent && <a role="alert" href="tel:123" className="mx-5 mb-2 flex items-center justify-center gap-2 rounded-xl bg-red-600 py-3 font-bold text-white"><Phone className="w-5 h-5" /> {tr('Urgent? Call 123 now', 'حالة طارئة؟ اتصل بالإسعاف 123')}</a>}
      <p className="mx-5 rounded-xl bg-amber-50 p-3 text-xs text-amber-800">
        {tr('The assistant is not a doctor and can be wrong. Your questions, voice, medical history and medicines are sent to an external AI service, and on the free tier the provider may use them to improve its products. While the mic is red, any speech it hears is sent. In an emergency call 123.', 'المساعد مش دكتور وممكن يغلط. أسئلتك وصوتك وتاريخك المرضي وأدويتك بتتبعت لخدمة ذكاء اصطناعي خارجية، وفي الباقة المجانية مقدم الخدمة ممكن يستخدمها في تحسين منتجاته. طول ما المايك أحمر، أي كلام بيسمعه بيتبعت. في الطوارئ اتصل بالإسعاف 123.')}
      </p>
      <div className="flex-1 px-5 py-4 space-y-2">
        {chat.length === 0 && IDEAS.map((q) => (
          <button key={q} onClick={() => send(q)} className="block w-full rounded-xl bg-white p-3 text-sm text-start shadow-sm">{q}</button>
        ))}
        {chat.map((m, i) => (
          <p key={i} dir="auto" className={`w-fit max-w-[85%] whitespace-pre-wrap rounded-2xl px-4 py-2 text-sm ${m.role === 'user' ? 'ml-auto bg-teal-600 text-white' : 'bg-white shadow-sm'}`}>{m.content}
            {m.role === 'assistant' && (
              <span className="mt-1 flex gap-3 text-teal-600">
                {window.speechSynthesis && <button aria-label={tr('Read aloud')} onClick={() => speak(m.content)}><Volume2 className="w-4 h-4" /></button>}
                {window.speechSynthesis && <button aria-label={tr('Stop reading', 'وقف القراءة')} onClick={stopSpeaking}><Square className="w-4 h-4" /></button>}
                <button aria-label={tr('Copy', 'نسخ')} onClick={() => navigator.clipboard?.writeText(m.content)}><Copy className="w-4 h-4" /></button>
              </span>
            )}
          </p>
        ))}
        {writing && <p className="text-sm text-teal-600">{tr('Listening...', 'بسمعك...')}</p>}
        {busy && !writing && <p className="text-sm text-teal-600">{tr('Thinking', 'بيفكر')} · {waited}s</p>}
        {busy && <p className="text-sm text-slate-400">...</p>}
        {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
        <div ref={end} className="h-20" />
      </div>
      {img && (
        <div className="fixed bottom-[68px] left-1/2 -translate-x-1/2 w-full max-w-md md:max-w-2xl lg:max-w-4xl px-3">
          <div className="flex items-center gap-2 rounded-xl bg-white p-2 shadow ring-1 ring-slate-200">
            <img src={img.dataUrl} alt="" className="h-12 w-12 rounded-lg object-cover" />
            <p className="min-w-0 flex-1 truncate text-xs text-slate-600" dir="auto">{img.name}</p>
            <button type="button" aria-label={tr('Remove image', 'شيل الصورة')} onClick={() => setImg(null)} className="rounded-lg p-1 text-slate-400"><X className="w-4 h-4" /></button>
          </div>
        </div>
      )}
      <form onSubmit={(e) => { e.preventDefault(); if (writing) return; if (voiced.current) { stopSpeaking(); unlockSpeech(); } send(text, voiced.current); }} className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-md md:max-w-2xl lg:max-w-4xl bg-white border-t border-slate-200 flex gap-2 p-3">
        {canRecord && (
          <button type="button" aria-label={micOn ? 'Stop' : 'Speak'} onClick={toggleMic} className={`rounded-xl px-3 ${micOn ? 'bg-red-600 text-white' : 'border border-slate-200'}`}>{micOn ? <Square className="w-5 h-5" /> : <Mic className="w-5 h-5" />}</button>
        )}
        <input ref={fileRef} type="file" accept="image/*" onChange={pickImage} className="hidden" />
        <button type="button" aria-label={tr('Attach a photo', 'ارفع صورة')} onClick={() => fileRef.current?.click()} className={`rounded-xl px-3 ${img ? 'bg-teal-50 text-teal-700' : 'border border-slate-200'}`}><ImagePlus className="w-5 h-5" /></button>
        <input aria-label={tr('Your question')} dir="auto" value={text} onChange={(e) => { setText(e.target.value); if (!e.target.value) voiced.current = false; }} placeholder={writing ? tr('Listening...', 'بسمعك...') : tr('Type your question...', 'اكتب سؤالك...')} className="min-w-0 flex-1 rounded-xl border border-slate-200 px-4 py-2 outline-none focus:border-teal-500" />
        <button aria-label={tr('Send')} disabled={busy || writing} className={`rounded-xl px-4 disabled:opacity-50 ${TEAL}`}><Send className="w-5 h-5" /></button>
      </form>
    </div>
  );
}
