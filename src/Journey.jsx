// الرحلة اليومية: يوم واحد في صورة واحدة — الجرعات وخطة اليوم والقياسات والأعراض والمواعيد
// مرتبة بالوقت، مع تسجيل يومي (المزاج والطاقة والنوم) وسلسلة أيام متتابعة ونسبة آخر ٧ أيام.
import { tr, LANG, arCount } from './i18n.js';
import React, { useMemo, useState } from 'react';
import { Check, Clock, X, Smile, Zap, BedDouble, Flame, Pill, Activity, Stethoscope, CalendarCheck, ChevronLeft, ChevronRight } from 'lucide-react';
import { TEAL, Top } from './ui.jsx';

const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const today = () => ymd(new Date());
const dayName = (d) => new Date(`${d}T00:00:00`).toLocaleDateString(LANG === 'ar' ? 'ar-EG' : 'en-GB', { weekday: 'short' });
const shift = (d, n) => { const x = new Date(`${d}T00:00:00`); x.setDate(x.getDate() + n); return ymd(x); };
const MOODS = ['😞', '😕', '😐', '🙂', '😄'];
const SYMPTOM_LABEL = { headache: ['Headache', 'صداع'], dizziness: ['Dizziness', 'دوخة'], nausea: ['Nausea', 'غثيان'], vomiting: ['Vomiting', 'قيء'], breath: ['Shortness of breath', 'ضيق تنفس'], chestpain: ['Chest pain', 'ألم في الصدر'], abdomen: ['Abdominal pain', 'ألم في البطن'], fatigue: ['Fatigue', 'إرهاق'], other: ['Other', 'حاجة تانية'] };
const sym = (x) => (x.symptom === 'other' ? x.name : tr(...(SYMPTOM_LABEL[x.symptom] || ['Symptom', 'عرض'])));
const readingVal = (x) => (typeof x === 'number' ? x : x?.v);
const readingAt = (x) => (typeof x === 'number' ? '' : x?.at || '');
// القراءات القديمة اتخزنت بتوقيت UTC (بآخر Z)، فبنحوّلها للتوقيت المحلي وقت العرض
const readingTime = (at) => {
  if (!at) return '';
  if (/Z$/.test(at)) { const d = new Date(at); if (!Number.isNaN(d.getTime())) return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; }
  return at.slice(11, 16);
};
const readingDay = (at) => {
  if (!at) return '';
  if (/Z$/.test(at)) { const d = new Date(at); if (!Number.isNaN(d.getTime())) return ymd(d); }
  return at.slice(0, 10);
};

