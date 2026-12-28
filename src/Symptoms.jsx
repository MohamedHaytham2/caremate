// متابعة الأعراض اليومية: تسجيل العرض، مكانه على رسم الجسم، شدته، وقته ومدته،
// مع ملاحظات وصورة وتسجيل صوتي، ومتابعة تطور الأعراض بمرور الوقت.
import { tr, fmtDate } from './i18n.js';
import React, { useEffect, useRef, useState } from 'react';
import { Plus, Trash2, Mic, Square, Camera, X, Activity } from 'lucide-react';
import { TEAL, Field, Area, Top } from './ui.jsx';
import { prepareFile } from './ai.js';

const COMMON = [
  ['headache', 'Headache', 'صداع'],
  ['dizziness', 'Dizziness', 'دوخة'],
  ['nausea', 'Nausea', 'غثيان'],
  ['vomiting', 'Vomiting', 'قيء'],
  ['breath', 'Shortness of breath', 'ضيق تنفس'],
  ['chestpain', 'Chest pain', 'ألم في الصدر'],
  ['abdomen', 'Abdominal pain', 'ألم في البطن'],
  ['fatigue', 'Fatigue', 'إرهاق'],
];

const label = (s) => (s === 'other' ? tr('Other', 'حاجة تانية') : tr(...(COMMON.find((c) => c[0] === s)?.slice(1) || ['Symptom', 'عرض'])));
export const symptomLabel = label;

const REGION_LABEL = {
  head: ['Head', 'الرأس'],
  neck: ['Neck', 'الرقبة'],
  chest: ['Chest', 'الصدر'],
  belly: ['Upper belly', 'أعلى البطن'],
  pelvis: ['Lower belly', 'أسفل البطن'],
  upperBack: ['Upper back', 'أعلى الظهر'],
  lowerBack: ['Lower back', 'أسفل الظهر'],
  armL: ['Left arm', 'الذراع الشمال'],
  armR: ['Right arm', 'الذراع اليمين'],
  legL: ['Left leg', 'الرجل الشمال'],
  legR: ['Right leg', 'الرجل اليمين'],
};

