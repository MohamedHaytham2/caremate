// سجل التطعيمات: التطعيم والجرعة والتاريخ والمكان، والجرعة الجاية، وشهادة التطعيم (صورة أو PDF).
// التنبيه: أي جرعة جاية في آخر ٣٠ يوم أو فات ميعادها بتظهر في أول الشاشة.
import { tr, LANG } from './i18n.js';
import React, { useState } from 'react';
import { Syringe, Plus, Trash2, FileText, X, CalendarClock, AlertTriangle, Check } from 'lucide-react';
import { TEAL, Top, Field, Area } from './ui.jsx';
import { prepareFile } from './ai.js';

const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const today = () => ymd(new Date());
const addDays = (d, n) => { const x = new Date(`${d}T00:00:00`); x.setDate(x.getDate() + n); return ymd(x); };
const daysBetween = (a, b) => Math.round((new Date(`${b}T00:00:00`) - new Date(`${a}T00:00:00`)) / 86400000);
const fmt = (d) => (d ? new Date(`${d}T00:00:00`).toLocaleDateString(LANG === 'ar' ? 'ar-EG' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) : '');

// تطعيمات شائعة، عشان الكتابة تبقى أسهل. القايمة مساعدة بس، ويقدر يكتب أي اسم.
const COMMON = [
  ['Hepatitis B', 'التهاب الكبد B'], ['BCG', 'الدرن BCG'], ['Polio', 'شلل الأطفال'], ['Pentavalent', 'الخماسي'],
  ['MMR', 'الثلاثي الفيروسي MMR'], ['Tetanus', 'التيتانوس'], ['Influenza', 'الأنفلونزا'], ['Pneumococcal', 'المكورات الرئوية'],
  ['COVID-19', 'كورونا'], ['HPV', 'فيروس الورم الحلمي HPV'], ['Hepatitis A', 'التهاب الكبد A'], ['Typhoid', 'التيفود'],
];

