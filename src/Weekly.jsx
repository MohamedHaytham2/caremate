// ملخص الأسبوع: نظرة واحدة على آخر ٧ أيام (الضغط، السكر، الالتزام، الأعراض) بجملة واضحة،
// وتقدر تحفظ الملخص في حسابك فيبقى عندك سجل أسبوع ورا أسبوع تقارنه أو توريه للدكتور.
import React, { useState } from 'react';
import { tr, LANG, fmtDate } from './i18n.js';
import { Top, TEAL } from './ui.jsx';
import { Trash2, CalendarCheck } from 'lucide-react';

const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const last7 = () => {
  const out = [];
  for (let i = 6; i >= 0; i -= 1) { const d = new Date(); d.setDate(d.getDate() - i); out.push(ymd(d)); }
  return out;
};
const avg = (list) => {
  const v = list.map((x) => Number(x.v ?? x)).filter((n) => Number.isFinite(n) && n > 0);
  if (!v.length) return null;
  return Math.round(v.reduce((a, b) => a + b, 0) / v.length);
};

export default function Weekly({ meds = [], bp = [], sugar = [], symptoms = [], profile = {}, weeklies = [], setWeeklies, onBack, say }) {
  const [busy, setBusy] = useState(false);
  const days = last7();
  const from = days[0], to = days[6];
  const inRange = (e) => e && days.includes(String(e.date || '').slice(0, 10));

  const bpAvg = avg(bp.filter(inRange));
  const sugarAvg = avg(sugar.filter(inRange));
  const syms = symptoms.filter(inRange);

  // الالتزام: كل جرعة مجدولة في الأسبوع مقابل اللي اتاخد
  let scheduled = 0, taken = 0;
  meds.forEach((m) => {
    if (!m || !m.time || m.freq === 'As needed') return;
    days.forEach((d) => {
      scheduled += 1;
      if (m.done && m.done[d]) taken += 1;
    });
  });
  const adherence = scheduled ? Math.round((taken / scheduled) * 100) : null;

  const bpGoal = Number(profile.bpGoal) || 0;
  const sugarGoal = Number(profile.sugarGoal) || 0;
  const lines = [];
  if (adherence === null) lines.push(tr('No scheduled medicine this week.', 'مفيش دوا مجدول الأسبوع ده.'));
  else if (adherence >= 80) lines.push(tr(`You took ${taken} of ${scheduled} doses. That is steady.`, `خدت ${taken} من ${scheduled} جرعة. التزامك ثابت، كمل كده.`));
  else if (adherence >= 50) lines.push(tr(`You took ${taken} of ${scheduled} doses. Some were missed.`, `خدت ${taken} من ${scheduled} جرعة. فيه جرعات فاتت.`));
  else lines.push(tr(`You took ${taken} of ${scheduled} doses. That is the one to fix this week.`, `خدت ${taken} من ${scheduled} جرعة. ده أهم حاجة تظبطها الأسبوع الجاي.`));
  if (bpAvg !== null) lines.push(bpGoal && bpAvg > bpGoal ? tr(`Your average pressure was ${bpAvg}, above the ${bpGoal} you set.`, `متوسط ضغطك ${bpAvg}، أعلى من الهدف اللي حددته (${bpGoal}).`) : tr(`Your average pressure was ${bpAvg}.`, `متوسط ضغطك ${bpAvg}.`));
  if (sugarAvg !== null) lines.push(sugarGoal && sugarAvg > sugarGoal ? tr(`Your average sugar was ${sugarAvg}, above the ${sugarGoal} you set.`, `متوسط سكرك ${sugarAvg}، أعلى من الهدف اللي حددته (${sugarGoal}).`) : tr(`Your average sugar was ${sugarAvg}.`, `متوسط سكرك ${sugarAvg}.`));
  lines.push(syms.length === 0 ? tr('No symptoms logged this week.', 'مفيش أعراض مسجلة الأسبوع ده.')
    : syms.length === 1 ? tr('1 symptom logged this week.', 'سجلت عرض واحد الأسبوع ده.')
    : tr(`${syms.length} symptoms logged this week.`, `سجلت ${syms.length} عرض الأسبوع ده.`));

  const save = () => {
    if (!setWeeklies) return;
    setBusy(true);
    const row = { id: Date.now(), from, to, bp: bpAvg, sugar: sugarAvg, adherence, symptoms: syms.length, savedAt: new Date().toISOString() };
    setWeeklies([row, ...weeklies].slice(0, 12));
    setBusy(false);
    say(tr('Week saved', 'اتحفظ ملخص الأسبوع'));
  };

  return (
    <div className="pb-28">
      <Top title={tr('Weekly summary', 'ملخص الأسبوع')} onBack={onBack} />
      <div className="px-5 space-y-3">
        <div className="rounded-2xl bg-white p-4 shadow-sm">
          <p className="flex items-center gap-2 text-sm font-semibold text-slate-800"><CalendarCheck className="h-4 w-4 text-teal-600" /> {fmtDate(from)} → {fmtDate(to)}</p>
          <div className="mt-3 grid grid-cols-2 gap-2 text-center">
            <div className="rounded-xl bg-slate-50 p-2">
              <p className="text-lg font-bold text-slate-800">{bpAvg ?? '—'}</p>
              <p className="text-[11px] text-slate-500">{tr('Average pressure', 'متوسط الضغط')}</p>
            </div>
            <div className="rounded-xl bg-slate-50 p-2">
              <p className="text-lg font-bold text-slate-800">{sugarAvg ?? '—'}</p>
              <p className="text-[11px] text-slate-500">{tr('Average sugar', 'متوسط السكر')}</p>
            </div>
            <div className="rounded-xl bg-slate-50 p-2">
              <p className="text-lg font-bold text-slate-800">{adherence === null ? '—' : `${adherence}%`}</p>
              <p className="text-[11px] text-slate-500">{tr('Doses taken', 'التزام بالجرعات')}</p>
            </div>
            <div className="rounded-xl bg-slate-50 p-2">
              <p className="text-lg font-bold text-slate-800">{syms.length}</p>
              <p className="text-[11px] text-slate-500">{tr('Symptoms', 'أعراض')}</p>
            </div>
          </div>
          <ul className="mt-3 space-y-1.5">
            {lines.map((l) => <li key={l} className="rounded-lg bg-teal-50/60 px-2 py-1.5 text-sm text-slate-700">{l}</li>)}
          </ul>
          <p className="mt-2 text-[11px] text-slate-400">{tr('This is a picture of what you recorded, not a diagnosis.', 'دي صورة للي سجلته، مش تشخيص.')}</p>
          <button onClick={save} disabled={busy} className={`mt-3 w-full rounded-xl py-3 font-semibold disabled:opacity-60 ${TEAL}`}>{tr('Save this week', 'احفظ ملخص الأسبوع')}</button>
        </div>

        <div className="rounded-2xl bg-white p-4 shadow-sm">
          <p className="text-sm font-semibold text-slate-800">{tr('Saved weeks', 'الأسابيع المحفوظة')}</p>
          {weeklies.length === 0 && <p className="mt-2 text-sm text-slate-500">{tr('Nothing saved yet. Save a week and it stays in your account so you can compare.', 'مفيش حاجة محفوظة لسه. احفظ أسبوع وهيفضل في حسابك تقدر تقارن بيه.')}</p>}
          <div className="mt-2 divide-y divide-slate-100">
            {weeklies.map((w) => (
              <div key={w.id} className="flex items-center gap-2 py-2">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-slate-800">{fmtDate(w.from)} → {fmtDate(w.to)}</p>
                  <p className="text-[11px] text-slate-500">
                    {tr('Pressure', 'ضغط')}: {w.bp ?? '—'} · {tr('Sugar', 'سكر')}: {w.sugar ?? '—'} · {tr('Adherence', 'التزام')}: {w.adherence === null ? '—' : `${w.adherence}%`} · {tr('Symptoms', 'أعراض')}: {w.symptoms ?? 0}
                  </p>
                </div>
                <button onClick={() => setWeeklies && setWeeklies(weeklies.filter((x) => x.id !== w.id))} aria-label={tr('Delete', 'مسح')} className="text-slate-300 hover:text-red-500"><Trash2 className="h-4 w-4" /></button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
