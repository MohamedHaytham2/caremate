// الصفحة اللي الدكتور بيفتحها من الرابط: قراءة بس، من غير حساب، وبها فورم يكتب فيه تعليماته.
import { tr, LANG, roundNum } from './i18n.js';
import React, { useEffect, useState } from 'react';
import { AlertTriangle, Send, ShieldCheck, Check, Clock } from 'lucide-react';
import { TEAL, Footer } from './ui.jsx';
import { readShare, replyShare, shareError } from './share.js';

const SYMPTOM_LABEL = {
  headache: ['Headache', 'صداع'], dizziness: ['Dizziness', 'دوخة'], nausea: ['Nausea', 'غثيان'],
  vomiting: ['Vomiting', 'قيء'], breath: ['Shortness of breath', 'ضيق تنفس'], chestpain: ['Chest pain', 'ألم في الصدر'],
  abdomen: ['Abdominal pain', 'ألم في البطن'], fatigue: ['Fatigue', 'إرهاق'], other: ['Other', 'حاجة تانية'],
};
const REGION_LABEL = {
  head: ['Head', 'الرأس'], neck: ['Neck', 'الرقبة'], chest: ['Chest', 'الصدر'], belly: ['Upper belly', 'أعلى البطن'],
  pelvis: ['Lower belly', 'أسفل البطن'], upperBack: ['Upper back', 'أعلى الظهر'], lowerBack: ['Lower back', 'أسفل الظهر'],
  armL: ['Left arm', 'الذراع الشمال'], armR: ['Right arm', 'الذراع اليمين'], legL: ['Left leg', 'الرجل الشمال'], legR: ['Right leg', 'الرجل اليمين'],
};
const t = (pair) => (pair ? tr(pair[0], pair[1]) : '');
const fmt = (ts) => new Date(ts).toLocaleString(LANG === 'ar' ? 'ar-EG' : 'en-GB', { dateStyle: 'medium', timeStyle: 'short' });
const line = (label, value) => (value ? <div className="flex justify-between gap-3 border-b border-slate-100 py-1.5 text-sm"><span className="text-slate-500">{label}</span><span className="text-end font-medium text-slate-800">{value}</span></div> : null);
const Box = ({ title, children }) => (
  <section className="rounded-2xl bg-white p-4 shadow-sm">
    <h2 className="mb-1 font-semibold text-slate-800">{title}</h2>
    {children}
  </section>
);