export default function Vaccines({ list = [], setList, onBack, say }) {
  const [form, setForm] = useState({ name: '', dose: '', date: today(), place: '', next: '', notes: '', file: '', fileName: '' });
  const [editing, setEditing] = useState(null);
  const [showForm, setShowForm] = useState(false);

  const sorted = [...list].sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  const upcoming = list.filter((v) => v.next && daysBetween(today(), v.next) <= 30).sort((a, b) => a.next.localeCompare(b.next));

  const pick = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try { const data = await prepareFile(file); setForm((f) => ({ ...f, file: data, fileName: file.name })); }
    catch (err) { say(err.message); }
  };

  const save = (e) => {
    e.preventDefault();
    if (!form.name.trim()) return say(tr('Write the vaccine name.', 'اكتب اسم التطعيم.'));
    const entry = { id: editing || Date.now(), name: form.name.trim(), dose: form.dose.trim(), date: form.date, place: form.place.trim(), next: form.next, notes: form.notes.trim(), file: form.file || '', fileName: form.fileName || '' };
    setList(editing ? list.map((v) => (v.id === editing ? entry : v)) : [...list, entry]);
    setForm({ name: '', dose: '', date: today(), place: '', next: '', notes: '', file: '', fileName: '' });
    setEditing(null);
    setShowForm(false);
    say(tr('Vaccination saved', 'التطعيم اتحفظ'));
  };

  const edit = (v) => { setEditing(v.id); setForm({ ...v }); setShowForm(true); };
  const remove = (id) => { if (!window.confirm(tr('Delete this vaccination?', 'تمسح التطعيم ده؟'))) return; setList(list.filter((v) => v.id !== id)); };

  return (
    <div className="pb-10">
      <Top title="Vaccination records" onBack={onBack} />
      <div className="px-5 space-y-3 md:max-w-lg md:mx-auto">
        {upcoming.length > 0 && (
          <div className="rounded-2xl bg-amber-50 p-4 ring-1 ring-amber-200">
            <p className="flex items-center gap-2 text-sm font-semibold text-amber-900"><CalendarClock className="w-4 h-4" /> {tr('Doses coming up', 'جرعات جاية')}</p>
            {upcoming.map((v) => {
              const d = daysBetween(today(), v.next);
              return (
                <p key={v.id} className="mt-1 text-xs text-amber-900">
                  {v.name}{v.dose ? ` · ${v.dose}` : ''} — {d < 0 ? `${tr('was due', 'كان ميعادها')} ${fmt(v.next)}` : `${fmt(v.next)} (${d} ${tr('days', 'يوم')})`}
                  {d < 0 && <AlertTriangle className="ms-1 inline w-3.5 h-3.5" />}
                </p>
              );
            })}
          </div>
        )}

        <button onClick={() => { setShowForm(!showForm); setEditing(null); setForm({ name: '', dose: '', date: today(), place: '', next: '', notes: '', file: '', fileName: '' }); }} className={`w-full rounded-xl py-3 font-semibold flex items-center justify-center gap-2 ${TEAL}`}>
          <Plus className="w-4 h-4" /> {showForm ? tr('Close', 'اقفل') : tr('Add a vaccination', 'ضيف تطعيم')}
        </button>

        {showForm && (
          <form onSubmit={save} className="rounded-2xl bg-white p-4 shadow-sm space-y-2">
            <div>
              <span className="text-sm text-slate-600">{tr('Common vaccines', 'تطعيمات شائعة')}</span>
              <div className="mt-1 flex flex-wrap gap-1">
                {COMMON.map(([en, ar]) => (
                  <button type="button" key={en} onClick={() => setForm((f) => ({ ...f, name: tr(en, ar) }))} className="rounded-full bg-slate-100 px-2.5 py-1 text-xs text-slate-700">{tr(en, ar)}</button>
                ))}
              </div>
            </div>
            <Field label="Vaccine name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            <div className="grid grid-cols-2 gap-2">
              <Field label="Dose (e.g. 2nd dose)" value={form.dose} onChange={(e) => setForm({ ...form, dose: e.target.value })} />
              <Field label="Date given" type="date" max={today()} value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
            </div>
            <Field label="Where (clinic or pharmacy)" value={form.place} onChange={(e) => setForm({ ...form, place: e.target.value })} />
            <Field label="Next dose due (optional)" type="date" value={form.next} onChange={(e) => setForm({ ...form, next: e.target.value })} />
            <Area label="Notes (optional)" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
            <div>
              <span className="text-sm text-slate-600">{tr('Vaccination certificate (photo or PDF)', 'شهادة التطعيم (صورة أو PDF)')}</span>
              <div className="mt-1 flex items-center gap-2">
                <label className="cursor-pointer rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700">
                  {form.file ? tr('Change the file', 'غيّر الملف') : tr('Upload', 'ارفع')}
                  <input type="file" accept="image/*,application/pdf" onChange={pick} className="sr-only" />
                </label>
                {form.fileName && <span className="text-xs text-slate-500">{form.fileName}</span>}
                {form.file && <button type="button" onClick={() => setForm((f) => ({ ...f, file: '', fileName: '' }))} aria-label={tr('Remove file', 'امسح الملف')} className="rounded-full bg-slate-100 p-1.5 text-slate-600"><X className="w-4 h-4" /></button>}
              </div>
            </div>
            <button className={`w-full rounded-xl py-3 font-semibold ${TEAL}`}>{editing ? tr('Save changes', 'احفظ التعديل') : tr('Save', 'احفظ')}</button>
          </form>
        )}

        {sorted.length === 0 && <p className="rounded-2xl bg-white p-6 text-center text-sm text-slate-500 shadow-sm">{tr('No vaccinations recorded yet.', 'مفيش تطعيمات مسجلة لسه.')}</p>}

        {sorted.map((v) => (
          <div key={v.id} className="rounded-2xl bg-white p-4 shadow-sm">
            <div className="flex items-start gap-2">
              <Syringe className="mt-0.5 w-4 h-4 text-teal-600" />
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-slate-800">{v.name} {v.dose && <span className="text-xs font-normal text-slate-500">· {v.dose}</span>}</p>
                <p className="text-xs text-slate-500">{fmt(v.date)}{v.place ? ` · ${v.place}` : ''}</p>
                {v.next && <p className={`mt-1 text-xs ${daysBetween(today(), v.next) < 0 ? 'text-red-600 font-semibold' : 'text-slate-500'}`}>{tr('Next dose', 'الجرعة الجاية')}: {fmt(v.next)}</p>}
                {v.notes && <p className="mt-1 text-xs text-slate-500">{v.notes}</p>}
                {v.file && (v.file.startsWith('data:image') ? <img src={v.file} alt={v.fileName || 'certificate'} className="mt-2 h-24 w-24 rounded-xl object-cover" /> : <a href={v.file} download={v.fileName || 'certificate.pdf'} className="mt-2 inline-flex items-center gap-2 rounded-xl border border-teal-600 px-3 py-2 text-sm font-semibold text-teal-700"><FileText className="w-4 h-4" /> {v.fileName || 'PDF'}</a>)}
              </div>
            </div>
            <div className="mt-2 flex gap-2">
              <button onClick={() => edit(v)} className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">{tr('Edit', 'تعديل')}</button>
              <button onClick={() => remove(v.id)} className="inline-flex items-center gap-1 rounded-full bg-red-50 px-3 py-1 text-xs font-semibold text-red-700"><Trash2 className="w-3 h-3" /> {tr('Delete', 'امسح')}</button>
            </div>
          </div>
        ))}

        <p className="px-1 text-center text-xs text-slate-400">{tr('The dates here are what you recorded. Ask the clinic which dose you need next.', 'التواريخ دي اللي إنت سجلتها. اسأل العيادة عن الجرعة الجاية.')}</p>
      </div>
    </div>
  );
}
