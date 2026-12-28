// التحاليل والأشعة: تسجيل نتيجة تحليل بقيمتها ووحدتها والمعدل المرجعي للمعمل،
// مع صورة أو PDF للنتيجة، ومقارنة القديم بالجديد، ورسم بياني لتطور القيمة.
import { tr, LANG, fmtDate } from './i18n.js';
import React, { useMemo, useState } from 'react';
import { Plus, Trash2, FileText, FlaskConical, ScanLine, Upload, X, TrendingUp, AlertTriangle } from 'lucide-react';
import { TEAL, Field, Area, Top } from './ui.jsx';
import { prepareFile, askAI, toPayload } from './ai.js';

const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const today = () => ymd(new Date());

const COMMON = [
  ['Hemoglobin', 'g/dL', 12, 16],
  ['HbA1c', '%', 4, 5.6],
  ['Fasting glucose', 'mg/dL', 70, 100],
  ['Creatinine', 'mg/dL', 0.6, 1.3],
  ['Urea', 'mg/dL', 15, 45],
  ['Total cholesterol', 'mg/dL', 0, 200],
  ['LDL', 'mg/dL', 0, 100],
  ['HDL', 'mg/dL', 40, 60],
  ['Triglycerides', 'mg/dL', 0, 150],
  ['TSH', 'mIU/L', 0.4, 4],
  ['Vitamin D', 'ng/mL', 30, 100],
  ['Vitamin B12', 'pg/mL', 200, 900],
  ['ALT', 'U/L', 7, 56],
  ['AST', 'U/L', 10, 40],
  ['WBC', '10³/µL', 4, 11],
  ['Platelets', '10³/µL', 150, 450],
  ['Potassium', 'mmol/L', 3.5, 5.1],
  ['Sodium', 'mmol/L', 135, 145],
  ['CRP', 'mg/L', 0, 5],
];

const flag = (e) => {
  const v = Number(e.value);
  const lo = e.refLow === '' || e.refLow == null ? null : Number(e.refLow);
  const hi = e.refHigh === '' || e.refHigh == null ? null : Number(e.refHigh);
  if (!Number.isFinite(v) || (lo === null && hi === null)) return null;
  if (lo !== null && Number.isFinite(lo) && v < lo) return 'low';
  if (hi !== null && Number.isFinite(hi) && v > hi) return 'high';
  return 'ok';
};
const FLAG = { low: ['Low', 'أقل من الطبيعي', '#dc2626'], high: ['High', 'أعلى من الطبيعي', '#dc2626'], ok: ['In range', 'في المعدل', '#0d9488'] };

function Spark({ points }) {
  if (points.length < 2) return null;
  const W = 280, H = 60, pad = 6;
  const vals = points.map((p) => p.v);
  const lo = Math.min(...vals), hi = Math.max(...vals);
  const span = hi - lo || 1;
  const pts = points.map((p, i) => [(i / (points.length - 1)) * W, H - pad - ((p.v - lo) / span) * (H - pad * 2)]);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-16 w-full" preserveAspectRatio="none" aria-label={tr('Trend', 'التطور')}>
      <polyline points={pts.map((p) => p.join(',')).join(' ')} fill="none" stroke="#0d9488" strokeWidth="2.5" strokeLinejoin="round" />
      {pts.map((p, i) => <circle key={i} cx={p[0]} cy={p[1]} r="3" fill="#0d9488" />)}
    </svg>
  );
}