const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const today = () => ymd(new Date());
const nowTime = () => { const d = new Date(); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
const daysAgo = (n) => { const d = new Date(); d.setDate(d.getDate() - n); return ymd(d); };

const level = (v) => (v >= 7 ? ['Severe', 'شديد', '#dc2626'] : v >= 4 ? ['Moderate', 'متوسط', '#d97706'] : v >= 1 ? ['Mild', 'خفيف', '#0d9488'] : ['None', 'مفيش', '#64748b']);

function BodyMap({ view, setView, selected, toggle }) {
  const on = (k) => selected.includes(k);
  const fill = (k) => (on(k) ? '#0d9488' : '#e2e8f0');
  const shape = (k, props) => (
    <g key={k} onClick={() => toggle(k)} style={{ cursor: 'pointer' }} role="button" aria-label={tr(...REGION_LABEL[k])} aria-pressed={on(k)}>
      <rect {...props} fill={fill(k)} stroke="#94a3b8" strokeWidth="1" rx={props.rx ?? 8} />
    </g>
  );
  const head = (k) => (
    <g key={k} onClick={() => toggle(k)} style={{ cursor: 'pointer' }} role="button" aria-label={tr(...REGION_LABEL[k])} aria-pressed={on(k)}>
      <circle cx="100" cy="42" r="26" fill={fill(k)} stroke="#94a3b8" strokeWidth="1" />
    </g>
  );
  return (
    <div>
      <div className="mb-2 flex gap-2">
        {[['front', 'Front', 'أمام'], ['back', 'Back', 'خلف']].map(([v, en, ar]) => (
          <button type="button" key={v} onClick={() => setView(v)} className={`rounded-full px-3 py-1 text-xs font-semibold ${view === v ? 'bg-teal-600 text-white' : 'bg-slate-100 text-slate-600'}`}>{tr(en, ar)}</button>
        ))}
      </div>
      <svg viewBox="0 0 200 400" className="mx-auto h-72 w-auto" aria-label={tr('Body map', 'رسم الجسم')}>
        {head('head')}
        {shape('neck', { x: 90, y: 66, width: 20, height: 12, rx: 4 })}
        {view === 'front' ? (
          <>
            {shape('chest', { x: 62, y: 76, width: 76, height: 58 })}
            {shape('belly', { x: 68, y: 136, width: 64, height: 34 })}
            {shape('pelvis', { x: 70, y: 172, width: 60, height: 34 })}
          </>
        ) : (
          <>
            {shape('upperBack', { x: 62, y: 76, width: 76, height: 94 })}
            {shape('lowerBack', { x: 70, y: 172, width: 60, height: 34 })}
          </>
        )}
        {shape('armL', { x: 40, y: 82, width: 18, height: 96, rx: 9 })}
        {shape('armR', { x: 142, y: 82, width: 18, height: 96, rx: 9 })}
        {shape('legL', { x: 72, y: 208, width: 24, height: 150, rx: 10 })}
        {shape('legR', { x: 104, y: 208, width: 24, height: 150, rx: 10 })}
      </svg>
      <p className="mt-1 text-center text-xs text-slate-500">{tr('Tap where it hurts.', 'دوس على مكان الألم.')}</p>
      {selected.length > 0 && (
        <div className="mt-2 flex flex-wrap justify-center gap-1">
          {selected.map((k) => (
            <button type="button" key={k} onClick={() => toggle(k)} className="rounded-full bg-teal-50 px-2 py-1 text-xs text-teal-800">{tr(...REGION_LABEL[k])} ✕</button>
          ))}
        </div>
      )}
    </div>
  );
}

export default function Symptoms({ list, setList, onBack, say }) {
  const [view, setView] = useState('list');
  const [bodyView, setBodyView] = useState('front');
  const [form, setForm] = useState({ date: today(), time: nowTime(), severity: 3, regions: [], durationUnit: 'hours' });
  const [recording, setRecording] = useState(false);
  const mr = useRef(null);
  const chunks = useRef([]);
  const timer = useRef(null);

  useEffect(() => () => { try { mr.current?.stop(); } catch {} clearTimeout(timer.current); }, []);

  const toggleRegion = (k) => setForm((f) => ({ ...f, regions: f.regions.includes(k) ? f.regions.filter((x) => x !== k) : [...f.regions, k] }));

  const startRec = async () => {
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) return say(tr('Recording is not available on this device.', 'التسجيل الصوتي مش متاح على الجهاز ده.'));
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      chunks.current = [];
      const m = new MediaRecorder(stream);
      m.ondataavailable = (e) => { if (e.data.size) chunks.current.push(e.data); };
      m.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunks.current, { type: chunks.current[0]?.type || 'audio/webm' });
        const r = new FileReader();
        r.onload = () => {
          if (r.result.length > 1400000) return say(tr('The recording is too long. Keep it under 30 seconds.', 'التسجيل طويل. خليه أقل من ٣٠ ثانية.'));
          setForm((f) => ({ ...f, audio: r.result }));
        };
        r.readAsDataURL(blob);
      };
      m.start();
      mr.current = m;
      setRecording(true);
      timer.current = setTimeout(() => { try { m.stop(); } catch {} setRecording(false); }, 30000);
    } catch {
      say(tr('The microphone is blocked. Allow it in the browser settings.', 'المايك مقفول. اسمح بيه من إعدادات المتصفح.'));
    }
  };
  const stopRec = () => { try { mr.current?.stop(); } catch {} clearTimeout(timer.current); setRecording(false); };

  const pickPhoto = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const data = await prepareFile(file);
      if (data.length > 1400000) return say(tr('The photo is too large.', 'الصورة كبيرة جدًا.'));
      setForm((f) => ({ ...f, photo: data }));
    } catch (err) { say(err.message); }
  };

  const save = (e) => {
    e.preventDefault();
    if (!form.symptom) return say(tr('Choose the symptom.', 'اختار العرض.'));
    if (form.symptom === 'other' && !String(form.name || '').trim()) return say(tr('Write the symptom name.', 'اكتب اسم العرض.'));
    const entry = {
      id: Date.now(),
      date: form.date || today(),
      time: form.time || nowTime(),
      symptom: form.symptom,
      name: form.symptom === 'other' ? String(form.name).trim() : '',
      severity: Number(form.severity) || 0,
      regions: form.regions || [],
      duration: form.duration === '' || form.duration == null ? '' : Number(form.duration),
      durationUnit: form.durationUnit || 'hours',
      notes: String(form.notes || '').trim(),
      photo: form.photo || '',
      audio: form.audio || '',
      createdAt: new Date().toISOString(),
    };
    const next = [...list, entry];
    if (JSON.stringify(next).length > 3500000) return say(tr('Not enough space. Delete an old entry or its photo.', 'مفيش مساحة كفاية. امسح سجل قديم أو صورته.'));
    setList(next);
    setForm({ date: today(), time: nowTime(), severity: 3, regions: [], durationUnit: 'hours' });
    setView('list');
    say(tr('Symptom saved', 'اتسجل العرض'));
  };

  const entries = [...list].sort((a, b) => `${b.date} ${b.time || ''}`.localeCompare(`${a.date} ${a.time || ''}`) || b.id - a.id);

  if (view === 'add') {
    const sev = Number(form.severity) || 0;
    const [lvl, lvlAr, color] = level(sev);
    const urgent = sev >= 7 || form.symptom === 'chestpain' || form.symptom === 'breath';
    return (
      <div className="pb-10">
        <Top title="Log a Symptom" onBack={() => { setView('list'); setForm({ date: today(), time: nowTime(), severity: 3, regions: [], durationUnit: 'hours' }); }} />
        <form onSubmit={save} className="px-5 space-y-4 md:max-w-lg md:mx-auto">
          <div className="rounded-2xl bg-white p-4 shadow-sm">
            <p className="mb-2 text-sm text-slate-600">{tr('What do you feel?', 'حاسس بإيه؟')}</p>
            <div className="flex flex-wrap gap-2">
              {COMMON.map(([k, en, ar]) => (
                <button type="button" key={k} onClick={() => setForm((f) => ({ ...f, symptom: k }))} className={`rounded-full px-3 py-1.5 text-sm ${form.symptom === k ? 'bg-teal-600 text-white' : 'bg-slate-100 text-slate-600'}`}>{tr(en, ar)}</button>
              ))}
              <button type="button" onClick={() => setForm((f) => ({ ...f, symptom: 'other' }))} className={`rounded-full px-3 py-1.5 text-sm ${form.symptom === 'other' ? 'bg-teal-600 text-white' : 'bg-slate-100 text-slate-600'}`}>{tr('Other', 'حاجة تانية')}</button>
            </div>
            {form.symptom === 'other' && (
              <div className="mt-3"><Field label="Symptom" value={form.name || ''} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} /></div>
            )}
          </div>

          <div className="rounded-2xl bg-white p-4 shadow-sm">
            <p className="mb-1 text-sm text-slate-600">{tr('How bad is it? (0 to 10)', 'شدته قد إيه؟ (٠ لـ ١٠)')}</p>
            <div className="flex items-center gap-3">
              <span className="w-10 text-center text-2xl font-bold" style={{ color }}>{sev}</span>
              <input type="range" min="0" max="10" step="1" value={sev} onChange={(e) => setForm((f) => ({ ...f, severity: e.target.value }))} className="flex-1 accent-teal-600" aria-label={tr('Severity', 'الشدة')} />
            </div>
            <p className="mt-1 text-xs font-semibold" style={{ color }}>{tr(lvl, lvlAr)}</p>
            {urgent && <p role="alert" className="mt-2 rounded-xl bg-red-50 p-2 text-xs text-red-700">{tr('Severe pain, chest pain or trouble breathing needs medical help now. Call 123 or go to the nearest emergency.', 'الألم الشديد أو ألم الصدر أو ضيق النفس محتاج مساعدة طبية حالًا. اتصل بـ ١٢٣ أو روح أقرب طوارئ.')}</p>}
          </div>

          <div className="rounded-2xl bg-white p-4 shadow-sm">
            <BodyMap view={bodyView} setView={setBodyView} selected={form.regions} toggle={toggleRegion} />
          </div>

          <div className="rounded-2xl bg-white p-4 shadow-sm space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <Field label="Date" type="date" max={today()} value={form.date} onChange={(e) => setForm((f) => ({ ...f, date: e.target.value }))} />
              <Field label="Started at" type="time" value={form.time} onChange={(e) => setForm((f) => ({ ...f, time: e.target.value }))} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Field label="How long (optional)" type="number" min="0" value={form.duration ?? ''} onChange={(e) => setForm((f) => ({ ...f, duration: e.target.value }))} />
              <label className="block">
                <span className="text-sm text-slate-600">{tr('Unit', 'الوحدة')}</span>
                <select value={form.durationUnit} onChange={(e) => setForm((f) => ({ ...f, durationUnit: e.target.value }))} className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 outline-none focus:border-teal-500">
                  {[['minutes', 'Minutes', 'دقايق'], ['hours', 'Hours', 'ساعات'], ['days', 'Days', 'أيام']].map(([v, en, ar]) => <option key={v} value={v}>{tr(en, ar)}</option>)}
                </select>
              </label>
            </div>
            <Area label="Notes (optional)" value={form.notes || ''} onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))} />
            <div className="flex flex-wrap items-center gap-2">
              <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-700">
                <Camera className="w-4 h-4 text-teal-600" /> {tr('Photo', 'صورة')}
                <input type="file" accept="image/*" onChange={pickPhoto} className="sr-only" />
              </label>
              {recording ? (
                <button type="button" onClick={stopRec} className="flex items-center gap-2 rounded-xl bg-red-600 px-3 py-2 text-sm font-semibold text-white"><Square className="w-4 h-4" /> {tr('Stop', 'وقف')}</button>
              ) : (
                <button type="button" onClick={startRec} className="flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-700"><Mic className="w-4 h-4 text-teal-600" /> {tr('Voice note', 'تسجيل صوتي')}</button>
              )}
            </div>
            {form.photo && (
              <div className="flex items-start gap-2">
                <img src={form.photo} alt={tr('Photo', 'صورة')} className="h-20 w-20 rounded-xl object-cover" />
                <button type="button" onClick={() => setForm((f) => ({ ...f, photo: '' }))} className="rounded-full bg-slate-100 p-1.5 text-slate-600" aria-label={tr('Remove photo', 'امسح الصورة')}><X className="w-4 h-4" /></button>
              </div>
            )}
            {form.audio && (
              <div className="flex items-center gap-2">
                <audio controls src={form.audio} className="h-9 w-full" />
                <button type="button" onClick={() => setForm((f) => ({ ...f, audio: '' }))} className="rounded-full bg-slate-100 p-1.5 text-slate-600" aria-label={tr('Remove recording', 'امسح التسجيل')}><X className="w-4 h-4" /></button>
              </div>
            )}
          </div>

          <button className={`w-full rounded-xl py-3 font-semibold flex items-center justify-center gap-2 ${TEAL}`}><Plus className="w-5 h-5" /> {tr('Save symptom', 'احفظ العرض')}</button>
        </form>
      </div>
    );
  }

  const last7 = entries.filter((e) => e.date >= daysAgo(6));
  const worst = last7.reduce((m, e) => Math.max(m, e.severity), 0);
  const days = Array.from({ length: 14 }, (_, i) => daysAgo(13 - i));
  const perDay = days.map((d) => Math.max(0, ...entries.filter((e) => e.date === d).map((e) => e.severity)));
  const counts = {};
  last7.forEach((e) => { const k = e.symptom === 'other' ? e.name || 'other' : e.symptom; counts[k] = (counts[k] || 0) + 1; });
  const top = Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 3);

  return (
    <div className="pb-10">
      <Top title="Daily Symptoms" onBack={onBack} />
      <div className="px-5 space-y-3">
        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-2xl bg-white p-4 shadow-sm">
            <p className="text-2xl font-bold text-teal-700">{last7.length}</p>
            <p className="text-xs text-slate-500">{tr('Logged in 7 days', 'مسجّل في ٧ أيام')}</p>
          </div>
          <div className="rounded-2xl bg-white p-4 shadow-sm">
            <p className="text-2xl font-bold" style={{ color: level(worst)[2] }}>{last7.length ? worst : '—'}<span className="text-sm font-normal text-slate-500"> /10</span></p>
            <p className="text-xs text-slate-500">{tr('Worst in 7 days', 'أشد عرض في ٧ أيام')}</p>
          </div>
        </div>

        {entries.length > 0 && (
          <div className="rounded-2xl bg-white p-4 shadow-sm">
            <p className="mb-2 font-semibold text-slate-800">{tr('Over the last 14 days', 'آخر ١٤ يوم')}</p>
            <div className="flex h-24 items-end gap-1">
              {perDay.map((v, i) => (
                <div key={i} className="flex-1" title={`${days[i]}: ${v}`}>
                  <div style={{ height: `${Math.max(2, (v / 10) * 88)}px`, background: level(v)[2], opacity: v ? 1 : 0.25 }} className="w-full rounded-t" />
                </div>
              ))}
            </div>
            <p className="mt-1 text-[10px] text-slate-400">{tr('Each bar is the worst severity that day.', 'كل عمود أشد شدة في اليوم.')}</p>
            {top.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1">
                {top.map(([k, n]) => (
                  <span key={k} className="rounded-full bg-teal-50 px-2 py-1 text-xs text-teal-800">{k === 'other' ? tr('Other', 'حاجة تانية') : label(k)} · {n}</span>
                ))}
              </div>
            )}
          </div>
        )}

        <button onClick={() => { setForm({ date: today(), time: nowTime(), severity: 3, regions: [], durationUnit: 'hours' }); setView('add'); }} className={`w-full rounded-xl py-3 font-semibold flex items-center justify-center gap-2 ${TEAL}`}><Plus className="w-5 h-5" /> {tr('Log a symptom', 'سجّل عرض')}</button>

        {entries.length === 0 && (
          <p className="rounded-2xl bg-white p-6 text-center text-sm text-slate-500 shadow-sm">{tr('No symptoms recorded yet. Log what you feel, where it hurts and how bad it is, so you can show your doctor how it changes.', 'مفيش أعراض مسجلة لسه. سجّل حاسس بإيه وفين وشدته قد إيه، عشان توري الدكتور إزاي بيتغير.')}</p>
        )}

        {entries.map((e) => {
          const [lvl, lvlAr, color] = level(e.severity);
          return (
            <div key={e.id} className="rounded-2xl bg-white p-4 shadow-sm">
              <div className="flex items-start gap-3">
                <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-bold text-white" style={{ background: color }}>{e.severity}</span>
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-slate-800">{e.symptom === 'other' ? e.name : label(e.symptom)}</p>
                  <p className="text-xs text-slate-500">{fmtDate(e.date)} · {e.time}{e.duration !== '' && e.duration != null ? ` · ${e.duration} ${tr(e.durationUnit, { minutes: 'دقايق', hours: 'ساعات', days: 'أيام' }[e.durationUnit])}` : ''}</p>
                  {e.regions?.length > 0 && <p className="mt-1 text-xs text-slate-600">{e.regions.map((r) => tr(...REGION_LABEL[r])).join(' · ')}</p>}
                  {e.notes && <p className="mt-1 whitespace-pre-wrap text-sm text-slate-700" dir="auto">{e.notes}</p>}
                  {e.photo && <img src={e.photo} alt={tr('Photo', 'صورة')} className="mt-2 h-24 w-24 rounded-xl object-cover" />}
                  {e.audio && <audio controls src={e.audio} className="mt-2 h-9 w-full" />}
                </div>
                <button onClick={() => window.confirm(tr('Delete this entry?', 'تمسح السجل ده؟')) && setList(list.filter((x) => x.id !== e.id))} aria-label={tr('Delete', 'امسح')} className="text-slate-300 hover:text-red-500"><Trash2 className="w-4 h-4" /></button>
              </div>
            </div>
          );
        })}
        <p className="flex items-center justify-center gap-1 text-[11px] text-slate-400"><Activity className="w-3 h-3" /> {tr('This record helps your doctor. It is not a diagnosis.', 'السجل ده بيساعد الدكتور. وهو مش تشخيص.')}</p>
      </div>
    </div>
  );
}
