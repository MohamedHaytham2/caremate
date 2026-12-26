// مسح دوا بالكاميرا: صورة العلبة → قراءة الاسم والمادة الفعالة والتركيز والشكل والشركة
// → مراجعة وتعديل → حفظ في الأدوية. مفيش حاجة بتتحفظ من غير تأكيد.
import { tr } from './i18n.js';
import React, { useState } from 'react';
import { Camera, ScanLine, Check, X, AlertTriangle, Plus, Search } from 'lucide-react';
import { TEAL, Field, Top } from './ui.jsx';
import { askAI, prepareFile, toPayload } from './ai.js';

const FORMS = ['Tablet', 'Capsule', 'Syrup', 'Injection', 'Cream', 'Drops', 'Inhaler', 'Suppository', 'Sachet'];
const FORMS_AR = { Tablet: 'أقراص', Capsule: 'كبسولات', Syrup: 'شراب', Injection: 'حقن', Cream: 'كريم', Drops: 'قطرة', Inhaler: 'بخاخ', Suppository: 'لبوس', Sachet: 'أكياس' };

export default function Scan({ record, onAdd, onBack, say }) {
  const [photo, setPhoto] = useState('');
  const [busy, setBusy] = useState(false);
  const [draft, setDraft] = useState(null);
  const [saved, setSaved] = useState(false);
  const [term, setTerm] = useState('');
  const [matches, setMatches] = useState(null);

  const pick = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const data = await prepareFile(file);
      setPhoto(data);
      setDraft(null);
      setSaved(false);
    } catch (err) { say(err.message); }
  };

  const scan = async () => {
    if (!photo) return say(tr('Take a photo of the box first.', 'صوّر العلبة الأول.'));
    if (!window.confirm(tr('The photo and your recorded allergies and medicines will be sent to an external AI service to be read. On the free tier the provider may use them to improve its products. Continue?', 'الصورة والحساسية والأدوية المسجلة عندك هيتبعتوا لخدمة ذكاء اصطناعي خارجية عشان تتقرا، وفي الباقة المجانية ممكن مقدم الخدمة يستخدمها في تحسين منتجاته. تكمل؟'))) return;
    setBusy(true);
    try {
      const { medicine } = await askAI({ task: 'scan', file: toPayload(photo), record });
      const check = medicine.check || null;
      const eg = check && check.source === 'Egyptian drug database' ? check : null;
      setDraft({
        name: medicine.name || (eg ? eg.name : ''),
        activeIngredient: medicine.activeIngredient || (eg ? eg.ingredient : ''),
        strength: medicine.strength || (eg ? eg.strength : ''),
        form: medicine.form || (eg ? eg.form : ''),
        manufacturer: medicine.manufacturer || (eg ? eg.manufacturer : ''),
        barcode: medicine.barcode || '',
        unclear: !!medicine.unclear,
        check,
        degraded: !!medicine.degraded,
        warnings: Array.isArray(medicine.warnings) ? medicine.warnings : [],
        time: '09:00',
        freq: 'Daily',
      });
    } catch (err) { say(err.message); }
    setBusy(false);
  };

  // بحث بالاسم في قاعدة الأدوية: شغال حتى لو قراءة الصور مش متاحة
  const lookup = async () => {
    if (term.trim().length < 3) return say(tr('Write at least three letters of the name.', 'اكتب ٣ حروف على الأقل من الاسم.'));
    setBusy(true); setMatches(null);
    try {
      const { matches: found } = await askAI({ task: 'lookup', name: term.trim() });
      if (!found?.length) say(tr('Nothing found with that name. Check the spelling on the box.', 'مفيش نتيجة بالاسم ده. راجع الكتابة على العلبة.'));
      else setMatches(found);
    } catch (err) { say(err.message); }
    setBusy(false);
  };

  const pickMatch = (m) => {
    setDraft({
      name: m.name,
      activeIngredient: m.ingredient || '',
      strength: m.strength || '',
      form: m.form || '',
      manufacturer: m.manufacturer || '',
      barcode: '',
      unclear: false, warnings: [], time: '09:00', freq: 'Daily',
      check: { verified: true, source: m.source || 'RxNorm', rxcui: m.rxcui, ingredient: m.ingredient || m.name, ar: m.ar, manufacturer: m.manufacturer, price: m.price },
      degraded: false,
    });
    setMatches(null);
  };

  const add = () => {
    if (!draft.name.trim()) return say(tr('Write the medicine name.', 'اكتب اسم الدوا.'));
    onAdd({
      name: draft.name.trim(),
      dosage: draft.strength || tr('1 Tablet', 'قرص'),
      note: [draft.activeIngredient, draft.manufacturer, draft.form].filter(Boolean).join(' · '),
      freq: draft.freq,
      time: draft.time || '09:00',
      scanned: { activeIngredient: draft.activeIngredient, strength: draft.strength, form: draft.form, manufacturer: draft.manufacturer, barcode: draft.barcode },
    });
    setSaved(true);
    say(tr('Added to your medicines', 'اتضاف لأدويتك'));
  };

  const set = (patch) => setDraft((d) => ({ ...d, ...patch }));

  return (
    <div className="pb-10">
      <Top title="Scan a medicine" onBack={onBack} />
      <div className="px-5 space-y-3 md:max-w-lg md:mx-auto">
        <div className="rounded-2xl bg-white p-4 shadow-sm">
          <p className="text-sm text-slate-600">{tr('Photograph the front of the box, where the name and the strength are printed.', 'صوّر وش العلبة اللي مكتوب عليه الاسم والتركيز.')}</p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-semibold text-slate-700">
              <Camera className="w-4 h-4 text-teal-600" /> {photo ? tr('Change the photo', 'غيّر الصورة') : tr('Take a photo', 'صوّر العلبة')}
              <input type="file" accept="image/*" capture="environment" onChange={pick} className="sr-only" />
            </label>
            <button onClick={scan} disabled={busy || !photo} className={`flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-semibold disabled:opacity-50 ${TEAL}`}>
              <ScanLine className="w-4 h-4" /> {busy ? tr('Reading…', 'بقرا…') : tr('Read the box', 'اقرا العلبة')}
            </button>
          </div>
          {photo && <img src={photo} alt={tr('Medicine box', 'علبة الدوا')} className="mt-3 max-h-56 rounded-xl object-contain" />}
          <p className="mt-2 text-[11px] text-slate-400">{tr('Nothing is saved until you confirm it below.', 'مفيش حاجة محفوظة غير لما تأكد تحت.')}</p>
          <div className="mt-3 border-t border-slate-100 pt-3">
            <p className="text-sm text-slate-600">{tr('Or type the name on the box and look it up in the medicine database', 'أو اكتب الاسم اللي على العلبة ودوّر عليه في قاعدة الأدوية')}</p>
            <div className="mt-2 flex gap-2">
              <input value={term} onChange={(e) => setTerm(e.target.value)} placeholder={tr('Clavimox', 'كلافيموكس')} dir="auto" className="min-w-0 flex-1 rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-teal-500" />
              <button onClick={lookup} disabled={busy} className="flex items-center gap-1 rounded-xl border border-teal-600 px-3 py-2.5 text-sm font-semibold text-teal-700 disabled:opacity-60"><Search className="w-4 h-4" /> {tr('Look up', 'دوّر')}</button>
            </div>
            {matches?.length > 0 && (
              <div className="mt-2 space-y-1">
                {matches.map((m, i) => (
                  <button key={m.rxcui || i} onClick={() => pickMatch(m)} className="w-full rounded-xl bg-slate-50 px-3 py-2 text-start">
                    <span className="block text-sm text-slate-800" dir="auto">{m.ar ? `${m.ar} · ` : ''}{m.name}</span>
                    <span className="block text-[11px] text-slate-500" dir="auto">{[m.ingredient, m.manufacturer, m.price].filter(Boolean).join(' · ')}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {draft && (
          <div className="rounded-2xl bg-white p-4 shadow-sm space-y-3">
            <div className="flex items-center justify-between">
              <p className="font-semibold text-slate-800">{tr('What it read', 'اللي اتقرا')}</p>
              {draft.unclear && <span className="flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-800"><AlertTriangle className="w-3 h-3" /> {tr('Partly unclear', 'جزء مش واضح')}</span>}
            </div>
            {draft.check?.verified ? (
              <div className="rounded-xl bg-teal-50 p-2 text-xs font-semibold text-teal-900">
                <p className="flex items-center gap-1"><Check className="w-3.5 h-3.5" /> {draft.check.source === 'Egyptian drug database'
                  ? tr('Found in the Egyptian drug database', 'موجود في قاعدة الأدوية المصرية')
                  : tr('Checked against the medicine database', 'اتأكد من قاعدة الأدوية')}</p>
                <p className="mt-0.5 font-normal" dir="auto">{draft.check.ar ? `${draft.check.ar} · ` : ''}{draft.check.ingredient}{draft.check.manufacturer ? ` · ${draft.check.manufacturer}` : ''}{draft.check.price ? ` · ${draft.check.price}` : ''}</p>
              </div>
            ) : draft.check ? (
              <p className="flex items-center gap-1 rounded-xl bg-amber-50 p-2 text-xs font-semibold text-amber-800"><AlertTriangle className="w-3.5 h-3.5" /> {tr('Not in the medicine database: read from the box only, so check the name and strength on the package.', 'مش موجود في قاعدة الأدوية: اللي مكتوب على العلبة بس، فدقق الاسم والتركيز عليها.')}</p>
            ) : null}
            <Field label="Medicine name" value={draft.name} onChange={(e) => set({ name: e.target.value })} dir="auto" />
            <div className="grid grid-cols-2 gap-3">
              <Field label="Active ingredient" value={draft.activeIngredient} onChange={(e) => set({ activeIngredient: e.target.value })} dir="auto" />
              <Field label="Strength" value={draft.strength} onChange={(e) => set({ strength: e.target.value })} dir="auto" placeholder="500 mg" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <label className="block">
                <span className="text-sm text-slate-600">{tr('Form', 'الشكل')}</span>
                <select value={draft.form} onChange={(e) => set({ form: e.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 outline-none focus:border-teal-500">
                  <option value="">—</option>
                  {FORMS.map((f) => <option key={f} value={f}>{tr(f, FORMS_AR[f])}</option>)}
                </select>
              </label>
              <Field label="Manufacturer" value={draft.manufacturer} onChange={(e) => set({ manufacturer: e.target.value })} dir="auto" />
            </div>
            <Field label="Barcode (if printed)" value={draft.barcode} onChange={(e) => set({ barcode: e.target.value })} dir="ltr" inputMode="numeric" />
            <div className="grid grid-cols-2 gap-3">
              <Field label="Reminder time" type="time" value={draft.time} onChange={(e) => set({ time: e.target.value })} />
              <label className="block">
                <span className="text-sm text-slate-600">{tr('Repeat', 'التكرار')}</span>
                <select value={draft.freq} onChange={(e) => set({ freq: e.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 outline-none focus:border-teal-500">
                  {[['Daily', 'Daily', 'كل يوم'], ['Weekly', 'Weekly', 'أسبوعي'], ['As needed', 'As needed', 'عند الحاجة']].map(([v, en, ar]) => <option key={v} value={v}>{tr(en, ar)}</option>)}
                </select>
              </label>
            </div>
            {draft.warnings?.length > 0 && (
              <div role="alert" className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
                <p className="flex items-center gap-1 font-semibold"><AlertTriangle className="w-4 h-4" /> {tr('Worth checking with the pharmacist', 'يفضل تراجع الصيدلي')}</p>
                <ul className="mt-1 list-disc space-y-0.5 ps-5 text-xs">
                  {draft.warnings.map((w, i) => <li key={i} dir="auto">{w}</li>)}
                </ul>
              </div>
            )}
            <div className="flex gap-2">
              <button onClick={add} disabled={saved} className={`flex flex-1 items-center justify-center gap-2 rounded-xl py-3 font-semibold disabled:opacity-60 ${TEAL}`}><Check className="w-5 h-5" /> {saved ? tr('Added', 'اتضاف') : tr('Confirm and add', 'أكد وضيف')}</button>
              <button onClick={() => { setDraft(null); setSaved(false); }} className="rounded-xl border border-slate-200 px-4 text-sm font-semibold text-slate-600"><X className="w-4 h-4" /></button>
            </div>
            <p className="text-[11px] text-slate-400">{tr('Check the name and strength against the box before you add it. CareMate is not a pharmacist.', 'راجع الاسم والتركيز على العلبة قبل ما تضيفه. CareMate مش صيدلي.')}</p>
          </div>
        )}

        {saved && (
          <div className="rounded-2xl bg-teal-50 p-4 text-sm text-teal-900 shadow-sm">
            <p className="font-semibold">{tr('Saved to your medicines', 'اتحفظ في أدويتك')}</p>
            <p className="mt-1 text-xs">{tr('It now appears in Medications with its reminder time, and in your adherence record.', 'بقى ظاهر في الأدوية بموعد التذكير، وفي سجل الالتزام.')}</p>
            <button onClick={onBack} className={`mt-3 flex w-full items-center justify-center gap-2 rounded-xl py-2.5 font-semibold ${TEAL}`}><Plus className="w-4 h-4" /> {tr('Back to medications', 'رجوع للأدوية')}</button>
          </div>
        )}
      </div>
    </div>
  );
}
