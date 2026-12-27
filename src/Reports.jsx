// تقرير طبي واحد بيجمع كل حاجة من حساب المريض: التاريخ المرضي، الأدوية،
// العلامات الحيوية، الأعراض، المواعيد، الالتزام بالأدوية، والروشتات.
// بيتحول PDF من متصفح الموبايل نفسه (طباعة → حفظ PDF)، فالعربي بيطلع سليم.
import { tr, fmtDate, roundNum } from './i18n.js';
import React, { useState } from 'react';
import { FileText, Printer, Share2, Eye, Send } from 'lucide-react';
import { TEAL, Top } from './ui.jsx';
import { adherenceFor } from './adherence.js';
import { planSummary, isDone as planDone } from './CarePlan.jsx';

const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const today = () => ymd(new Date());
const back = (n) => { const d = new Date(); d.setDate(d.getDate() - n); return ymd(d); };
const vals = (a) => (a || []).map((x) => (typeof x === 'number' ? x : x.v)).filter((x) => Number.isFinite(x));
const dated = (a) => (a || []).filter((x) => typeof x === 'object' && x && x.at).map((x) => ({ v: x.v, date: String(x.at).slice(0, 10) }));

const fmtTime = (t) => {
  if (!t) return '';
  const [h, m] = String(t).split(':').map(Number);
  if (!Number.isFinite(h)) return t;
  return `${String(((h + 11) % 12) + 1).padStart(2, '0')}:${String(m || 0).padStart(2, '0')} ${h >= 12 ? tr('PM', 'م') : tr('AM', 'ص')}`;
};

const RANGES = [[7, 'Last 7 days', 'آخر ٧ أيام'], [30, 'Last 30 days', 'آخر ٣٠ يوم'], [90, 'Last 3 months', 'آخر ٣ شهور']];

