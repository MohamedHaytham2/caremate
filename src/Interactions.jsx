// فحص تفاعل الأدوية: بيقارن الأدوية المسجلة ببعضها.
// جزء من جدول معروف ومصادره مكتوبة، وجزء من الذكاء الاصطناعي، والاتنين بيتعرضوا بنفس الشكل
// مع تحذير إن ده فحص مبدئي مش بديل عن الدكتور أو الصيدلي.
import { tr, LANG } from './i18n.js';
import React, { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, ShieldCheck, RefreshCw, Phone, Pill } from 'lucide-react';
import { TEAL, Top } from './ui.jsx';
import { askAI } from './ai.js';
import { localCheck, keyFor, SEVERITY } from './interactions-data.js';

const sevRank = { high: 0, moderate: 1, low: 2 };
const label = (s) => (SEVERITY[s] ? (LANG === 'ar' ? SEVERITY[s].ar : SEVERITY[s].en) : s);

export default function Interactions({ meds = [], record, cache, setCache, onBack, onAdd, say }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const sig = useMemo(() => meds.map((m) => `${m.name}|${m.note || ''}`).sort().join('~'), [meds]);
  const local = useMemo(() => localCheck(meds), [meds]);
  const cached = cache && cache.sig === sig ? cache : null;

  const run = async (ask = true) => {
    if (meds.length < 2) return;
    if (ask && !window.confirm(tr(
      'The names of your recorded medicines will be sent to an external AI service to check for interactions. On the free tier the provider may use them to improve its products. Continue?',
      'أسماء أدويتك المسجلة هتتبعت لخدمة ذكاء اصطناعي خارجية عشان تتفحص التفاعلات. وفي الباقة المجانية ممكن مقدم الخدمة يستخدمها في تحسين منتجاته. تكمل؟'))) return;
    setBusy(true); setErr('');
    try {
      const { interactions } = await askAI({
        task: 'interactions',
        record: { ...record, appLanguage: LANG, medicines: meds.map((m) => ({ name: m.name, dose: m.dosage, ingredient: m.note, scanned: m.scanned || null })) },
      });
      setCache({ sig, at: new Date().toISOString(), pairs: interactions.pairs || [], notes: interactions.notes || [] });
    } catch (e) { setErr(e.message); }
    setBusy(false);
  };

  useEffect(() => { if (meds.length > 1 && !cached) run(false); /* eslint-disable-next-line */ }, [sig]);

  const aiPairs = (cached?.pairs || []).filter((p) => {
    const ka = keyFor(p.a), kb = keyFor(p.b);
    if (!ka || !kb) return true;
    return !local.some((l) => (l.a === ka && l.b === kb) || (l.a === kb && l.b === ka));
  });

  const all = [
    ...local.map((l) => ({ a: l.nameA, b: l.nameB, severity: l.severity, effect: LANG === 'ar' ? l.effectAr : l.effectEn, advice: LANG === 'ar' ? l.adviceAr : l.adviceEn, source: l.source })),
    ...aiPairs.map((p) => ({ ...p, severity: sevRank[p.severity] !== undefined ? p.severity : 'low' })),
  ].sort((x, y) => (sevRank[x.severity] ?? 3) - (sevRank[y.severity] ?? 3));

  const worst = all[0]?.severity;

  return (
    <div className="pb-10">
      <Top title="Drug interactions" onBack={onBack} />
      <div className="px-5 space-y-3 md:max-w-lg md:mx-auto">
        <div className="rounded-2xl bg-amber-50 p-4 text-sm text-amber-900 ring-1 ring-amber-200">
          <p className="flex items-center gap-2 font-semibold"><AlertTriangle className="w-4 h-4" /> {tr('A first check, not a medical opinion', 'فحص مبدئي، مش رأي طبي')}</p>
          <p className="mt-1">{tr('This compares the medicines you recorded. It does not cover food, alcohol, herbal products or doses. Always confirm with your doctor or pharmacist before changing anything.', 'ده بيقارن الأدوية اللي سجلتها. مش بيغطي الأكل أو الكحول أو الأعشاب أو الجرعات. أكد دايمًا مع الدكتور أو الصيدلي قبل أي تغيير.')}</p>
          <a href="tel:123" className="mt-2 inline-flex items-center gap-1 rounded-full bg-white px-3 py-1 text-xs font-bold text-red-700 ring-1 ring-red-200"><Phone className="w-3 h-3" /> {tr('Emergency 123', 'الطوارئ ١٢٣')}</a>
        </div>

        {meds.length < 2 && (
          <div className="rounded-2xl bg-white p-5 text-center shadow-sm">
            <Pill className="mx-auto w-6 h-6 text-teal-600" />
            <p className="mt-2 text-sm text-slate-600">{tr('Add at least two medicines and the check will compare them for you.', 'ضيف دواين على الأقل والفحص هيقارنهم لك.')}</p>
            {onAdd && <button onClick={onAdd} className="mt-3 rounded-xl bg-teal-600 px-4 py-2 text-sm font-semibold text-white">{tr('Add a medicine', 'ضيف دوا')}</button>}
          </div>
        )}

        {meds.length > 1 && (
          <div className="rounded-2xl bg-white p-4 shadow-sm">
            <div className="flex items-center justify-between">
              <p className="text-sm text-slate-500">{tr('Checked', 'اتفحص')}: {meds.length} {tr('medicines', 'أدوية')}</p>
              <button onClick={() => run(true)} disabled={busy} className="inline-flex items-center gap-1 rounded-full border border-teal-600 px-3 py-1.5 text-xs font-semibold text-teal-700 disabled:opacity-50">
                <RefreshCw className={`w-3.5 h-3.5 ${busy ? 'animate-spin' : ''}`} /> {busy ? tr('Checking…', 'بيفحص…') : tr('Check again', 'افحص تاني')}
              </button>
            </div>
            <p className="mt-1 text-xs text-slate-400">{meds.map((m) => m.name).join(' · ')}</p>
            {cached?.at && <p className="mt-1 text-[11px] text-slate-400">{tr('Last check', 'آخر فحص')}: {new Date(cached.at).toLocaleString(LANG === 'ar' ? 'ar-EG' : 'en-GB')}</p>}
          </div>
        )}

        {err && (all.length > 0
          ? <p className="rounded-xl bg-slate-100 p-3 text-xs text-slate-600">{tr('The detailed AI check is not available right now. The results below are from the built-in check on your recorded medicines.', 'الفحص التفصيلي بالذكاء الاصطناعي مش متاح دلوقتي. النتايج تحت من الفحص المدمج على الأدوية اللي سجلتها.')}</p>
          : <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700 ring-1 ring-red-200">{err}</p>)}

        {meds.length > 1 && !busy && all.length === 0 && (
          <div className="rounded-2xl bg-white p-5 text-center shadow-sm">
            <ShieldCheck className="mx-auto w-7 h-7 text-teal-600" />
            <p className="mt-2 font-semibold text-slate-800">{tr('No known interaction between these medicines', 'مفيش تفاعل معروف بين الأدوية دي')}</p>
            <p className="mt-1 text-sm text-slate-500">{tr('That is not a guarantee: ask the pharmacist when you pick up a new medicine.', 'ده مش ضمان: اسأل الصيدلي لما تجيب دوا جديد.')}</p>
          </div>
        )}

        {all.map((p, i) => {
          const s = SEVERITY[p.severity] || SEVERITY.low;
          return (
            <div key={`${p.a}-${p.b}-${i}`} className={`rounded-2xl bg-white p-4 shadow-sm ring-1 ${p.severity === 'high' ? 'ring-red-200' : 'ring-slate-100'}`}>
              <div className="flex items-start justify-between gap-2">
                <p className="font-semibold text-slate-800">{p.a} + {p.b}</p>
                <span className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-xs font-bold ring-1 ${s.cls}`}>
                  <span className={`h-1.5 w-1.5 rounded-full ${s.dot}`} /> {label(p.severity)}
                </span>
              </div>
              {p.effect && <p className="mt-2 text-sm text-slate-700">{p.effect}</p>}
              {p.advice && <p className="mt-1 text-sm text-slate-500">{p.advice}</p>}
              <p className="mt-2 text-[11px] text-slate-400">{tr('Source', 'المصدر')}: {p.source || tr('general reference', 'مرجع عام')}</p>
            </div>
          );
        })}

        {!!(cached?.notes || []).length && (
          <div className="rounded-2xl bg-white p-4 text-sm text-slate-600 shadow-sm">
            <p className="font-semibold text-slate-800">{tr('Worth knowing', 'خلي بالك')}</p>
            <ul className="mt-1 list-disc space-y-1 ps-5">
              {cached.notes.map((n, i) => <li key={i}>{n}</li>)}
            </ul>
          </div>
        )}

        <p className="px-1 text-center text-xs text-slate-400">{tr('If you feel unwell or think you took the wrong thing, call your doctor, the pharmacist, or 123.', 'لو حسيت بتعب أو شاكك إنك خدت حاجة غلط، كلم الدكتور أو الصيدلي أو ١٢٣.')}</p>
      </div>
    </div>
  );
}
