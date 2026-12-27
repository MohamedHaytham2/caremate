// لوحة التغيرات الصحية: بتجمع الضغط والسكر والوزن والأعراض والالتزام في صورة واحدة،
// وبتقول اللي اتغير بشكل يستاهل تسأل عنه الدكتور — من غير أي تشخيص أو تقييم طبي.
import { tr, LANG } from './i18n.js';
import React, { useMemo, useState } from 'react';
import { Activity, Droplet, Scale, Stethoscope, Pill, AlertTriangle, TrendingUp, TrendingDown, Minus, ChevronRight } from 'lucide-react';
import { Top } from './ui.jsx';
import { symptomLabel } from './Symptoms.jsx';
import { adherenceFor, todayStr } from './adherence.js';

const shift = (d, n) => { const x = new Date(`${d}T00:00:00`); x.setDate(x.getDate() + n); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
// الضغط بيتسجل "120/80": بنرسم الانقباضي، وبنعرض القراءة زي ما هي
const val = (x) => {
  const raw = typeof x === 'number' ? x : x?.v;
  if (typeof raw === 'number') return raw;
  const m = String(raw ?? '').match(/^\s*(\d+(?:[.,]\d+)?)\s*(?:\/\s*(\d+(?:[.,]\d+)?))?/);
  return m ? Number(m[1].replace(',', '.')) : null;
};
const rawVal = (x) => (typeof x === 'number' ? x : x?.v);
const at = (x) => (typeof x === 'number' ? '' : (x?.at || x?.date || '').slice(0, 10));
const avg = (a) => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : null);
const round = (v, d = 0) => (v == null ? null : Number(v.toFixed(d)));

function Spark({ data, color }) {
  if (data.length < 2) return <p className="py-3 text-xs text-slate-400">{tr('Two readings are needed to draw a line.', 'محتاج قراءتين على الأقل عشان يترسم خط.')}</p>;
  const lo = Math.min(...data), hi = Math.max(...data);
  const pts = data.map((v, i) => `${(i / (data.length - 1)) * 300},${60 - ((v - lo) / (hi - lo || 1)) * 56 - 2}`);
  return (
    <svg viewBox="0 0 300 60" className="h-16 w-full" preserveAspectRatio="none" aria-label={tr('Trend', 'التطور')}>
      <polyline points={pts.join(' ')} fill="none" stroke={color} strokeWidth="2.5" strokeLinejoin="round" />
    </svg>
  );
}