export default function Journey({ meds = [], vitals = {}, symptoms = [], plan = [], appts = [], checkins = {}, setCheckins, onBack, say }) {
  const [day, setDay] = useState(today());
  const check = checkins[day] || {};

  const entries = useMemo(() => {
    const out = [];
    for (const m of meds) {
      const log = m.log?.[day];
      const done = log ? log.status : (m.done?.[day] ? 'taken' : '');
      out.push({ kind: 'med', time: m.time || '', title: `${m.name} · ${m.dosage}`, status: done, icon: Pill, color: '#0d9488' });
    }
    for (const i of plan) {
      if (i.due !== day) continue;
      out.push({ kind: 'plan', time: '', title: i.title, status: i.done?.[day] ? 'taken' : '', icon: CalendarCheck, color: '#ea580c' });
    }
    const addReadings = (list, name, unit, icon, color) => {
      for (const x of list || []) {
        const at = readingAt(x);
        if (readingDay(at) !== day) continue;
        out.push({ kind: 'reading', time: readingTime(at), title: `${name} ${readingVal(x)} ${unit}`, status: 'taken', icon, color });
      }
    };
    addReadings(vitals.bp, tr('Blood pressure', 'الضغط'), 'mmHg', Activity, '#0284c7');
    addReadings(vitals.sugar, tr('Blood sugar', 'السكر'), 'mg/dL', Activity, '#7c3aed');
    addReadings(vitals.temp, tr('Temperature', 'الحرارة'), '°C', Activity, '#dc2626');
    addReadings(vitals.pulse, tr('Pulse', 'النبض'), 'bpm', Activity, '#0f766e');
    addReadings(vitals.oxygen, tr('Oxygen', 'الأكسجين'), '%', Activity, '#0ea5e9');
    addReadings(vitals.resp, tr('Breathing rate', 'معدل التنفس'), '/min', Activity, '#0891b2');
    for (const s of symptoms) {
      if (s.date !== day) continue;
      out.push({ kind: 'symptom', time: s.time || '', title: `${sym(s)}${s.severity ? ` · ${s.severity}/10` : ''}`, status: 'symptom', icon: Stethoscope, color: '#d97706' });
    }
    for (const a of appts) {
      if (a.date !== day) continue;
      out.push({ kind: 'appt', time: a.time || '', title: `${a.doctor} · ${a.spec}`, status: 'appt', icon: CalendarCheck, color: '#2563eb' });
    }
    return out.sort((x, y) => (x.time || '99:99').localeCompare(y.time || '99:99'));
  }, [day, meds, plan, vitals, symptoms, appts]);

  const week = useMemo(() => {
    const days = Array.from({ length: 7 }, (_, i) => shift(today(), -6 + i));
    return days.map((d) => {
      const dueMeds = meds.filter((m) => m.freq !== 'As needed');
      const taken = dueMeds.filter((m) => m.log?.[d]?.status === 'taken' || m.done?.[d]).length;
      const readings = ['bp', 'sugar', 'temp', 'pulse', 'oxygen', 'resp'].reduce((n, k) => n + (vitals[k] || []).filter((x) => readingDay(readingAt(x)) === d).length, 0);
      const syms = symptoms.filter((s) => s.date === d).length;
      const planDone = plan.filter((i) => i.done?.[d]).length;
      const checked = !!checkins[d];
      const active = taken + readings + syms + planDone + (checked ? 1 : 0);
      return { d, taken, due: dueMeds.length, readings, syms, planDone, checked, active };
    });
  }, [meds, vitals, symptoms, plan, checkins]);

  const streak = useMemo(() => {
    let n = 0;
    let d = today();
    for (let i = 0; i < 60; i++) {
      const w = week.find((x) => x.d === d);
      const active = w ? w.active : (checkins[d] ? 1 : 0);
      if (!active) break;
      n += 1;
      d = shift(d, -1);
    }
    return n;
  }, [week, checkins]);

  const weekActive = week.filter((w) => w.active > 0).length;
  // تحديث وظيفي: لو دوس حاجتين ورا بعض بسرعة، التانية ما بتمسحش الأولى
  const set = (patch) => setCheckins((prev) => {
    const base = (prev || {})[day] || {};
    return { ...(prev || {}), [day]: { ...base, ...patch } };
  });

  return (
    <div className="pb-10">
      <Top title="Daily journey" onBack={onBack} />
      <div className="px-5 space-y-3 md:max-w-lg md:mx-auto">
        <div className="rounded-2xl bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <button onClick={() => setDay(shift(day, -1))} aria-label={tr('Previous day', 'اليوم اللي فات')} className="rounded-full p-1 text-slate-500"><ChevronRight className="w-5 h-5" /></button>
            <div className="text-center">
              <p className="font-semibold text-slate-800">{day === today() ? tr('Today', 'النهارده') : new Date(`${day}T00:00:00`).toLocaleDateString(LANG === 'ar' ? 'ar-EG' : 'en-GB', { day: 'numeric', month: 'long' })}</p>
              <p className="text-xs text-slate-400">{day}</p>
            </div>
            <button onClick={() => day < today() && setDay(shift(day, 1))} aria-label={tr('Next day', 'اليوم اللي جاي')} className={`rounded-full p-1 ${day < today() ? 'text-slate-500' : 'text-slate-200'}`}><ChevronLeft className="w-5 h-5" /></button>
          </div>
          <div className="mt-3 flex justify-between">
            {week.map((w) => (
              <button key={w.d} onClick={() => setDay(w.d)} className={`w-10 rounded-xl py-1.5 text-center ${w.d === day ? 'bg-teal-600 text-white' : 'bg-slate-100 text-slate-600'}`}>
                <p className="text-[10px]">{dayName(w.d)}</p>
                <p className="text-sm font-semibold">{Number(w.d.slice(-2))}</p>
                <span className={`mx-auto mt-0.5 block h-1.5 w-1.5 rounded-full ${w.active ? (w.d === day ? 'bg-white' : 'bg-teal-500') : 'bg-transparent'}`} />
              </button>
            ))}
          </div>
          <div className="mt-3 flex items-center justify-between rounded-xl bg-teal-50 px-3 py-2 text-sm text-teal-900">
            <span className="flex items-center gap-1 font-semibold"><Flame className="w-4 h-4" /> {tr('Streak', 'أيام متتابعة')}: {streak}</span>
            <span>{tr('Active days this week', 'أيام نشطة الأسبوع ده')}: {weekActive}/7</span>
          </div>
        </div>

        <div className="rounded-2xl bg-white p-4 shadow-sm">
          <p className="font-semibold text-slate-800">{tr('Daily check-in', 'تسجيل اليوم')}</p>
          <p className="mt-1 text-xs text-slate-500">{tr('How you felt today. It shows on your timeline and in the report.', 'إحساسك النهارده. بيظهر في رحلتك وفي التقرير.')}</p>
          <div className="mt-3 space-y-3">
            <div>
              <p className="flex items-center gap-1 text-sm text-slate-600"><Smile className="w-4 h-4" /> {tr('Mood', 'المزاج')}</p>
              <div className="mt-1 flex gap-2">
                {MOODS.map((m, i) => (
                  <button key={m} onClick={() => set({ mood: i + 1 })} className={`h-10 w-10 rounded-xl text-xl ${check.mood === i + 1 ? 'bg-teal-100 ring-2 ring-teal-500' : 'bg-slate-100'}`}>{m}</button>
                ))}
              </div>
            </div>
            <div>
              <p className="flex items-center gap-1 text-sm text-slate-600"><Zap className="w-4 h-4" /> {tr('Energy', 'الطاقة')}</p>
              <div className="mt-1 flex gap-1">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button key={n} onClick={() => set({ energy: n })} className={`h-9 flex-1 rounded-lg text-sm font-semibold ${check.energy === n ? 'bg-teal-600 text-white' : 'bg-slate-100 text-slate-600'}`}>{n}</button>
                ))}
              </div>
            </div>
            <label className="block">
              <span className="flex items-center gap-1 text-sm text-slate-600"><BedDouble className="w-4 h-4" /> {tr('Sleep (hours)', 'النوم (ساعات)')}</span>
              <input type="number" step="0.5" min="0" max="24" value={check.sleep || ''} onChange={(e) => set({ sleep: e.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 px-4 py-2.5 outline-none focus:border-teal-500" />
            </label>
            <label className="block">
              <span className="text-sm text-slate-600">{tr('A note for yourself (optional)', 'ملاحظة لنفسك (اختياري)')}</span>
              <textarea rows={2} value={check.note || ''} onChange={(e) => set({ note: e.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 px-4 py-2.5 outline-none focus:border-teal-500" />
            </label>
            <button onClick={() => say(tr('Saved for this day', 'اتحفظ لليوم ده'))} className={`w-full rounded-xl py-2.5 text-sm font-semibold ${TEAL}`}>{tr('Save the check-in', 'احفظ التسجيل')}</button>
          </div>
        </div>

        <div className="rounded-2xl bg-white p-4 shadow-sm">
          <p className="font-semibold text-slate-800">{tr('Your day, in order', 'يومك بالترتيب')}</p>
          {entries.length === 0 && <p className="mt-2 text-sm text-slate-400">{tr('Nothing recorded on this day.', 'مفيش حاجة مسجلة في اليوم ده.')}</p>}
          <div className="mt-2">
            {entries.map((e, i) => {
              const I = e.icon;
              const taken = e.status === 'taken';
              return (
                <div key={i} className="flex items-start gap-2 border-b border-slate-100 py-2 last:border-0">
                  <span className="w-11 shrink-0 text-xs text-slate-400">{e.time || '—'}</span>
                  <I className="mt-0.5 w-4 h-4 shrink-0" style={{ color: e.color }} />
                  <span className={`flex-1 text-sm ${taken && e.kind === 'med' ? 'text-slate-400 line-through' : 'text-slate-800'}`} dir="auto">{e.title}</span>
                  {e.status === 'taken' && e.kind === 'med' && <Check className="w-4 h-4 text-teal-600" />}
                  {e.status === 'snoozed' && <Clock className="w-4 h-4 text-sky-600" />}
                  {e.status === 'skipped' && <X className="w-4 h-4 text-amber-600" />}
                </div>
              );
            })}
          </div>
        </div>

        <div className="rounded-2xl bg-white p-4 shadow-sm">
          <p className="font-semibold text-slate-800">{tr('This week', 'الأسبوع ده')}</p>
          <div className="mt-2 space-y-2">
            {week.map((w) => (
              <div key={w.d} className="flex items-center gap-2 text-sm">
                <span className="w-10 text-xs text-slate-500">{dayName(w.d)}</span>
                <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100">
                  <div className="h-full rounded-full bg-teal-500" style={{ width: `${Math.min(100, w.due ? (w.taken / w.due) * 100 : (w.active ? 100 : 0))}%` }} />
                </div>
                <span className="w-28 text-end text-xs text-slate-500">
                  {w.taken}/{w.due} {tr('doses', 'جرعات')}{w.readings ? ` · ${w.readings} ${LANG === 'ar' ? arCount(w.readings, ['قياس', 'قياسين', 'قياسات']) : tr('readings')}` : ''}{w.checked ? ' · ✓' : ''}
                </span>
              </div>
            ))}
          </div>
          <p className="mt-2 text-[11px] text-slate-400">{tr('The bar is the share of medicines taken that day. Readings, symptoms and the check-in are counted next to it.', 'الشريط هو نسبة الجرعات اللي اتاخدت في اليوم. القياسات والأعراض والتسجيل بيتحسبوا جنبه.')}</p>
        </div>
      </div>
    </div>
  );
}