export default function Reports({ user, profile, meds = [], vitals = {}, symptoms = [], appts = [], rx = [], labs = [], plan = [], onBack, onDoctor, say }) {
  const [range, setRange] = useState(30);
  const [custom, setCustom] = useState({ from: back(30), to: today() });
  const [preview, setPreview] = useState(false);
  const [making, setMaking] = useState(false);
  const sheet = React.useRef(null);

  const from = range === 'custom' ? custom.from : back(range - 1);
  const to = range === 'custom' ? custom.to : today();
  const inRange = (d) => !!d && d >= from && d <= to;
  const rangeLabel = range === 'custom' ? `${from} → ${to}` : tr(...(RANGES.find((r) => r[0] === range)?.slice(1) || ['Last 30 days', 'آخر ٣٠ يوم']));

  const medsInRange = symptoms.filter((s) => inRange(s.date));
  const apptsInRange = appts.filter((a) => inRange(a.date)).sort((a, b) => a.date.localeCompare(b.date));
  const rxInRange = rx.filter((r) => inRange(r.date));
  const labInRange = labs.filter((l) => l.kind !== 'imaging' && inRange(l.date)).sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  const planS = planSummary(plan);
  const scansInRange = labs.filter((l) => l.kind === 'imaging' && inRange(l.date)).sort((a, b) => (b.date || '').localeCompare(a.date || ''));

  const adh = adherenceFor(meds, from, to);
  const adherence = adh.pct;
  const taken = adh.taken, due = adh.due;

  const vitalSections = [
    ['Systolic BP', 'ضغط الدم الانقباضي', 'mmHg', vitals.bp],
    ['Blood Sugar', 'سكر الدم', 'mg/dL', vitals.sugar],
    ['Temperature', 'الحرارة', '°C', vitals.temp],
    ['Pulse (HR)', 'النبض', 'bpm', vitals.pulse],
    ['Oxygen (SpO2)', 'الأكسجين', '%', vitals.oxygen],
    ['Breathing rate', 'معدل التنفس', '/min', vitals.resp],
  ].map(([en, ar, unit, arr]) => {
    const all = vals(arr);
    const inside = dated(arr).filter((x) => inRange(x.date));
    return { en, ar, unit, latest: all.at(-1), count: inside.length, inside, undated: dated(arr).length === 0 && all.length > 0 };
  });

  const history = [
    ['Blood type', 'فصيلة الدم', profile?.blood],
    ['Chronic conditions', 'الأمراض المزمنة', profile?.conditions],
    ['Allergies', 'الحساسية', profile?.allergies],
    ['Surgeries', 'العمليات السابقة', profile?.surgeries],
    ['Family history', 'التاريخ العائلي', profile?.family],
    ['Other notes', 'ملاحظات', profile?.notes],
  ].filter(([, , v]) => String(v || '').trim());

  const shareText = () => {
    const lines = [
      `${tr('CareMate health report', 'تقرير CareMate الصحي')} — ${user?.name || ''}`,
      `${tr('Period', 'الفترة')}: ${rangeLabel}`,
      `${tr('Current medications', 'الأدوية الحالية')}: ${meds.length ? meds.map((m) => m.name).join(', ') : '—'}`,
      `${tr('Latest readings', 'آخر القياسات')}: ${vitalSections.map((v) => `${tr(v.en, v.ar)} ${v.latest != null ? roundNum(v.latest) : '—'}`).join(' · ')}`,
      `${tr('Symptoms logged', 'الأعراض المسجلة')}: ${medsInRange.length}`,
      `${tr('Medication adherence', 'الالتزام بالأدوية')}: ${adherence === null ? '—' : adherence + '%'}`,
    ];
    return lines.join('\n');
  };
  const share = async () => {
    try {
      if (navigator.share) await navigator.share({ title: tr('CareMate health report', 'تقرير CareMate الصحي'), text: shareText() });
      else { await navigator.clipboard.writeText(shareText()); say(tr('Summary copied', 'اتنسخ الملخص')); }
    } catch {}
  };

  const H = ({ children }) => <h2 className="mt-5 mb-2 border-b border-slate-200 pb-1 text-base font-bold text-slate-900">{children}</h2>;
  const Row = ({ label, value }) => (
    <p className="mb-1 text-sm text-slate-800"><span className="font-semibold">{label}: </span><span dir="auto">{value}</span></p>
  );

  return (
    <div className="pb-10">
      <style>{`
        @media print {
          @page { size: A4; margin: 12mm; }
          html, body { background: #fff !important; }
          .no-print { display: none !important; }
          .report-sheet { box-shadow: none !important; border: 0 !important; padding: 0 !important; max-width: none !important; border-radius: 0 !important; }
          .avoid-break { break-inside: avoid; page-break-inside: avoid; }
        }
        .pdf-preview .report-sheet { max-width: 210mm !important; box-shadow: none !important; border: 1px solid #cbd5e1 !important; background: #fff !important; color: #000 !important; }
        .pdf-preview .no-print { display: none !important; }
      `}</style>

      <div className="no-print">
        <Top title="Health Report" onBack={onBack} />
        <div className="px-5 space-y-3">
          <div className="rounded-2xl bg-white p-4 shadow-sm">
            <p className="mb-2 text-sm text-slate-600">{tr('Period', 'الفترة')}</p>
            <div className="flex flex-wrap gap-2">
              {RANGES.map(([d, en, ar]) => (
                <button key={d} onClick={() => setRange(d)} className={`rounded-full px-3 py-1.5 text-sm ${range === d ? 'bg-teal-600 text-white' : 'bg-slate-100 text-slate-600'}`}>{tr(en, ar)}</button>
              ))}
              <button onClick={() => setRange('custom')} className={`rounded-full px-3 py-1.5 text-sm ${range === 'custom' ? 'bg-teal-600 text-white' : 'bg-slate-100 text-slate-600'}`}>{tr('Custom', 'فترة محددة')}</button>
            </div>
            {range === 'custom' && (
              <div className="mt-3 grid grid-cols-2 gap-3">
                <label className="block"><span className="text-sm text-slate-600">{tr('From', 'من')}</span>
                  <input type="date" value={custom.from} max={custom.to} onChange={(e) => setCustom({ ...custom, from: e.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2" /></label>
                <label className="block"><span className="text-sm text-slate-600">{tr('To', 'إلى')}</span>
                  <input type="date" value={custom.to} min={custom.from} max={today()} onChange={(e) => setCustom({ ...custom, to: e.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2" /></label>
              </div>
            )}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <button onClick={async () => {
              if (!sheet.current) return;
              setMaking(true);
              try {
                const { makeReportPdf, savePdf } = await import('./pdf.js');
                const { blob } = await makeReportPdf(sheet.current, { period: `${from} - ${to}`, date: today() });
                savePdf(blob, `CareMate-Report-${to}.pdf`);
                say(tr('PDF saved to your downloads.', 'الـ PDF اتحفظ في التنزيلات.'));
              } catch (e2) { say(tr('Could not make the PDF. Try again.', 'مقدرتش أعمل الـ PDF. جرب تاني.')); }
              setMaking(false);
            }} disabled={making} className={`rounded-xl py-3 font-semibold flex items-center justify-center gap-2 disabled:opacity-60 ${TEAL}`}><Printer className="w-5 h-5" /> {making ? tr('Preparing…', 'بيتجهز…') : tr('Save as PDF', 'احفظ PDF')}</button>
            <button onClick={share} className="rounded-xl border border-teal-600 py-3 font-semibold text-teal-700 flex items-center justify-center gap-2"><Share2 className="w-5 h-5" /> {tr('Share', 'شارك')}</button>
          </div>
          {onDoctor && (
            <button onClick={onDoctor} className="mt-2 w-full rounded-xl border border-slate-200 py-2.5 text-sm font-semibold text-slate-700 flex items-center justify-center gap-2">
              <Send className="w-4 h-4" /> {tr('Send this report to your doctor as a link', 'ابعت التقرير للدكتور كرابط')}
            </button>
          )}
          <p className="text-center text-xs text-slate-500">{tr('In the print window choose "Save as PDF" (or "Print to PDF") to get the file, then send it to your doctor.', 'في نافذة الطباعة اختار "حفظ كـ PDF" عشان يطلعلك الملف، وبعدها ابعته للدكتور.')}</p>
          <button onClick={() => setPreview(!preview)} className="w-full rounded-xl border border-slate-200 py-2 text-sm text-slate-600 flex items-center justify-center gap-2"><Eye className="w-4 h-4" /> {preview ? tr('Back to the app view', 'رجّع شكل التطبيق') : tr('See exactly what the PDF looks like', 'شوف شكل الـ PDF بالظبط')}</button>
        </div>
      </div>

      <div className={preview ? 'pdf-preview px-2' : 'px-5'}>
        <div ref={sheet} className="report-sheet mt-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="avoid-break flex items-start justify-between border-b border-slate-200 pb-3">
            <div>
              <p className="text-xl font-bold text-slate-900"><span className="text-blue-900">Care</span><span className="text-teal-600">Mate</span></p>
              <p className="text-sm font-semibold text-slate-800">{tr('Health report', 'تقرير صحي')}</p>
              <p className="text-xs text-slate-600">{tr('Period', 'الفترة')}: {rangeLabel}</p>
            </div>
            <div className="text-end text-xs text-slate-600">
              <p className="text-sm font-semibold text-slate-900" dir="auto">{user?.name || '—'}</p>
              {user?.email && <p dir="ltr">{user.email}</p>}
              <p>{tr('Generated', 'اتعمل')}: {fmtDate(today())}</p>
            </div>
          </div>

          <div className="avoid-break">
            <H>{tr('Medical history', 'التاريخ المرضي')}</H>
            {history.length === 0 ? <p className="text-sm text-slate-500">{tr('Not filled in yet.', 'لسه مش متسجل.')}</p> : history.map(([en, ar, v]) => <Row key={en} label={tr(en, ar)} value={v} />)}
          </div>

          <div className="avoid-break">
            <H>{tr('Current medications', 'الأدوية الحالية')}</H>
            {meds.length === 0 ? <p className="text-sm text-slate-500">{tr('No medications recorded.', 'مفيش أدوية مسجلة.')}</p> : (
              <table className="w-full text-sm text-slate-800">
                <thead><tr className="border-b border-slate-200 text-start text-xs text-slate-500"><th className="py-1 text-start">{tr('Medicine', 'الدوا')}</th><th className="text-start">{tr('Dose', 'الجرعة')}</th><th className="text-start">{tr('When', 'الميعاد')}</th></tr></thead>
                <tbody>{meds.map((m) => <tr key={m.id} className="border-b border-slate-100"><td className="py-1" dir="auto">{m.name}</td><td dir="auto">{m.dosage}</td><td>{tr(m.freq, { Daily: 'كل يوم', Weekly: 'أسبوعي', 'As needed': 'عند الحاجة' }[m.freq] || m.freq)} · {fmtTime(m.time)}</td></tr>)}</tbody>
              </table>
            )}
            {adherence !== null && <p className="mt-2 rounded-lg bg-slate-50 p-2 text-sm text-slate-800">{tr('Adherence in this period', 'الالتزام في الفترة دي')}: <span className="font-bold">{adherence}%</span> ({taken}/{due})</p>}
            {adh.per.some((x) => x.pct !== null) && (
              <p className="mt-1 text-xs text-slate-700">{adh.per.filter((x) => x.pct !== null).map((x) => `${x.name} ${x.pct}%`).join(' · ')}</p>
            )}
          </div>

          <div className="avoid-break">
            <H>{tr('Vital signs', 'العلامات الحيوية')}</H>
            <table className="w-full text-sm text-slate-800">
              <thead><tr className="border-b border-slate-200 text-xs text-slate-500"><th className="py-1 text-start">{tr('Reading', 'القياس')}</th><th className="text-start">{tr('Latest', 'الأحدث')}</th><th className="text-start">{tr('Recorded in period', 'مسجل في الفترة')}</th></tr></thead>
              <tbody>
                {vitalSections.map((v) => (
                  <tr key={v.en} className="border-b border-slate-100">
                    <td className="py-1">{tr(v.en, v.ar)}</td>
                    <td>{v.latest != null ? roundNum(v.latest) : '—'} <span className="text-xs text-slate-500">{v.latest != null ? v.unit : ''}</span></td>
                    <td>{v.undated ? tr('earlier, no date', 'قديمة، من غير تاريخ') : v.count}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {vitalSections.some((v) => v.inside.length > 0) && (
              <div className="mt-2 text-xs text-slate-700">
                {vitalSections.filter((v) => v.inside.length).map((v) => (
                  <p key={v.en} className="mb-0.5"><span className="font-semibold">{tr(v.en, v.ar)}: </span>{v.inside.map((x) => `${fmtDate(x.date)} ${x.v}`).join(' · ')}</p>
                ))}
              </div>
            )}
          </div>

          <div className="avoid-break">
            <H>{tr('Symptoms logged', 'الأعراض المسجلة')}</H>
            {medsInRange.length === 0 ? <p className="text-sm text-slate-500">{tr('No symptoms logged in this period.', 'مفيش أعراض مسجلة في الفترة دي.')}</p> : (
              <ul className="space-y-1 text-sm text-slate-800">
                {[...medsInRange].sort((a, b) => `${a.date} ${a.time || ''}`.localeCompare(`${b.date} ${b.time || ''}`)).map((s) => (
                  <li key={s.id} className="border-b border-slate-100 pb-1">
                    <span className="font-semibold">{s.symptom === 'other' ? s.name : tr(...(SYMPTOM[s.symptom] || ['Symptom', 'عرض']))}</span>
                    {' · '}{fmtDate(s.date)}{s.time ? ` ${s.time}` : ''}{' · '}{tr('severity', 'الشدة')} {s.severity}/10
                    {s.regions?.length > 0 && <span className="text-slate-600"> · {s.regions.map((r) => tr(...(REGION[r] || [r, r]))).join(', ')}</span>}
                    {s.duration !== '' && s.duration != null && <span className="text-slate-600"> · {s.duration} {tr(s.durationUnit, { minutes: 'دقايق', hours: 'ساعات', days: 'أيام' }[s.durationUnit])}</span>}
                    {s.notes && <span className="block text-xs text-slate-600" dir="auto">{s.notes}</span>}
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="avoid-break">
            <H>{tr('Lab results', 'نتائج التحاليل')}</H>
            {labInRange.length === 0 ? <p className="text-sm text-slate-500">{tr('No lab results in this period.', 'مفيش تحاليل في الفترة دي.')}</p> : (
              <table className="w-full text-sm text-slate-800">
                <thead><tr className="border-b border-slate-200 text-xs text-slate-500"><th className="py-1 text-start">{tr('Test', 'التحليل')}</th><th className="text-start">{tr('Result', 'النتيجة')}</th><th className="text-start">{tr('Reference', 'المعدل')}</th><th className="text-start">{tr('Date', 'التاريخ')}</th></tr></thead>
                <tbody>
                  {labInRange.map((l) => {
                    const v = Number(l.value);
                    const lo = l.refLow === '' ? null : Number(l.refLow);
                    const hi = l.refHigh === '' ? null : Number(l.refHigh);
                    const out = (lo !== null && v < lo) || (hi !== null && v > hi);
                    return (
                      <tr key={l.id} className="border-b border-slate-100">
                        <td className="py-1" dir="auto">{l.name}</td>
                        <td className={out ? 'font-bold text-red-700' : ''}>{l.value} {l.unit}{out ? tr(' (out of range)', ' (خارج المعدل)') : ''}</td>
                        <td>{lo === null ? '—' : lo} – {hi === null ? '—' : hi}</td>
                        <td>{fmtDate(l.date)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
            {scansInRange.length > 0 && (
              <p className="mt-2 text-sm text-slate-800"><span className="font-semibold">{tr('Imaging', 'الأشعة')}: </span>{scansInRange.map((s) => `${s.name} (${fmtDate(s.date)})`).join(' · ')}</p>
            )}
          </div>

          <div className="avoid-break">
            <H>{tr('Care plan', 'خطة الرعاية')}</H>
            {plan.length === 0 ? <p className="text-sm text-slate-500">{tr('No care plan yet.', 'مفيش خطة رعاية.')}</p> : (
              <>
                <p className="text-sm text-slate-800">{tr('Done today', 'اتعمل النهارده')}: <span className="font-bold">{planS.todayDone}/{planS.todayItems.length}</span> · {tr('Last 7 days', 'آخر ٧ أيام')}: <span className="font-bold">{planS.weekPct === null ? '—' : `${planS.weekPct}%`}</span></p>
                {planS.todayItems.length > 0 && <p className="mt-1 text-sm text-slate-800"><span className="font-semibold">{tr('Due today', 'مستحق النهارده')}: </span>{planS.todayItems.map((i) => `${i.title}${planDone(i) ? ` (${tr('done', 'اتعملت')})` : ''}`).join(' · ')}</p>}
                {planS.overdue.length > 0 && <p className="mt-1 text-sm text-red-700"><span className="font-semibold">{tr('Overdue', 'فات ميعادها')}: </span>{planS.overdue.map((i) => `${i.title} (${fmtDate(i.due)})`).join(' · ')}</p>}
                {planS.upcoming.length > 0 && <p className="mt-1 text-sm text-slate-800"><span className="font-semibold">{tr('Coming up', 'جاي')}: </span>{planS.upcoming.slice(0, 6).map((i) => `${fmtDate(i.due)} ${i.title}`).join(' · ')}</p>}
              </>
            )}
          </div>

          <div className="avoid-break">
            <H>{tr('Doctor appointments', 'مواعيد الطبيب')}</H>
            {apptsInRange.length === 0 ? <p className="text-sm text-slate-500">{tr('No appointments in this period.', 'مفيش مواعيد في الفترة دي.')}</p> : apptsInRange.map((a) => (
              <p key={a.id} className="mb-1 text-sm text-slate-800"><span className="font-semibold" dir="auto">{a.doctor}</span>{a.spec ? ` · ${a.spec}` : ''} · {fmtDate(a.date)} {fmtTime(a.time)}{a.place ? ` · ${a.place}` : ''}</p>
            ))}
          </div>

          {rxInRange.length > 0 && (
            <div className="avoid-break">
              <H>{tr('Prescriptions', 'الروشتات')}</H>
              {rxInRange.map((r) => (
                <p key={r.id} className="mb-1 text-sm text-slate-800">{fmtDate(r.date)}{r.doctor ? ` · ${r.doctor}` : ''}{r.diagnosis ? ` · ${r.diagnosis}` : ''}{r.found?.length ? ` · ${r.found.map((m) => m.name).join(', ')}` : ''}</p>
              ))}
            </div>
          )}

          <p className="mt-4 border-t border-slate-200 pt-2 text-[11px] text-slate-500">{tr('This report is a summary of what the patient recorded in CareMate. It is not a diagnosis or a medical opinion.', 'التقرير ده ملخص للي المريض سجله في CareMate، وهو مش تشخيص ولا رأي طبي.')}</p>
        </div>
      </div>
    </div>
  );
}

const SYMPTOM = {
  headache: ['Headache', 'صداع'],
  dizziness: ['Dizziness', 'دوخة'],
  nausea: ['Nausea', 'غثيان'],
  vomiting: ['Vomiting', 'قيء'],
  breath: ['Shortness of breath', 'ضيق تنفس'],
  chestpain: ['Chest pain', 'ألم في الصدر'],
  abdomen: ['Abdominal pain', 'ألم في البطن'],
  fatigue: ['Fatigue', 'إرهاق'],
};
const REGION = {
  head: ['Head', 'الرأس'], neck: ['Neck', 'الرقبة'], chest: ['Chest', 'الصدر'],
  belly: ['Upper belly', 'أعلى البطن'], pelvis: ['Lower belly', 'أسفل البطن'],
  upperBack: ['Upper back', 'أعلى الظهر'], lowerBack: ['Lower back', 'أسفل الظهر'],
  armL: ['Left arm', 'الذراع الشمال'], armR: ['Right arm', 'الذراع اليمين'],
  legL: ['Left leg', 'الرجل الشمال'], legR: ['Right leg', 'الرجل اليمين'],
};
