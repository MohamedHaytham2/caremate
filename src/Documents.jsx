// المستندات الطبية: مكان واحد للروشتات والتحاليل والأشعة وتقارير العمليات والخروج وخطابات الإحالة،
// مع البحث بالاسم والتصفية بالنوع والتاريخ، وكل ملف بيتحفظ في الحساب.
import { tr, LANG } from './i18n.js';
import React, { useMemo, useState } from 'react';
import { FileText, Plus, Trash2, Search, X, Upload, FolderOpen } from 'lucide-react';
import { TEAL, Top, Field, Area } from './ui.jsx';
import { prepareFile } from './ai.js';

const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const today = () => ymd(new Date());
const fmt = (d) => (d ? new Date(`${d}T00:00:00`).toLocaleDateString(LANG === 'ar' ? 'ar-EG' : 'en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '');

const TYPES = [
  ['prescription', 'Prescription', 'روشتة'],
  ['lab', 'Lab result', 'تحليل'],
  ['imaging', 'Imaging', 'أشعة'],
  ['surgery', 'Operation report', 'تقرير عملية'],
  ['discharge', 'Discharge summary', 'تقرير خروج'],
  ['referral', 'Referral letter', 'خطاب إحالة'],
  ['other', 'Other', 'تاني'],
];

export default function Documents({ list = [], setList, onBack, say }) {
  const [form, setForm] = useState({ type: 'prescription', title: '', date: today(), place: '', notes: '', file: '', fileName: '' });
  const [showForm, setShowForm] = useState(false);
  const [filter, setFilter] = useState('all');
  const [q, setQ] = useState('');

  const pick = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const data = await prepareFile(file);
      if (data.length > 1400000) return say(tr('The file is too large. Use a smaller photo or a PDF under 1 MB.', 'الملف كبير. استخدم صورة أصغر أو PDF أقل من ١ ميجا.'));
      setForm((f) => ({ ...f, file: data, fileName: file.name }));
    } catch (err) { say(err.message); }
  };

  const save = (e) => {
    e.preventDefault();
    if (!form.title.trim()) return say(tr('Write a title for the document.', 'اكتب عنوان للمستند.'));
    if (!form.file) return say(tr('Attach the file first.', 'ارفع الملف الأول.'));
    setList([...list, { id: Date.now(), ...form, title: form.title.trim(), place: form.place.trim(), notes: form.notes.trim() }]);
    setForm({ type: 'prescription', title: '', date: today(), place: '', notes: '', file: '', fileName: '' });
    setShowForm(false);
    say(tr('Saved in your documents', 'اتحفظ في مستنداتك'));
  };

  const remove = (id) => { if (window.confirm(tr('Delete this document?', 'تمسح المستند ده؟'))) setList(list.filter((d) => d.id !== id)); };

  const shown = useMemo(() => {
    const text = q.trim().toLowerCase();
    return [...list]
      .filter((d) => (filter === 'all' || d.type === filter))
      .filter((d) => !text || `${d.title} ${d.place} ${d.notes}`.toLowerCase().includes(text))
      .sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  }, [list, filter, q]);

  return (
    <div className="pb-10">
      <Top title="Medical documents" onBack={onBack} />
      <div className="px-5 space-y-3 md:max-w-lg md:mx-auto">
        <div className="rounded-2xl bg-white p-4 shadow-sm">
          <p className="flex items-center gap-2 font-semibold text-slate-800"><FolderOpen className="w-4 h-4 text-teal-600" /> {tr('One place for your papers', 'مكان واحد لورقك')}</p>
          <p className="mt-1 text-sm text-slate-600">{tr('Prescriptions, lab results, scans, operation and discharge reports and referral letters. They are saved in your account, so they come back on any device.', 'روشتات وتحاليل وأشعة وتقارير عمليات وخروج وخطابات إحالة. بتتحفظ في حسابك، فبترجع على أي جهاز.')}</p>
          <p className="mt-1 text-xs text-slate-400">{list.length} {tr(list.length === 1 ? 'document' : 'documents', 'مستند')}</p>
        </div>

        <button onClick={() => setShowForm(!showForm)} className={`w-full rounded-xl py-3 font-semibold flex items-center justify-center gap-2 ${TEAL}`}>
          <Plus className="w-4 h-4" /> {showForm ? tr('Close', 'اقفل') : tr('Add a document', 'ضيف مستند')}
        </button>

        {showForm && (
          <form onSubmit={save} className="rounded-2xl bg-white p-4 shadow-sm space-y-2">
            <div>
              <span className="text-sm text-slate-600">{tr('Type', 'النوع')}</span>
              <div className="mt-1 flex flex-wrap gap-1">
                {TYPES.map(([k, en, ar]) => (
                  <button type="button" key={k} onClick={() => setForm((f) => ({ ...f, type: k }))} className={`rounded-full px-2.5 py-1 text-xs font-semibold ${form.type === k ? 'bg-teal-600 text-white' : 'bg-slate-100 text-slate-600'}`}>{tr(en, ar)}</button>
                ))}
              </div>
            </div>
            <Field label="Title" value={form.title} onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))} placeholder={tr('CBC result from Al Noor Lab', 'تحليل صورة دم من معمل النور')} />
            <div className="grid grid-cols-2 gap-2">
              <Field label="Date" type="date" value={form.date} onChange={(e) => setForm((f) => ({ ...f, date: e.target.value }))} />
              <Field label="Doctor or place" value={form.place} onChange={(e) => setForm((f) => ({ ...f, place: e.target.value }))} />
            </div>
            <Area label="Notes (optional)" value={form.notes} onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))} />
            <div className="flex items-center gap-2">
              <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-semibold text-slate-700">
                <Upload className="w-4 h-4 text-teal-600" /> {form.file ? tr('Change the file', 'غيّر الملف') : tr('Photo or PDF', 'صورة أو PDF')}
                <input type="file" accept="image/*,application/pdf" onChange={pick} className="sr-only" />
              </label>
              {form.fileName && <span className="text-xs text-slate-500">{form.fileName}</span>}
              {form.file && <button type="button" onClick={() => setForm((f) => ({ ...f, file: '', fileName: '' }))} aria-label={tr('Remove file', 'امسح الملف')} className="rounded-full bg-slate-100 p-1.5 text-slate-600"><X className="w-4 h-4" /></button>}
            </div>
            <button className={`w-full rounded-xl py-3 font-semibold ${TEAL}`}>{tr('Save the document', 'احفظ المستند')}</button>
          </form>
        )}

        <div className="rounded-2xl bg-white p-3 shadow-sm">
          <div className="flex items-center gap-2 rounded-xl bg-slate-50 px-3 py-2">
            <Search className="w-4 h-4 text-slate-400" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={tr('Search by name, doctor or note', 'دور بالاسم أو الدكتور أو الملاحظة')} className="w-full bg-transparent text-sm outline-none" />
          </div>
          <div className="mt-2 flex flex-wrap gap-1">
            <button onClick={() => setFilter('all')} className={`rounded-full px-2.5 py-1 text-xs font-semibold ${filter === 'all' ? 'bg-teal-600 text-white' : 'bg-slate-100 text-slate-600'}`}>{tr('All', 'الكل')}</button>
            {TYPES.map(([k, en, ar]) => (
              <button key={k} onClick={() => setFilter(k)} className={`rounded-full px-2.5 py-1 text-xs font-semibold ${filter === k ? 'bg-teal-600 text-white' : 'bg-slate-100 text-slate-600'}`}>{tr(en, ar)}</button>
            ))}
          </div>
        </div>

        {shown.length === 0 && <p className="rounded-2xl bg-white p-6 text-center text-sm text-slate-500 shadow-sm">{tr('No documents here yet.', 'مفيش مستندات هنا لسه.')}</p>}

        {shown.map((d) => {
          const t = TYPES.find((x) => x[0] === d.type) || TYPES[6];
          return (
            <div key={d.id} className="rounded-2xl bg-white p-4 shadow-sm">
              <div className="flex items-start gap-3">
                {d.file?.startsWith('data:image')
                  ? <a href={d.file} target="_blank" rel="noreferrer"><img src={d.file} alt={d.title} className="h-16 w-16 rounded-xl object-cover" /></a>
                  : <a href={d.file} download={d.fileName || 'document.pdf'} className="flex h-16 w-16 items-center justify-center rounded-xl bg-slate-100 text-slate-500"><FileText className="w-6 h-6" /></a>}
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold text-teal-700">{tr(t[1], t[2])}</p>
                  <p className="font-semibold text-slate-800">{d.title}</p>
                  <p className="text-xs text-slate-500">{fmt(d.date)}{d.place ? ` · ${d.place}` : ''}</p>
                  {d.notes && <p className="mt-1 text-xs text-slate-500">{d.notes}</p>}
                </div>
              </div>
              <div className="mt-2 flex gap-2">
                <a href={d.file} target="_blank" rel="noreferrer" className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">{tr('Open', 'افتح')}</a>
                <button onClick={() => remove(d.id)} className="inline-flex items-center gap-1 rounded-full bg-red-50 px-3 py-1 text-xs font-semibold text-red-700"><Trash2 className="w-3 h-3" /> {tr('Delete', 'امسح')}</button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
