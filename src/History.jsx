import { tr, LANG, switchLang } from './i18n.js';
import React, { useState } from 'react';
import { Camera, Sparkles, Trash2, FileText } from 'lucide-react';
import { TEAL, Field, Area, Top } from './ui.jsx';
import { askAI, prepareFile, toPayload } from './ai.js';

const HISTORY = [
  ['blood', tr('Blood type', 'فصيلة الدم'), Field],
  ['conditions', tr('Chronic conditions', 'الأمراض المزمنة'), Area],
  ['allergies', tr('Allergies', 'الحساسية'), Area],
  ['surgeries', tr('Surgeries', 'العمليات السابقة'), Area],
  ['family', tr('Family history', 'التاريخ العائلي'), Area],
  ['notes', tr('Other notes', 'ملاحظات'), Area],
];

// الأقدم أولًا، عشان أول روشتة تفضل في الأول
export const byDate = (list) => [...list].sort((a, b) => (a.date || '9999').localeCompare(b.date || '9999') || a.id - b.id);

export default function History({ profile, setProfile, list, setList, record, onAddMeds, onBack, say }) {
  const [form, setForm] = useState({});
  const [draft, setDraft] = useState(null);
  const [busy, setBusy] = useState(null);
  const h = { ...profile, ...form };

  const saveHistory = (e) => {
    e.preventDefault();
    setProfile({ ...profile, ...form });
    say('Saved');
  };

  // نتأكد إن المتصفح فيه مساحة قبل ما نقول إنها اتحفظت
  const store = (next) => {
    try {
      localStorage.setItem('caremate2:rx', JSON.stringify(next));
    } catch {
      say('Not enough space. Delete an old prescription.');
      return false;
    }
    setList(next);
    return true;
  };

  const pick = async (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    try {
      const data = await prepareFile(file);
      setDraft((d) => ({ ...d, file: data }));
    } catch (err) { say(err.message); }
  };

  const saveRx = (e) => {
    e.preventDefault();
    if (!draft.file && !draft.diagnosis && !draft.text) return say('Add a photo, diagnosis or medicines.');
    if (store([...list, { ...draft, id: Date.now() }])) { setDraft(null); say('Prescription saved'); }
  };

  const update = (id, patch) => {
    const next = JSON.parse(localStorage.getItem('caremate2:rx') || '[]').map((r) => (r.id === id ? { ...r, ...patch } : r));
    store(next);
  };

  const read = async (rx) => {
    if (!window.confirm(tr('The prescription photo and your medical history will be sent to an external AI service to be read. On the free tier the provider may use them to improve its products. Continue?', 'صورة الروشتة وتاريخك المرضي هيتبعتوا لخدمة ذكاء اصطناعي خارجية عشان تتقرا، وفي الباقة المجانية ممكن مقدم الخدمة يستخدمها في تحسين منتجاته. تكمل؟'))) return;
    setBusy(rx.id);
    try {
      const { prescription: p } = await askAI({ task: 'read', file: toPayload(rx.file), record });
      update(rx.id, {
        doctor: rx.doctor || p.doctor, date: rx.date || p.date, diagnosis: rx.diagnosis || p.diagnosis,
        found: p.medicines.map((m) => ({ ...m, pick: false })), warnings: p.warnings,
      });
    } catch (err) { say(err.message); }
    setBusy(null);
  };

  const editFound = (rx, i, patch) => update(rx.id, { found: rx.found.map((m, j) => (j === i ? { ...m, ...patch } : m)) });

  const addPicked = (rx) => {
    const picked = rx.found.filter((m) => m.pick && !m.added);
    if (!picked.length) return say('Review and select at least one medicine.');
    if (picked.some((m) => !m.name.trim() || !m.time)) return say('Enter the medicine name and reminder time.');
    onAddMeds(picked);
    update(rx.id, { found: rx.found.map((m) => (m.pick ? { ...m, pick: false, added: true } : m)) });
    say('Added to medications');
  };

  const input = 'w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-sm';
  const sorted = byDate(list);

  return (
    <div className="pb-8">
      <Top title="Medical History" onBack={onBack} />

      <section className="px-5 space-y-2">
        <h2 className="font-semibold text-slate-800">{sorted.length > 1 ? tr('Prescriptions', 'الروشتات') : tr('First prescription', 'أول روشتة')}</h2>
        {sorted.map((rx, i) => (
          <article key={rx.id} className="rounded-2xl bg-white p-4 shadow-sm space-y-2">
            <div className="flex items-start justify-between gap-2">
              <div>
                {i === 0 && sorted.length > 1 && <span className="text-xs bg-teal-50 text-teal-700 rounded-full px-2 py-0.5">{tr('First one', 'أول روشتة')}</span>}
                <p className="font-medium text-slate-800" dir="auto">{rx.diagnosis || tr('Prescription')}</p>
                <p className="text-xs text-slate-500">{[rx.date, rx.doctor].filter(Boolean).join(' • ')}</p>
              </div>
              <button onClick={() => window.confirm(tr('Delete this prescription?', 'تمسح الروشتة دي؟')) && store(list.filter((x) => x.id !== rx.id))} aria-label={tr('Delete prescription')} className="text-slate-300 hover:text-red-500"><Trash2 className="w-4 h-4" /></button>
            </div>
            {rx.text && <p className="text-sm text-slate-600 whitespace-pre-wrap" dir="auto">{rx.text}</p>}
            {rx.file && (rx.file.startsWith('data:image')
              ? <img src={rx.file} alt={tr('Prescription')} className="max-h-64 w-full object-contain rounded-xl bg-slate-50" />
              : <a href={rx.file} download="prescription.pdf" className="flex items-center gap-2 text-sm text-teal-700"><FileText className="w-4 h-4" /> {tr("Download PDF")}</a>)}
            {rx.file && (
              <button onClick={() => read(rx)} disabled={busy !== null} className="w-full rounded-xl border border-teal-600 text-teal-700 py-2.5 font-semibold flex items-center justify-center gap-2 disabled:opacity-50">
                <Sparkles className="w-4 h-4" /> {busy === rx.id ? tr('Reading...', 'جاري القراءة...') : tr('Read prescription with AI', 'اقرأ الروشتة بالذكاء الاصطناعي')}
              </button>
            )}
            {rx.warnings?.length > 0 && (
              <ul className="rounded-xl bg-amber-50 p-3 text-sm text-amber-800 space-y-1">
                {rx.warnings.map((w, j) => <li key={j}>{w}</li>)}
              </ul>
            )}
            {rx.found?.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs text-slate-500">{tr('Automatic reading can be wrong. Check each medicine against the prescription or ask a pharmacist before adding it.', 'القراءة الآلية ممكن تغلط. طابق كل دوا مع الروشتة أو اسأل الصيدلي قبل ما تضيفه.')}</p>
                {rx.found.map((m, j) => (
                  <div key={j} className={`rounded-xl border p-2 space-y-1.5 ${m.unclear ? 'border-amber-400' : 'border-slate-200'}`}>
                    <label className="flex items-center gap-2 text-sm">
                      <input type="checkbox" disabled={m.added} checked={!!(m.pick || m.added)} onChange={(e) => editFound(rx, j, { pick: e.target.checked })} />
                      {m.added ? tr('Added') : tr('Reviewed, add it', 'راجعته، ضيفه')}{m.unclear && <span className="text-amber-700">• {tr('Unclear writing', 'خط غير واضح')}</span>}
                    </label>
                    <input aria-label={tr('Medicine name')} placeholder={tr('Medicine name')} className={input} disabled={m.added} value={m.name} onChange={(e) => editFound(rx, j, { name: e.target.value })} />
                    <div className="grid grid-cols-2 gap-2">
                      <input aria-label={tr('Dosage')} placeholder={tr('Dosage')} className={input} disabled={m.added} value={m.dosage} onChange={(e) => editFound(rx, j, { dosage: e.target.value })} />
                      <input aria-label={tr('Reminder time')} type="time" className={input} disabled={m.added} value={m.time} onChange={(e) => editFound(rx, j, { time: e.target.value })} />
                    </div>
                    <input aria-label={tr('Instructions')} placeholder={tr('Instructions')} dir="auto" className={input} disabled={m.added} value={m.instructions} onChange={(e) => editFound(rx, j, { instructions: e.target.value })} />
                  </div>
                ))}
                <button onClick={() => addPicked(rx)} className={`w-full rounded-xl py-2.5 font-semibold ${TEAL}`}>{tr("Add to Medications")}</button>
              </div>
            )}
          </article>
        ))}

        {draft ? (
          <form onSubmit={saveRx} className="rounded-2xl bg-white p-4 shadow-sm space-y-3">
            <label className="flex items-center justify-center gap-2 rounded-xl border-2 border-dashed border-slate-300 py-4 text-sm text-slate-600 cursor-pointer">
              <Camera className="w-5 h-5" /> {draft.file ? tr('File selected - change it', 'تم اختيار الملف - غيّره') : tr('Photograph or upload the prescription', 'صوّر الروشتة أو ارفع ملف')}
              <input type="file" accept="image/*,application/pdf" onChange={pick} className="sr-only" />
            </label>
            <Field label={tr('Date', 'التاريخ')} type="date" value={draft.date || ''} onChange={(e) => setDraft({ ...draft, date: e.target.value })} />
            <Field label={tr('Doctor', 'الدكتور')} dir="auto" value={draft.doctor || ''} onChange={(e) => setDraft({ ...draft, doctor: e.target.value })} />
            <Field label={tr('Diagnosis', 'التشخيص')} dir="auto" value={draft.diagnosis || ''} onChange={(e) => setDraft({ ...draft, diagnosis: e.target.value })} />
            <Area label={tr('Medicines', 'الأدوية المكتوبة')} value={draft.text || ''} onChange={(e) => setDraft({ ...draft, text: e.target.value })} />
            <div className="grid grid-cols-2 gap-3">
              <button type="button" onClick={() => setDraft(null)} className="rounded-xl border border-slate-200 py-3">{tr("Cancel")}</button>
              <button className={`rounded-xl py-3 font-semibold ${TEAL}`}>{tr("Save")}</button>
            </div>
          </form>
        ) : (
          <button onClick={() => setDraft({})} className={`w-full rounded-xl py-3 font-semibold flex items-center justify-center gap-2 ${TEAL}`}><Camera className="w-5 h-5" /> {list.length ? tr('Add prescription', 'إضافة روشتة') : tr('Add first prescription', 'أضف أول روشتة')}</button>
        )}
      </section>

      <form onSubmit={saveHistory} className="mx-5 mt-5 rounded-2xl bg-white p-4 shadow-sm space-y-3">
        <h2 className="font-semibold text-slate-800">{tr('Medical History')}</h2>
        {HISTORY.map(([k, label, C]) => <C key={k} label={label} value={h[k] || ''} onChange={(e) => setForm({ ...form, [k]: e.target.value })} />)}
        <button className={`w-full rounded-xl py-3 font-semibold ${TEAL}`}>{tr("Save history")}</button>
      </form>
    </div>
  );
}
