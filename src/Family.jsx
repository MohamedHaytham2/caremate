// الملف الصحي للعائلة: إضافة أفراد، والتبديل بينهم، وكل فرد بياناته منفصلة.
// صلاحية الاطلاع: صاحب الحساب بس هو اللي يشوف كل الملفات؛ الدكتور بيشوف نسخة وقت المشاركة بس.
import { tr, LANG } from './i18n.js';
import React, { useState } from 'react';
import { Users, Plus, Trash2, ShieldCheck, AlertTriangle, UserRound } from 'lucide-react';
import { TEAL, Top, Field } from './ui.jsx';
import { loadProfiles, saveProfiles, activeId, setActive, countsFor } from './family.js';
import { pushRemote } from './sync.js';

const RELATIONS = [['me', 'Myself', 'أنا'], ['wife', 'Wife', 'الزوجة'], ['husband', 'Husband', 'الزوج'], ['son', 'Son', 'الابن'], ['daughter', 'Daughter', 'البنت'], ['father', 'Father', 'الأب'], ['mother', 'Mother', 'الأم'], ['other', 'Other', 'حد تاني']];
const COLORS = ['#0d9488', '#0284c7', '#7c3aed', '#db2777', '#ea580c', '#65a30d'];

export default function Family({ ownerName, onBack, say }) {
  const [profiles, setProfiles] = useState(loadProfiles());
  const [form, setForm] = useState({ name: '', relation: 'son', birth: '' });
  const [editing, setEditing] = useState(null);
  const active = activeId();

  const save = (e) => {
    e.preventDefault();
    if (!form.name.trim()) return say(tr('Write the name.', 'اكتب الاسم.'));
    const list = editing
      ? profiles.map((p) => (p.id === editing ? { ...p, ...form, name: form.name.trim() } : p))
      : [...profiles, { id: String(Date.now()), name: form.name.trim(), relation: form.relation, birth: form.birth, color: COLORS[profiles.length % COLORS.length] }];
    saveProfiles(list);
    pushRemote().catch(() => {}); // لازم تتحفظ في الحساب قبل أي إعادة تحميل
    setProfiles(list);
    setForm({ name: '', relation: 'son', birth: '' });
    setEditing(null);
    say(tr('Saved', 'اتحفظ'));
  };

  const remove = (id) => {
    if (!window.confirm(tr('Delete this member and all of their records on this account?', 'تمسح الفرد ده وكل بياناته من الحساب؟'))) return;
    const pre = `caremate2:p${id}:`;
    Object.keys(localStorage).filter((k) => k.startsWith(pre)).forEach((k) => localStorage.removeItem(k));
    const list = profiles.filter((p) => p.id !== id);
    saveProfiles(list);
    pushRemote().catch(() => {});
    setProfiles(list);
    if (active === id) { setActive('me'); window.location.reload(); }
  };

  const use = async (id) => {
    await pushRemote().catch(() => {}); // نتأكد إن قائمة الأفراد على السيرفر قبل التبديل
    setActive(id);
    window.location.reload();
  };

  const age = (birth) => {
    if (!birth) return '';
    const y = Number(String(birth).slice(0, 4));
    return Number.isFinite(y) ? String(new Date().getFullYear() - y) : '';
  };

  const row = (p) => {
    const c = countsFor(p.id);
    const on = p.id === active;
    return (
      <div key={p.id} className={`rounded-2xl bg-white p-4 shadow-sm ring-1 ${on ? 'ring-teal-400' : 'ring-slate-100'}`}>
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-full text-white" style={{ background: p.color || '#0d9488' }}><UserRound className="w-5 h-5" /></div>
          <div className="min-w-0 flex-1">
            <p className="font-semibold text-slate-800">{p.name} {on && <span className="ms-1 rounded-full bg-teal-50 px-2 py-0.5 text-[11px] font-bold text-teal-700">{tr('Showing now', 'معروض دلوقتي')}</span>}</p>
            <p className="text-xs text-slate-500">{tr(...(RELATIONS.find((r) => r[0] === p.relation)?.slice(1) || ['Other', 'حد تاني']))}{age(p.birth) ? ` · ${age(p.birth)} ${tr('years', 'سنة')}` : ''}</p>
            <p className="mt-1 text-xs text-slate-400">{c.meds} {tr('medicines', 'أدوية')} · {c.readings} {tr('readings', 'قياس')} · {c.symptoms} {tr('symptoms', 'عرض')} · {c.labs} {tr('labs', 'تحليل')} · {c.plan} {tr('plan items', 'مهمة')}</p>
          </div>
        </div>
        <div className="mt-2 flex flex-wrap gap-2">
          {!on && <button onClick={() => use(p.id)} className="rounded-full bg-teal-600 px-3 py-1 text-xs font-semibold text-white">{tr('Open this file', 'افتح الملف ده')}</button>}
          <button onClick={() => { setEditing(p.id); setForm({ name: p.name, relation: p.relation, birth: p.birth || '' }); }} className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">{tr('Edit', 'تعديل')}</button>
          <button onClick={() => remove(p.id)} className="inline-flex items-center gap-1 rounded-full bg-red-50 px-3 py-1 text-xs font-semibold text-red-700"><Trash2 className="w-3 h-3" /> {tr('Delete', 'امسح')}</button>
        </div>
      </div>
    );
  };

  const me = { id: 'me', name: ownerName || tr('Me', 'أنا'), relation: 'me', color: '#0f766e' };

  return (
    <div className="pb-10">
      <Top title="Family health profiles" onBack={onBack} />
      <div className="px-5 space-y-3 md:max-w-lg md:mx-auto">
        <div className="rounded-2xl bg-white p-4 shadow-sm">
          <p className="flex items-center gap-2 font-semibold text-slate-800"><Users className="w-4 h-4 text-teal-600" /> {tr('One account, a separate file for each person', 'حساب واحد، وملف منفصل لكل فرد')}</p>
          <p className="mt-1 text-sm text-slate-600">{tr('Add the people you care for. Each one has their own medicines, readings, symptoms, labs and plan, and nothing mixes between them.', 'ضيف اللي بتتابعهم. كل واحد ليه أدويته وقياساته وأعراضه وتحاليله وخطته، ومفيش حاجة بتتخلط بينهم.')}</p>
        </div>

        {row(me)}
        {profiles.map(row)}

        <form onSubmit={save} className="rounded-2xl bg-white p-4 shadow-sm space-y-2">
          <p className="font-semibold text-slate-800">{editing ? tr('Edit the member', 'تعديل الفرد') : tr('Add a family member', 'ضيف فرد من العيلة')}</p>
          <Field label="Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          <label className="block">
            <span className="text-sm text-slate-600">{tr('Relation', 'القرابة')}</span>
            <select value={form.relation} onChange={(e) => setForm({ ...form, relation: e.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 outline-none focus:border-teal-500">
              {RELATIONS.map(([v, en, ar]) => <option key={v} value={v}>{tr(en, ar)}</option>)}
            </select>
          </label>
          <Field label="Date of birth (optional)" type="date" value={form.birth} onChange={(e) => setForm({ ...form, birth: e.target.value })} />
          <div className="flex gap-2">
            <button className={`flex-1 rounded-xl py-3 font-semibold flex items-center justify-center gap-2 ${TEAL}`}><Plus className="w-4 h-4" /> {editing ? tr('Save changes', 'احفظ التعديل') : tr('Add', 'ضيف')}</button>
            {editing && <button type="button" onClick={() => { setEditing(null); setForm({ name: '', relation: 'son', birth: '' }); }} className="rounded-xl border border-slate-200 px-4 text-sm text-slate-600">{tr('Cancel', 'إلغاء')}</button>}
          </div>
        </form>

        <div className="rounded-2xl bg-white p-4 text-sm text-slate-600 shadow-sm">
          <p className="flex items-center gap-2 font-semibold text-slate-800"><ShieldCheck className="w-4 h-4 text-teal-600" /> {tr('Who can see these files', 'مين يقدر يشوف الملفات دي')}</p>
          <ul className="mt-1 list-disc space-y-1 ps-5">
            <li>{tr('You, from your own account, on any device.', 'إنت، من حسابك، على أي جهاز.')}</li>
            <li>{tr('A doctor sees only the link you create for a specific share, and you can stop it at any time.', 'الدكتور يشوف بس الرابط اللي بتعمله لمشاركة معينة، وتقدر توقفه في أي وقت.')}</li>
          </ul>
          <p className="mt-2 flex items-center gap-2 font-semibold text-slate-800"><AlertTriangle className="w-4 h-4 text-amber-600" /> {tr('Not available yet', 'لسه مش متاح')}</p>
          <ul className="mt-1 list-disc space-y-1 ps-5">
            <li>{tr('A family member cannot log in with their own account yet; for now you manage their file from yours.', 'الفرد من العيلة لسه ما يقدرش يسجل دخول بحسابه؛ دلوقتي إنت بتدير ملفه من حسابك.')}</li>
            <li>{tr('Their own consent to share is not a separate step yet: only what you choose to share goes out.', 'موافقة الفرد نفسه على المشاركة لسه مش خطوة منفصلة: بيخرج بس اللي إنت تختار تشاركه.')}</li>
          </ul>
        </div>
      </div>
    </div>
  );
}