export default function SharedView({ token }) {
  const [share, setShare] = useState(null);
  const [err, setErr] = useState('');
  const [doctor, setDoctor] = useState('');
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  const load = async () => {
    try { const { share: s } = await readShare(token); setShare(s); if (!s) setErr(shareError('not_found')); }
    catch (e) { setErr(shareError(e.code)); }
  };
  useEffect(() => { load(); /* eslint-disable-next-line */ }, [token]);

  const send = async (e) => {
    e.preventDefault();
    if (text.trim().length < 2) return;
    setBusy(true); setErr('');
    try {
      await replyShare(token, { doctor, text });
      setText(''); setDone(true);
      await load();
    } catch (x) { setErr(shareError(x.code)); }
    setBusy(false);
  };

  if (err && !share) return (
    <div className="min-h-screen bg-slate-100 px-5 py-16 text-center">
      <AlertTriangle className="mx-auto w-8 h-8 text-amber-600" />
      <p className="mt-3 font-semibold text-slate-800">{err}</p>
      <p className="mt-1 text-sm text-slate-500">{tr('Ask the patient to send a new link.', 'اطلب من المريض يبعت رابط جديد.')}</p>
    </div>
  );

  if (!share) return <div className="min-h-screen bg-slate-100 grid place-items-center text-slate-500">{tr('Loading…', 'بيفتح…')}</div>;

  const s = share.snapshot || {};
  const p = s.patient || {};
  const vitals = s.vitals || {};
  // القراءات ممكن تكون أرقام أو {d, v}، فبناخد القيمة من الاتنين
  const last = (arr) => {
    if (!Array.isArray(arr) || !arr.length) return '';
    const x = arr[arr.length - 1];
    return typeof x === 'number' ? x : (x?.v ?? '');
  };

  return (
    <div className="min-h-screen bg-slate-100 py-6">
      <div className="mx-auto max-w-2xl px-4 space-y-3">
        <header className="rounded-2xl bg-white p-4 shadow-sm">
          <p className="text-lg font-bold"><span className="text-blue-900">Care</span><span className="text-teal-600">Mate</span> <span className="text-sm font-medium text-slate-500">{tr('shared health report', 'تقرير صحي مشترك')}</span></p>
          <p className="mt-1 text-sm text-slate-600">{tr('Shared by', 'اتشارك من')}: <span className="font-semibold text-slate-800">{s.patient?.name || share.ownerName || '—'}</span></p>
          {share.doctor && <p className="text-sm text-slate-600">{tr('For', 'لـ')}: <span className="font-semibold text-slate-800">{share.doctor}</span></p>}
          <p className="mt-1 text-xs text-slate-400">{tr('Shared', 'اتشارك')}: {fmt(share.createdAt)} · {tr('Link expires', 'الرابط ينتهي')}: {fmt(share.expiresAt)}</p>
          <p className="mt-2 rounded-xl bg-amber-50 p-2 text-[11px] text-amber-900 ring-1 ring-amber-200">
            {tr('This report was filled in by the patient in a personal tracking app. It is not an official medical record.', 'التقرير ده المريض كتبه بنفسه في تطبيق متابعة شخصي. مش سجل طبي رسمي.')}
          </p>
        </header>

        {share.include?.report !== false && (
          <>
            <Box title={tr('Patient', 'المريض')}>
              {line(tr('Name', 'الاسم'), p.name)}
              {line(tr('Age', 'السن'), p.age)}
              {line(tr('Blood type', 'فصيلة الدم'), p.blood)}
              {line(tr('Chronic conditions', 'الأمراض المزمنة'), p.conditions)}
              {line(tr('Allergies', 'الحساسية'), p.allergies)}
              {line(tr('Weight / height', 'الوزن / الطول'), [p.weight && `${roundNum(p.weight)} kg`, p.height && `${roundNum(p.height)} cm`].filter(Boolean).join(' / '))}
            </Box>

            {(vitals.bp?.length || vitals.sugar?.length || vitals.temp?.length || vitals.pulse?.length) ? <Box title={tr('Latest readings', 'آخر القراءات')}>
              {line(tr('Blood pressure', 'ضغط الدم'), last(vitals.bp) ? `${last(vitals.bp)} mmHg` : '')}
              {line(tr('Blood sugar', 'سكر الدم'), last(vitals.sugar) ? `${last(vitals.sugar)} mg/dL` : '')}
              {line(tr('Temperature', 'الحرارة'), last(vitals.temp) ? `${last(vitals.temp)} °C` : '')}
              {line(tr('Pulse', 'النبض'), last(vitals.pulse) ? `${last(vitals.pulse)} bpm` : '')}
            </Box> : null}

            {(s.symptoms || []).length > 0 && (
              <Box title={tr('Recent symptoms', 'أعراض حديثة')}>
                {s.symptoms.map((x, i) => (
                  <div key={i} className="border-b border-slate-100 py-1.5 text-sm">
                    <span className="font-medium text-slate-800">{x.date}</span> · {t(SYMPTOM_LABEL[x.symptom]) || t(SYMPTOM_LABEL[x.label]) || x.label || x.symptom}
                    {x.severity ? <span className="text-slate-500"> · {tr('severity', 'شدة')} {x.severity}/10</span> : null}
                    {x.regions?.length ? <span className="text-slate-500"> · {x.regions.map((r) => t(REGION_LABEL[r]) || r).join(', ')}</span> : null}
                    {x.notes ? <p className="text-slate-500">{x.notes}</p> : null}
                  </div>
                ))}
              </Box>
            )}

            {(s.labs || []).length > 0 && (
              <Box title={tr('Labs and imaging', 'تحاليل وأشعة')}>
                {s.labs.map((x, i) => (
                  <div key={i} className="border-b border-slate-100 py-1.5 text-sm">
                    <span className="font-medium text-slate-800">{x.name}</span>
                    {x.kind === 'lab' ? <span className="text-slate-600">: {x.value} {x.unit}</span> : <span className="text-slate-500"> ({tr('imaging', 'أشعة')})</span>}
                    <span className="text-slate-400"> · {x.date}</span>
                    {(x.refLow !== '' || x.refHigh !== '') && <span className="text-slate-400"> · {tr('normal', 'الطبيعي')} {x.refLow || '—'}-{x.refHigh || '—'}</span>}
                  </div>
                ))}
              </Box>
            )}

            {(s.plan || []).length > 0 && (
              <Box title={tr('Care plan', 'خطة الرعاية')}>
                {s.plan.map((x, i) => (
                  <div key={i} className="flex items-center gap-2 border-b border-slate-100 py-1.5 text-sm">
                    {x.doneToday ? <Check className="w-3.5 h-3.5 text-teal-600" /> : <Clock className="w-3.5 h-3.5 text-slate-300" />}
                    <span className="text-slate-800">{x.title}</span>
                    <span className="text-slate-400">· {x.due}{x.repeat && x.repeat !== 'once' ? ` · ${x.repeat}` : ''}</span>
                  </div>
                ))}
              </Box>
            )}

            {(s.appts || []).length > 0 && (
              <Box title={tr('Appointments', 'المواعيد')}>
                {s.appts.map((a, i) => <div key={i} className="border-b border-slate-100 py-1.5 text-sm"><span className="font-medium text-slate-800">{a.doctor}</span> · {a.spec} · {a.date} {a.time}{a.place ? ` · ${a.place}` : ''}</div>)}
              </Box>
            )}
          </>
        )}

        {share.include?.meds !== false && (
          <Box title={tr('Current medicines', 'الأدوية الحالية')}>
            {(s.meds || []).length === 0 && <p className="text-sm text-slate-400">{tr('No medicines recorded.', 'مفيش أدوية مسجلة.')}</p>}
            {(s.meds || []).map((m, i) => (
              <div key={i} className="border-b border-slate-100 py-1.5 text-sm">
                <span className="font-medium text-slate-800">{m.name}</span>
                <span className="text-slate-600"> · {m.dosage}</span>
                <span className="text-slate-400"> · {m.freq}{m.time ? ` · ${m.time}` : ''}</span>
                {m.note && <p className="text-xs text-slate-500">{m.note}</p>}
              </div>
            ))}
          </Box>
        )}

        {(share.replies || []).length > 0 && (
          <Box title={tr('Instructions from the doctor', 'تعليمات الدكتور')}>
            {share.replies.map((r, i) => (
              <div key={i} className="mb-2 rounded-xl bg-teal-50 p-3">
                <p className="text-xs text-teal-800">{r.doctor || tr('Doctor', 'الدكتور')} · {fmt(r.at)}</p>
                <p className="mt-1 whitespace-pre-wrap text-sm text-slate-800">{r.text}</p>
              </div>
            ))}
          </Box>
        )}

        <section className="rounded-2xl bg-white p-4 shadow-sm">
          <h2 className="font-semibold text-slate-800">{tr('Write instructions for the patient', 'اكتب تعليمات للمريض')}</h2>
          <p className="mt-1 text-xs text-slate-500">{tr('What you write here appears in the patient\'s app with your name and the time.', 'اللي بتكتبه هنا بيظهر في تطبيق المريض باسمك والوقت.')}</p>
          {done && <p className="mt-2 flex items-center gap-1 rounded-xl bg-teal-50 p-2 text-sm text-teal-800"><Check className="w-4 h-4" /> {tr('Sent to the patient.', 'اتبعتت للمريض.')}</p>}
          <form onSubmit={send} className="mt-3 space-y-2">
            <input value={doctor} onChange={(e) => setDoctor(e.target.value)} placeholder={tr('Your name and title (optional)', 'اسمك ولقبك (اختياري)')} className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-teal-500" />
            <textarea value={text} onChange={(e) => setText(e.target.value)} rows={4} placeholder={tr('For example: continue the same dose, repeat the blood test in two weeks…', 'مثلاً: كمل على نفس الجرعة، وأعد التحليل بعد أسبوعين…')} className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-teal-500" />
            <button disabled={busy || text.trim().length < 2} className={`w-full rounded-xl py-3 font-semibold disabled:opacity-50 flex items-center justify-center gap-2 ${TEAL}`}><Send className="w-4 h-4" /> {busy ? tr('Sending…', 'بيبعت…') : tr('Send to the patient', 'ابعت للمريض')}</button>
          </form>
          {err && <p className="mt-2 text-sm text-red-700">{err}</p>}
        </section>

        <p className="flex items-center justify-center gap-1 pb-2 text-center text-[11px] text-slate-400"><ShieldCheck className="w-3.5 h-3.5" /> {tr('Private link: anyone with it can read this report, so keep it between you and the patient.', 'رابط خاص: أي حد معاه الرابط يقدر يقرا التقرير، فخليه بينك وبين المريض.')}</p>
        <Footer className="pb-6" />
      </div>
    </div>
  );
}
