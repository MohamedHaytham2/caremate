// متابعة نمط الحياة: المياه، النوم، الوزن، النشاط والخطوات، التغذية، العادات الصحية، والأهداف.
// كل يوم بيتسجل لوحده في الحساب، والنوم بيتحفظ في نفس تسجيل اليوم بتاع الرحلة (مصدر واحد للبيانات).
import { tr, LANG, roundNum } from './i18n.js';
import React, { useMemo, useState } from 'react';
import { Droplet, BedDouble, Scale, Footprints, Salad, Check, Target, TrendingDown, TrendingUp, Minus } from 'lucide-react';
import { TEAL, Top, Field, Area } from './ui.jsx';

const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const today = () => ymd(new Date());
const shift = (d, n) => { const x = new Date(`${d}T00:00:00`); x.setDate(x.getDate() + n); return ymd(x); };
const dayName = (d) => new Date(`${d}T00:00:00`).toLocaleDateString(LANG === 'ar' ? 'ar-EG' : 'en-GB', { weekday: 'short' });
const num = (v) => (v === '' || v == null || Number.isNaN(Number(v)) ? null : Number(v));

const HABITS = [
  ['walk', 'Walked 30 minutes', 'مشيت ٣٠ دقيقة'],
  ['veg', 'Fruit and vegetables', 'فاكهة وخضار'],
  ['nosugar', 'No sugary drinks', 'من غير مشروبات سكرية'],
  ['nosmoke', 'No smoking', 'من غير تدخين'],
  ['sleep', 'Slept 7 hours or more', 'نمت ٧ ساعات أو أكتر'],
];