export default function Labs({ list = [], setList, onBack, say }) {
  const [tab, setTab] = useState('lab');
  const [view, setView] = useState('list');
  const [form, setForm] = useState({ date: today() });
  const [ocr, setOcr] = useState({ busy: false, results: [], notes: [], unclear: false });

  const labs = list.filter((e) => e.kind !== 'imaging');
  const imaging = list.filter((e) => e.kind === 'imaging');

  const groups = useMemo(() => {
    const map = new Map();
    for (const e of labs) {
      const key = String(e.name || '').trim().toLowerCase();
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(e);
    }
    return [...map.entries()].map(([key, items]) => {
      const sorted = [...items].sort((a, b) => (a.date || '').localeCompare(b.date || '') || a.id - b.id);
      return { key, name: sorted.at(-1).name, items: sorted, latest: sorted.at(-1), previous: sorted.length > 1 ? sorted.at(-2) : null };
    }).sort((a, b) => (b.latest.date || '').localeCompare(a.latest.date || ''));
  }, [labs]);

  const pickFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      if (file.type === 'application/pdf') {
        if (file.size > 1200000) return say(tr('The PDF must be under 1.2 MB. Compress it or take a photo of the page instead.', 'الـ PDF لازم يكون أقل من ١.٢ ميجا. صغّره أو صوّر الصفحة بداله.'));
        const data = await new Promise((ok, fail) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = fail; r.readAsDataURL(file); });
        return setForm((f) => ({ ...f, file: data, fileName: file.name }));
      }
      const data = await prepareFile(file);
      if (data.length > 1200000) return say(tr('The photo is too large.', 'الصورة كبيرة جدًا.'));
      setForm((f) => ({ ...f, file: data, fileName: file.name }));
    } catch (err) { say(err.message); }
  };

  // قراءة صورة التحليل: الأرقام بتتراجع قبل الحفظ، ومفيش حاجة بتتحفظ لوحدها
  const readImage = async () => {
    if (!form.file) return say(tr('Add the photo or PDF first.', 'ضيف الصورة أو الـ PDF الأول.'));
    if (!window.confirm(tr('The photo and your recorded data will be sent to an external AI service to be read. On the free tier the provider may use them to improve its products. Continue?', 'الصورة وبياناتك المسجلة هتتبعت لخدمة ذكاء اصطناعي خارجية عشان تتقرا، وفي الباقة المجانية ممكن مقدم الخدمة يستخدمها في تحسين منتجاته. تكمل؟'))) return;
    setOcr({ busy: true, results: [], notes: [], unclear: false });
    try {
      const { lab } = await askAI({ task: 'labscan', file: toPayload(form.file), record: { appLanguage: LANG } });
      const results = (lab.results || []).map((r) => ({ ...r, on: true }));
      setOcr({ busy: false, results, notes: lab.notes || [], unclear: !!lab.unclear });
      if (results.length === 1) {
        const r = results[0];
        setForm((f) => ({ ...f, name: r.name || f.name, value: r.value ?? f.value, unit: r.unit || f.unit, refLow: r.refLow ?? f.refLow, refHigh: r.refHigh ?? f.refHigh, date: r.date || f.date }));
      }
    } catch (err) {
      setOcr({ busy: false, results: [], notes: [], unclear: false });
      say(err.message);
    }
  };

  const addRead = (rows) => {
    const made = rows.filter((r) => r.on !== false && String(r.name || '').trim() && r.value !== '').map((r, i) => ({
      id: Date.now() + i,
      kind: 'lab',
      name: String(r.name).trim(),
      value: Number(r.value),
      unit: String(r.unit || '').trim(),
      refLow: r.refLow === '' ? '' : Number(r.refLow),
      refHigh: r.refHigh === '' ? '' : Number(r.refHigh),
      date: r.date || form.date || today(),
      place: String(form.place || '').trim(),
      notes: tr('Read from the lab image and checked by you', 'اتقرا من صورة التحليل وراجعتها بنفسك'),
      file: form.file || '',
      fileName: form.fileName || '',
    })).filter((r) => Number.isFinite(r.value));
    if (!made.length) return say(tr('Nothing to add: a test needs a name and a number.', 'مفيش حاجة تتضاف: لازم اسم التحليل ورقم النتيجة.'));
    setList([...list, ...made]);
    setOcr({ busy: false, results: [], notes: [], unclear: false });
    setForm({ date: today() });
    setView('list');
    say(tr('Saved after your review', 'اتحفظ بعد مراجعتك'));
  };

  const save = (e) => {
    e.preventDefault();
    const isImaging = tab === 'imaging';
    if (!String(form.name || '').trim()) return say(tr(isImaging ? 'Write the scan name.' : 'Write the test name.', isImaging ? 'اكتب اسم الأشعة.' : 'اكتب اسم التحليل.'));
    if (!isImaging && (form.value === '' || form.value == null)) return say(tr('Write the result.', 'اكتب النتيجة.'));
    if (!isImaging && !Number.isFinite(Number(form.value))) return say(tr('The result must be a number.', 'النتيجة لازم تكون رقم.'));
    const entry = {
      id: Date.now(),
      kind: isImaging ? 'imaging' : 'lab',
      name: String(form.name).trim(),
      value: isImaging ? '' : Number(form.value),
      unit: String(form.unit || '').trim(),
      refLow: form.refLow === '' || form.refLow == null ? '' : Number(form.refLow),
      refHigh: form.refHigh === '' || form.refHigh == null ? '' : Number(form.refHigh),
      date: form.date || today(),
      place: String(form.place || '').trim(),
      notes: String(form.notes || '').trim(),
      file: form.file || '',
      fileName: form.fileName || '',
      createdAt: new Date().toISOString(),
    };
    const next = [...list, entry];
    if (JSON.stringify(next).length > 3600000) return say(tr('Not enough space in the account. Delete an old file first.', 'مفيش مساحة كفاية في الحساب. امسح ملف قديم الأول.'));
    setList(next);
    setForm({ date: today() });
    setView('list');
    say(tr('Saved', 'اتحفظ'));
  };

  const del = (id) => { if (window.confirm(tr('Delete this record?', 'تمسح السجل ده؟'))) setList(list.filter((x) => x.id !== id)); };

  const FileLink = ({ e }) => {
    if (!e.file) return null;
    const isImage = e.file.startsWith('data:image');
    return isImage
      ? <img src={e.file} alt={e.fileName || tr('Result photo', 'صورة النتيجة')} className="mt-2 h-28 w-28 rounded-xl object-cover" />
      : <a href={e.file} download={e.fileName || 'result.pdf'} className="mt-2 inline-flex items-center gap-2 rounded-xl border border-teal-600 px-3 py-2 text-sm font-semibold text-teal-700"><FileText className="w-4 h-4" /> {e.fileName || 'PDF'}</a>;
  };

  if (view === 'add') {
    const isImaging = tab === 'imaging';
    return (
      <div className="pb-10">
        <Top title={isImaging ? tr('Add a scan', 'ضيف أشعة') : tr('Add a result', 'ضيف نتيجة تحليل')} onBack={() => { setView('list'); setForm({ date: today() }); }} />
        <form onSubmit={save} className="px-5 space-y-3 md:max-w-lg md:mx-auto">
          <div className="rounded-2xl bg-white p-4 shadow-sm space-y-3">
            <label className="block">
              <span className="text-sm text-slate-600">{isImaging ? tr('Scan name', 'اسم الأشعة') : tr('Test name', 'اسم التحليل')}</span>
              <input list="lab-names" value={form.name || ''} onChange={(e) => {
                const picked = COMMON.find((c) => c[0].toLowerCase() === e.target.value.trim().toLowerCase());
                setForm((f) => ({ ...f, name: e.target.value, ...(picked ? { unit: picked[1], refLow: picked[2], refHigh: picked[3] } : {}) }));
              }} className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 outline-none focus:border-teal-500" placeholder={isImaging ? tr('Chest X-ray', 'أشعة صدر') : tr('Hemoglobin', 'هيموجلوبين')} dir="auto" />
            </label>
            <datalist id="lab-names">{COMMON.map((c) => <option key={c[0]} value={c[0]} />)}</datalist>
            {!isImaging && (
              <>
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Result" type="number" step="any" inputMode="decimal" value={form.value ?? ''} onChange={(e) => setForm((f) => ({ ...f, value: e.target.value }))} />
                  <Field label="Unit" value={form.unit || ''} onChange={(e) => setForm((f) => ({ ...f, unit: e.target.value }))} placeholder="g/dL" />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Reference from" type="number" step="any" inputMode="decimal" value={form.refLow ?? ''} onChange={(e) => setForm((f) => ({ ...f, refLow: e.target.value }))} />
                  <Field label="Reference to" type="number" step="any" inputMode="decimal" value={form.refHigh ?? ''} onChange={(e) => setForm((f) => ({ ...f, refHigh: e.target.value }))} />
                </div>
                <p className="text-xs text-slate-500">{tr('Copy the range printed on the lab report. If it is missing, leave it empty.', 'خد المعدل المرجعي من ورقة التحليل. لو مش موجود سيبه فاضي.')}</p>
              </>
            )}
            <div className="grid grid-cols-2 gap-3">
              <Field label="Date" type="date" max={today()} value={form.date} onChange={(e) => setForm((f) => ({ ...f, date: e.target.value }))} />
              <Field label={isImaging ? tr('Hospital or centre', 'المستشفى أو المركز') : tr('Lab', 'المعمل')} value={form.place || ''} onChange={(e) => setForm((f) => ({ ...f, place: e.target.value }))} />
            </div>
            <Area label="Notes (optional)" value={form.notes || ''} onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))} />
            <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 px-3 py-2.5 text-sm text-slate-700">
              <Upload className="w-4 h-4 text-teal-600" /> {form.file ? tr('Change the file', 'غيّر الملف') : tr('Photo or PDF of the result', 'صورة أو PDF للنتيجة')}
              <input type="file" accept="image/*,application/pdf" onChange={pickFile} className="sr-only" />
            </label>
            {form.file && (
              <div className="flex items-start gap-2">
                {form.file.startsWith('data:image')
                  ? <img src={form.file} alt="" className="h-20 w-20 rounded-xl object-cover" />
                  : <span className="rounded-xl bg-slate-100 px-3 py-2 text-sm text-slate-700">{form.fileName || 'PDF'}</span>}
                <button type="button" onClick={() => setForm((f) => ({ ...f, file: '', fileName: '' }))} className="rounded-full bg-slate-100 p-1.5 text-slate-600" aria-label={tr('Remove file', 'امسح الملف')}><X className="w-4 h-4" /></button>
              </div>
            )}
            {!isImaging && form.file && (
              <button type="button" onClick={readImage} disabled={ocr.busy} className="w-full rounded-xl border border-teal-600 py-2.5 text-sm font-semibold text-teal-700 disabled:opacity-50 flex items-center justify-center gap-2">
                <ScanLine className="w-4 h-4" /> {ocr.busy ? tr('Reading the image…', 'بقرا الصورة…') : tr('Read the numbers from the image', 'اقرا الأرقام من الصورة')}
              </button>
            )}
            {ocr.results.length > 0 && (
              <div className="rounded-xl bg-teal-50 p-3 ring-1 ring-teal-200">
                <p className="text-sm font-semibold text-teal-900">{tr('Check what was read, then add it', 'راجع اللي اتقرا وبعدين ضيفه')}</p>
                <p className="mt-1 text-xs text-teal-800">{tr('Nothing is saved until you press add. Fix anything that looks wrong.', 'مفيش حاجة بتتحفظ غير لما تدوس ضيف. صحّح أي حاجة شكلها غلط.')}</p>
                {ocr.results.length > 1 && <p className="mt-1 text-xs text-teal-800">{tr('The image has several results: untick what you do not want.', 'الصورة فيها أكتر من نتيجة: شيل علامة اللي مش عايزه.')}</p>}
                <div className="mt-2 space-y-1">
                  {ocr.results.map((r, i) => (
                    <label key={i} className="flex items-center gap-2 text-sm">
                      <input type="checkbox" checked={r.on !== false} onChange={(e) => setOcr((o) => ({ ...o, results: o.results.map((x, j) => (j === i ? { ...x, on: e.target.checked } : x)) }))} />
                      <span className="text-slate-800">{r.name || tr('(no name)', '(بدون اسم)')}</span>
                      <span className="text-slate-600">{r.value} {r.unit}</span>
                      {(r.refLow || r.refHigh) && <span className="text-xs text-slate-400">({r.refLow || '—'}-{r.refHigh || '—'})</span>}
                    </label>
                  ))}
                </div>
                {ocr.unclear && <p className="mt-1 text-xs text-amber-800">{tr('Part of the image was unreadable, so some fields are empty.', 'جزء من الصورة مش واضح، فبعض الخانات فاضية.')}</p>}
                {ocr.notes.map((n, i) => <p key={i} className="mt-1 text-xs text-slate-600">{n}</p>)}
                <div className="mt-2 flex gap-2">
                  <button type="button" onClick={() => addRead(ocr.results)} className={`flex-1 rounded-xl py-2 text-sm font-semibold ${TEAL}`}>{tr('Add what is checked', 'ضيف اللي متعلم عليه')}</button>
                  <button type="button" onClick={() => setOcr({ busy: false, results: [], notes: [], unclear: false })} className="rounded-xl bg-white px-3 py-2 text-sm text-slate-600">{tr('Cancel', 'إلغاء')}</button>
                </div>
              </div>
            )}
          </div>
          <button className={`w-full rounded-xl py-3 font-semibold flex items-center justify-center gap-2 ${TEAL}`}><Plus className="w-5 h-5" /> {tr('Save', 'احفظ')}</button>
        </form>
      </div>
    );
  }

  return (
    <div className="pb-10">
      <Top title="Labs & Imaging" onBack={onBack} />
      <div className="px-5 space-y-3">
        <div className="flex rounded-xl bg-white p-1 shadow-sm">
          {[['lab', tr('Lab results', 'التحاليل')], ['imaging', tr('Imaging', 'الأشعة')]].map(([k, l]) => (
            <button key={k} onClick={() => setTab(k)} className={`flex-1 rounded-lg py-2 text-sm font-semibold ${tab === k ? 'bg-teal-600 text-white' : 'text-slate-600'}`}>{l}</button>
          ))}
        </div>

        <button onClick={() => { setForm({ date: today() }); setView('add'); }} className={`w-full rounded-xl py-3 font-semibold flex items-center justify-center gap-2 ${TEAL}`}>
          <Plus className="w-5 h-5" /> {tab === 'lab' ? tr('Add a result', 'ضيف نتيجة تحليل') : tr('Add a scan', 'ضيف أشعة')}
        </button>

        {tab === 'lab' && groups.length === 0 && (
          <p className="rounded-2xl bg-white p-6 text-center text-sm text-slate-500 shadow-sm">{tr('No lab results yet. Add one and CareMate will show whether it is inside the lab reference range, compare it with the previous result, and draw how it changes.', 'مفيش تحاليل مسجلة. ضيف نتيجة وCareMate هيقولك هي في المعدل المرجعي ولا لأ، ويقارنها بالنتيجة اللي قبلها، ويرسم إزاي بتتغير.')}</p>
        )}

        {tab === 'lab' && groups.map((g) => {
          const f = flag(g.latest);
          const [fl, flAr, color] = f ? FLAG[f] : [null, null, '#64748b'];
          const prev = g.previous ? Number(g.previous.value) : null;
          const now = Number(g.latest.value);
          const diff = prev !== null && Number.isFinite(prev) && Number.isFinite(now) ? now - prev : null;
          return (
            <div key={g.key} className="rounded-2xl bg-white p-4 shadow-sm">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-semibold text-slate-800" dir="auto">{g.name}</p>
                  <p className="text-xs text-slate-500">{fmtDate(g.latest.date)}{g.latest.place ? ` · ${g.latest.place}` : ''}</p>
                </div>
                <button onClick={() => del(g.latest.id)} aria-label={tr('Delete', 'امسح')} className="text-slate-300 hover:text-red-500"><Trash2 className="w-4 h-4" /></button>
              </div>
              <div className="mt-1 flex items-end gap-2">
                <p className="text-3xl font-bold" style={{ color }}>{g.latest.value}<span className="ms-1 text-sm font-normal text-slate-500">{g.latest.unit}</span></p>
                {f && <span className="mb-1 rounded-full px-2 py-0.5 text-xs font-semibold text-white" style={{ background: color }}>{tr(fl, flAr)}</span>}
              </div>
              {(g.latest.refLow !== '' || g.latest.refHigh !== '') && (
                <p className="text-xs text-slate-500">{tr('Reference', 'المعدل')}: {g.latest.refLow === '' ? '—' : g.latest.refLow} – {g.latest.refHigh === '' ? '—' : g.latest.refHigh} {g.latest.unit}</p>
              )}
              {diff !== null && (
                <p className="mt-1 text-xs text-slate-600">
                  {tr('Compared with', 'مقارنة بـ')} {fmtDate(g.previous.date)}: {g.previous.value} → {g.latest.value} ({diff > 0 ? '+' : ''}{Number(diff.toFixed(2))})
                </p>
              )}
              <Spark points={g.items.filter((i) => Number.isFinite(Number(i.value))).map((i) => ({ v: Number(i.value) }))} />
              {g.latest.notes && <p className="mt-1 text-sm text-slate-700" dir="auto">{g.latest.notes}</p>}
              <FileLink e={g.latest} />
              {g.items.length > 1 && (
                <details className="mt-2">
                  <summary className="cursor-pointer text-sm font-semibold text-teal-700">{tr('All results', 'كل النتائج')} ({g.items.length})</summary>
                  <ul className="mt-1 space-y-1">
                    {[...g.items].reverse().map((it) => {
                      const fi = flag(it);
                      return (
                        <li key={it.id} className="flex items-center justify-between border-b border-slate-100 py-1 text-sm">
                          <span className="text-slate-600">{fmtDate(it.date)}</span>
                          <span className="font-semibold" style={{ color: fi ? FLAG[fi][2] : '#334155' }}>{it.value} {it.unit}</span>
                          <button onClick={() => del(it.id)} aria-label={tr('Delete', 'امسح')} className="text-slate-300 hover:text-red-500"><Trash2 className="w-3.5 h-3.5" /></button>
                        </li>
                      );
                    })}
                  </ul>
                </details>
              )}
            </div>
          );
        })}

        {tab === 'imaging' && imaging.length === 0 && (
          <p className="rounded-2xl bg-white p-6 text-center text-sm text-slate-500 shadow-sm">{tr('No scans yet. Keep the report or the film photo here so you have it when the doctor asks.', 'مفيش أشعة مسجلة. احفظ تقرير الأشعة أو صورة الفيلم هنا عشان تبقى معاك لما الدكتور يطلبها.')}</p>
        )}

        {tab === 'imaging' && [...imaging].sort((a, b) => (b.date || '').localeCompare(a.date || '')).map((e) => (
          <div key={e.id} className="rounded-2xl bg-white p-4 shadow-sm">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="font-semibold text-slate-800 flex items-center gap-2"><ScanLine className="w-4 h-4 text-teal-600" /> <span dir="auto">{e.name}</span></p>
                <p className="text-xs text-slate-500">{fmtDate(e.date)}{e.place ? ` · ${e.place}` : ''}</p>
              </div>
              <button onClick={() => del(e.id)} aria-label={tr('Delete', 'امسح')} className="text-slate-300 hover:text-red-500"><Trash2 className="w-4 h-4" /></button>
            </div>
            {e.notes && <p className="mt-1 text-sm text-slate-700" dir="auto">{e.notes}</p>}
            <FileLink e={e} />
          </div>
        ))}

        <p className="flex items-center justify-center gap-1 text-[11px] text-slate-400"><AlertTriangle className="w-3 h-3" /> {tr('Reference ranges come from your lab. CareMate does not interpret results; ask your doctor.', 'المعدلات المرجعية من المعمل. CareMate مش بيفسّر النتائج، اسأل الدكتور.')}</p>
      </div>
    </div>
  );
}