export default function Trends({ vitals = {}, life = {}, symptoms = [], meds = [], onBack, onImport }) {
  const [days, setDays] = useState(30);
  const from = shift(todayStr(), -(days - 1));

  const series = (arr) => (arr || []).map((x) => ({ d: at(x), v: val(x), raw: rawVal(x) })).filter((x) => x.v != null && x.d && x.d >= from).sort((a, b) => a.d.localeCompare(b.d));
  const bp = series(vitals.bp);
  const sugar = series(vitals.sugar);
  const weight = Object.entries(life || {}).map(([d, v]) => ({ d, v: Number(v.weight) })).filter((x) => Number.isFinite(x.v) && x.d >= from).sort((a, b) => a.d.localeCompare(b.d));
  const syms = (symptoms || []).filter((s) => s.date >= from);
  const adh = adherenceFor(meds, from, todayStr());

  const firstLast = (s) => (s.length ? { first: s[0].v, last: s.at(-1).raw ?? s.at(-1).v, diff: round(s.at(-1).v - s[0].v, 1), avg: round(avg(s.map((x) => x.v)), 1) } : null);
  const stats = { bp: firstLast(bp), sugar: firstLast(sugar), weight: firstLast(weight) };

  const flags = [];
  if (stats.bp && Math.abs(stats.bp.diff) >= 10) flags.push(tr(`Blood pressure changed by ${stats.bp.diff > 0 ? '+' : ''}${stats.bp.diff} mmHg in this period.`, `الضغط اتغير ${stats.bp.diff > 0 ? '+' : ''}${stats.bp.diff} ملم زئبق في الفترة دي.`));
  if (stats.sugar && Math.abs(stats.sugar.diff) >= 30) flags.push(tr(`Blood sugar changed by ${stats.sugar.diff > 0 ? '+' : ''}${stats.sugar.diff} mg/dL.`, `السكر اتغير ${stats.sugar.diff > 0 ? '+' : ''}${stats.sugar.diff} مجم/دل.`));
  if (stats.weight && Math.abs(stats.weight.diff) >= 2) flags.push(tr(`Weight changed by ${stats.weight.diff > 0 ? '+' : ''}${stats.weight.diff} kg.`, `الوزن اتغير ${stats.weight.diff > 0 ? '+' : ''}${stats.weight.diff} كجم.`));
  if (adh.due > 0 && adh.pct < 70) flags.push(tr(`You took ${adh.pct}% of your doses in this period.`, `خدت ${adh.pct}% من جرعاتك في الفترة دي.`));
  const worstSym = useMemo(() => {
    const map = new Map();
    for (const s of syms) { const k = s.symptom === 'other' ? (s.name || 'other') : s.symptom; map.set(k, (map.get(k) || 0) + 1); }
    return [...map.entries()].sort((a, b) => b[1] - a[1])[0] || null;
  }, [syms]);
  if (worstSym && worstSym[1] >= 3) flags.push(tr(`The same symptom was logged ${worstSym[1]} times: ${worstSym[0]}.`, `نفس العرض اتسجل ${worstSym[1]} مرات: ${symptomLabel(worstSym[0])}.`));

  const Card = ({ icon: I, title, color, s, unit, data }) => (
    <div className="rounded-2xl bg-white p-4 shadow-sm">
      <div className="flex items-center justify-between">
        <p className="flex items-center gap-2 font-semibold text-slate-800"><I className="w-4 h-4" style={{ color }} /> {title}</p>
        {s && (
          <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-bold ${s.diff === 0 ? 'bg-slate-100 text-slate-600' : s.diff > 0 ? 'bg-amber-50 text-amber-800' : 'bg-teal-50 text-teal-700'}`}>
            {s.diff === 0 ? <Minus className="w-3 h-3" /> : s.diff > 0 ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />} {s.diff > 0 ? '+' : ''}{s.diff}
          </span>
        )}
      </div>
      {s ? (
        <>
          <p className="mt-1 text-2xl font-bold text-slate-800">{s.last} <span className="text-sm font-normal text-slate-500">{unit}</span></p>
          <p className="text-xs text-slate-500">{tr('Average', 'المتوسط')}: {s.avg} {unit} · {tr('readings', 'قراءة')}: {data.length}</p>
          <Spark data={data.map((x) => x.v)} color={color} />
        </>
      ) : <p className="mt-2 text-sm text-slate-400">{tr('Nothing recorded in this period.', 'مفيش حاجة مسجلة في الفترة دي.')}</p>}
    </div>
  );

  return (
    <div className="pb-10">
      <Top title="Health trends" onBack={onBack} />
      <div className="px-5 space-y-3 md:max-w-lg md:mx-auto">
        {onImport && (
          <button onClick={onImport} className="flex w-full items-center justify-between rounded-2xl bg-white p-4 text-start shadow-sm">
            <span>
              <span className="block font-semibold text-slate-800">{tr('Import readings from a device', 'استورد قراءات من جهاز')}</span>
              <span className="block text-xs text-slate-500">{tr('A CSV or JSON file from a watch, a cuff or a health app', 'ملف CSV أو JSON من ساعة أو جهاز ضغط أو تطبيق صحي')}</span>
            </span>
            <ChevronRight className="w-5 h-5 text-teal-600" />
          </button>
        )}
        <div className="rounded-2xl bg-white p-4 shadow-sm">
          <p className="text-sm text-slate-600">{tr('Period', 'الفترة')}</p>
          <div className="mt-1 flex gap-2">
            {[[30, '30 days', '٣٠ يوم'], [90, '3 months', '٣ شهور']].map(([d, en, ar]) => (
              <button key={d} onClick={() => setDays(d)} className={`rounded-full px-3 py-1.5 text-sm ${days === d ? 'bg-teal-600 text-white' : 'bg-slate-100 text-slate-600'}`}>{tr(en, ar)}</button>
            ))}
          </div>
        </div>

        {flags.length > 0 && (
          <div className="rounded-2xl bg-amber-50 p-4 ring-1 ring-amber-200">
            <p className="flex items-center gap-2 text-sm font-semibold text-amber-900"><AlertTriangle className="w-4 h-4" /> {tr('Worth asking your doctor about', 'يستاهل تسأل الدكتور عنه')}</p>
            <ul className="mt-1 list-disc space-y-1 ps-5 text-xs text-amber-900">
              {flags.map((f, i) => <li key={i}>{f}</li>)}
            </ul>
          </div>
        )}

        <Card icon={Activity} title={tr('Blood pressure', 'ضغط الدم')} color="#0d9488" unit="mmHg" s={stats.bp} data={bp} />
        <Card icon={Droplet} title={tr('Blood sugar', 'سكر الدم')} color="#0284c7" unit="mg/dL" s={stats.sugar} data={sugar} />
        <Card icon={Scale} title={tr('Weight', 'الوزن')} color="#7c3aed" unit="kg" s={stats.weight} data={weight} />

        <div className="rounded-2xl bg-white p-4 shadow-sm">
          <p className="flex items-center gap-2 font-semibold text-slate-800"><Stethoscope className="w-4 h-4 text-amber-600" /> {tr('Symptoms', 'الأعراض')}</p>
          <p className="mt-1 text-2xl font-bold text-slate-800">{syms.length} <span className="text-sm font-normal text-slate-500">{tr('logged', 'مسجل')}</span></p>
          {worstSym && <p className="text-xs text-slate-500">{tr('Most logged', 'الأكتر تكرارًا')}: {symptomLabel(worstSym[0])} ({worstSym[1]})</p>}
          <div className="mt-2 flex items-end gap-1">
            {Array.from({ length: 12 }, (_, i) => {
              const step = Math.ceil(days / 12);
              const start = shift(todayStr(), -(12 - i) * step);
              const count = syms.filter((s) => s.date >= start && s.date < shift(start, step)).length;
              return <div key={i} className="flex-1 rounded-t bg-amber-400" style={{ height: `${Math.min(48, count * 12 + 2)}px` }} title={`${start}: ${count}`} />;
            })}
          </div>
        </div>

        <div className="rounded-2xl bg-white p-4 shadow-sm">
          <p className="flex items-center gap-2 font-semibold text-slate-800"><Pill className="w-4 h-4 text-teal-600" /> {tr('Medicine adherence', 'الالتزام بالأدوية')}</p>
          <p className="mt-1 text-2xl font-bold text-slate-800">{adh.pct}%</p>
          <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-teal-500" style={{ width: `${Math.min(100, adh.pct)}%` }} /></div>
          <p className="mt-1 text-xs text-slate-500">{tr('Taken', 'اتاخدت')}: {adh.taken} · {tr('Missed', 'فاتت')}: {adh.missed} · {tr('Skipped', 'ماخدتهاش')}: {adh.skipped} · {tr('Due', 'المستحق')}: {adh.due}</p>
        </div>

        <p className="px-1 pb-4 text-center text-xs text-slate-400">{tr('This is a picture of what you recorded, not a diagnosis. Any change that worries you belongs with your doctor.', 'دي صورة للي إنت سجلته، مش تشخيص. أي تغيير مقلقك مكانه عند الدكتور.')}</p>
      </div>
    </div>
  );
}