export default function Lifestyle({ life = {}, setLife, goals = {}, setGoals, checkins = {}, setCheckins, onBack, say }) {
  const [day, setDay] = useState(today());
  const d = life[day] || {};
  const check = checkins[day] || {};
  const g = { water: 2000, steps: 8000, activity: 30, sleep: 7, ...goals };
  const set = (patch) => setLife({ ...life, [day]: { ...d, ...patch } });

  const week = useMemo(() => Array.from({ length: 7 }, (_, i) => {
    const k = shift(today(), -6 + i);
    const x = life[k] || {};
    return { k, water: num(x.water) || 0, steps: num(x.steps) || 0, activity: num(x.activity) || 0, weight: num(x.weight), habits: Object.values(x.habits || {}).filter(Boolean).length, sleep: num(checkins[k]?.sleep) };
  }), [life, checkins]);

  const weights = useMemo(() => Object.entries(life).map(([k, v]) => [k, num(v.weight)]).filter(([, w]) => w != null).sort((a, b) => a[0].localeCompare(b[0])), [life]);
  const lastWeight = weights.at(-1);
  const prevWeight = weights.length > 1 ? weights.at(-2) : null;
  const diff = lastWeight && prevWeight ? Number((lastWeight[1] - prevWeight[1]).toFixed(1)) : null;
  const waterPct = Math.min(100, Math.round(((num(d.water) || 0) / g.water) * 100));
  const stepsPct = Math.min(100, Math.round(((num(d.steps) || 0) / g.steps) * 100));
  const actPct = Math.min(100, Math.round(((num(d.activity) || 0) / g.activity) * 100));

  const Bar = ({ pct, color }) => (
    <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full" style={{ width: `${pct}%`, background: color }} /></div>
  );

  return (
    <div className="pb-10">
      <Top title="Lifestyle tracker" onBack={onBack} />
      <div className="px-5 space-y-3 md:max-w-lg md:mx-auto">
        <div className="rounded-2xl bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <button onClick={() => setDay(shift(day, -1))} className="text-sm text-slate-500">{tr('Previous', 'اللي فات')}</button>
            <p className="font-semibold text-slate-800">{day === today() ? tr('Today', 'النهارده') : day}</p>
            <button onClick={() => day < today() && setDay(shift(day, 1))} className={`text-sm ${day < today() ? 'text-slate-500' : 'text-slate-200'}`}>{tr('Next', 'الجاي')}</button>
          </div>
        </div>

        <div className="rounded-2xl bg-white p-4 shadow-sm">
          <p className="flex items-center gap-2 font-semibold text-slate-800"><Droplet className="w-4 h-4 text-sky-500" /> {tr('Water', 'المياه')}</p>
          <p className="mt-1 text-2xl font-bold text-slate-800" dir="ltr">{(num(d.water) || 0)} <span className="text-sm font-normal text-slate-500">/ {g.water} ml</span></p>
          <Bar pct={waterPct} color="#0ea5e9" />
          <div className="mt-2 flex gap-2">
            {[250, 500, 750].map((ml) => (
              <button key={ml} onClick={() => set({ water: (num(d.water) || 0) + ml })} className="flex-1 rounded-xl bg-sky-50 py-2 text-sm font-semibold text-sky-700">+{ml}</button>
            ))}
            <button onClick={() => set({ water: 0 })} className="rounded-xl bg-slate-100 px-3 py-2 text-xs text-slate-600">{tr('Reset', 'صفر')}</button>
          </div>
        </div>

        <div className="rounded-2xl bg-white p-4 shadow-sm space-y-3">
          <div>
            <p className="flex items-center gap-2 font-semibold text-slate-800"><BedDouble className="w-4 h-4 text-indigo-500" /> {tr('Sleep', 'النوم')}</p>
            <p className="mt-1 text-xs text-slate-500">{tr('Saved with the daily check-in, so it shows in your journey too.', 'بيتحفظ مع تسجيل اليوم، فبيظهر في رحلتك كمان.')}</p>
            <div className="mt-2 flex items-center gap-2">
              <input type="number" step="0.5" min="0" max="24" dir="ltr" value={check.sleep === '' || check.sleep == null ? '' : roundNum(check.sleep, 1)} onChange={(e) => setCheckins({ ...checkins, [day]: { ...check, sleep: e.target.value === '' ? '' : Math.min(24, Number(e.target.value)) } })} className="w-24 rounded-xl border border-slate-200 px-3 py-2 outline-none focus:border-teal-500" />
              <span className="text-sm text-slate-500">{tr('hours', 'ساعة')}</span>
              {num(check.sleep) >= g.sleep && <span className="rounded-full bg-teal-50 px-2 py-0.5 text-xs font-bold text-teal-700">{tr('Goal met', 'الهدف اتحقق')}</span>}
            </div>
          </div>

          <div>
            <p className="flex items-center gap-2 font-semibold text-slate-800"><Scale className="w-4 h-4 text-teal-600" /> {tr('Weight', 'الوزن')}</p>
            <div className="mt-2 flex items-center gap-2">
              <input type="number" step="0.1" inputMode="decimal" dir="ltr" value={d.weight === '' || d.weight == null ? '' : roundNum(d.weight)} onChange={(e) => set({ weight: e.target.value })} className="w-28 rounded-xl border border-slate-200 px-3 py-2 text-start outline-none focus:border-teal-500" />
              <span className="text-sm text-slate-500" dir="ltr">kg</span>
              {diff !== null && (
                <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-bold ${diff === 0 ? 'bg-slate-100 text-slate-600' : diff < 0 ? 'bg-teal-50 text-teal-700' : 'bg-amber-50 text-amber-800'}`}>
                  {diff === 0 ? <Minus className="w-3 h-3" /> : diff < 0 ? <TrendingDown className="w-3 h-3" /> : <TrendingUp className="w-3 h-3" />} {diff > 0 ? '+' : ''}{roundNum(diff)} kg {tr('since last', 'من آخر مرة')}
                </span>
              )}
            </div>
            {weights.length > 1 && (
              <svg viewBox="0 0 300 60" className="mt-2 h-16 w-full" preserveAspectRatio="none" aria-label={tr('Weight trend', 'تطور الوزن')}>
                {(() => {
                  const vals = weights.slice(-12).map(([, w]) => w);
                  const lo = Math.min(...vals) - 1, hi = Math.max(...vals) + 1;
                  const pts = vals.map((v, i) => `${(i / Math.max(1, vals.length - 1)) * 300},${60 - ((v - lo) / (hi - lo)) * 60}`);
                  return <polyline points={pts.join(' ')} fill="none" stroke="#0d9488" strokeWidth="2.5" />;
                })()}
              </svg>
            )}
          </div>

          <div>
            <p className="flex items-center gap-2 font-semibold text-slate-800"><Footprints className="w-4 h-4 text-orange-500" /> {tr('Activity', 'النشاط')}</p>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <Field label="Steps" type="number" inputMode="numeric" value={d.steps ?? ''} onChange={(e) => set({ steps: e.target.value })} />
              <Field label="Active minutes" type="number" inputMode="numeric" value={d.activity ?? ''} onChange={(e) => set({ activity: e.target.value })} />
            </div>
            <div className="mt-2 space-y-1 text-xs text-slate-500">
              <p>{tr('Steps', 'خطوات')}: <span dir="ltr">{(num(d.steps) || 0)} / {g.steps}</span></p>
              <Bar pct={stepsPct} color="#f97316" />
              <p className="pt-1">{tr('Active minutes', 'دقايق نشاط')}: <span dir="ltr">{(num(d.activity) || 0)} / {g.activity}</span></p>
              <Bar pct={actPct} color="#0d9488" />
            </div>
          </div>

          <div>
            <p className="flex items-center gap-2 font-semibold text-slate-800"><Salad className="w-4 h-4 text-lime-600" /> {tr('Food', 'الأكل')}</p>
            <Area label="What you ate today (optional)" value={d.food || ''} onChange={(e) => set({ food: e.target.value })} />
          </div>

          <div>
            <p className="font-semibold text-slate-800">{tr('Healthy habits', 'عادات صحية')}</p>
            <div className="mt-1 space-y-1">
              {HABITS.map(([k, en, ar]) => {
                const on = !!d.habits?.[k];
                return (
                  <button key={k} onClick={() => set({ habits: { ...(d.habits || {}), [k]: !on } })} className="flex w-full items-center gap-2 rounded-lg py-1 text-start text-sm">
                    <span className={`flex h-5 w-5 items-center justify-center rounded-full border-2 ${on ? 'border-teal-600 bg-teal-600 text-white' : 'border-slate-300 text-transparent'}`}><Check className="w-3 h-3" /></span>
                    <span className={on ? 'text-slate-400 line-through' : 'text-slate-700'}>{tr(en, ar)}</span>
                  </button>
                );
              })}
            </div>
          </div>
          <button onClick={() => say(tr('Saved for this day', 'اتحفظ لليوم ده'))} className={`w-full rounded-xl py-2.5 text-sm font-semibold ${TEAL}`}>{tr('Save the day', 'احفظ اليوم')}</button>
        </div>

        <div className="rounded-2xl bg-white p-4 shadow-sm">
          <p className="flex items-center gap-2 font-semibold text-slate-800"><Target className="w-4 h-4 text-teal-600" /> {tr('Goals', 'الأهداف')}</p>
          <div className="mt-2 grid grid-cols-2 gap-2">
            <Field label="Water (ml/day)" type="number" value={g.water} onChange={(e) => setGoals({ ...goals, water: num(e.target.value) || 0 })} />
            <Field label="Steps (per day)" type="number" value={g.steps} onChange={(e) => setGoals({ ...goals, steps: num(e.target.value) || 0 })} />
            <Field label="Active minutes (per day)" type="number" value={g.activity} onChange={(e) => setGoals({ ...goals, activity: num(e.target.value) || 0 })} />
            <Field label="Sleep (hours)" type="number" step="0.5" value={g.sleep} onChange={(e) => setGoals({ ...goals, sleep: num(e.target.value) || 0 })} />
          </div>
        </div>

        <div className="rounded-2xl bg-white p-4 shadow-sm">
          <p className="font-semibold text-slate-800">{tr('Last 7 days', 'آخر ٧ أيام')}</p>
          <div className="mt-2 space-y-2">
            {week.map((w) => (
              <button key={w.k} onClick={() => setDay(w.k)} className="flex w-full items-center gap-2 text-sm">
                <span className={`w-10 text-xs ${w.k === day ? 'font-bold text-teal-700' : 'text-slate-500'}`}>{dayName(w.k)}</span>
                <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-sky-400" style={{ width: `${Math.min(100, Math.round((w.water / g.water) * 100))}%` }} /></div>
                <span className="w-32 text-end text-xs text-slate-500">{w.water} ml · {w.steps} {tr('steps', 'خطوة')} · {w.habits}/5</span>
              </button>
            ))}
          </div>
          <p className="mt-2 text-[11px] text-slate-400">{tr('Water is the blue bar. Steps, habits and sleep are next to it. Nothing here is a medical assessment.', 'المياه هي الشريط الأزرق. الخطوات والعادات والنوم جنبه. مفيش هنا تقييم طبي.')}</p>
        </div>
      </div>
    </div>
  );
}
