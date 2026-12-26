// مكتبة الصحة: مواضيع صحية بالعربي، ملخّصة من صفحات منظمة الصحة العالمية.
// المكتبة دي للقراءة بس، ومابتغيّرش أي بيانات في الحساب، ومابتشتغلش من غير إنترنت
// لأن المحتوى نفسه محفوظ جوه التطبيق مع لينك المصدر.
import { tr } from './i18n.js';
import React, { useState } from 'react';
import { Search, ExternalLink, Info, HeartPulse, Droplet, Scale, Brain, Wind, Droplets, ChevronLeft } from 'lucide-react';
import { TEAL, Top } from './ui.jsx';
import { TOPICS, LIBRARY_SOURCE } from './library-data.js';

const ICONS = { heart: HeartPulse, droplet: Droplet, scale: Scale, brain: Brain, wind: Wind, blood: Droplets };

export default function Library({ onBack }) {
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(null);

  const needle = q.trim().toLowerCase();
  const list = TOPICS.filter((t) => !needle || `${t.title[0]} ${t.title[1]} ${t.lead[0]} ${t.lead[1]}`.toLowerCase().includes(needle));

  if (open) {
    const t = open;
    const Icon = ICONS[t.icon] || HeartPulse;
    return (
      <div className="pb-10">
        <Top title="Health library" onBack={() => setOpen(null)} />
        <div className="space-y-3 px-5">
          <div className="rounded-2xl bg-white p-4 shadow-sm">
            <p className="flex items-center gap-2 text-lg font-bold text-slate-800"><Icon className="h-5 w-5 text-teal-600" /> {tr(t.title[0], t.title[1])}</p>
            <p className="mt-1 text-sm text-slate-600">{tr(t.lead[0], t.lead[1])}</p>
          </div>

          <div className="rounded-2xl bg-white p-4 shadow-sm">
            <p className="mb-2 font-semibold text-slate-800">{tr('Key facts', 'حقائق مهمة')}</p>
            <ul className="space-y-2">
              {t.facts.map((f, i) => (
                <li key={i} className="flex gap-2 text-sm text-slate-700"><span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-teal-500" />{tr(f[0], f[1])}</li>
              ))}
            </ul>
          </div>

          <div className="rounded-2xl bg-white p-4 shadow-sm">
            <p className="mb-2 font-semibold text-slate-800">{tr('What you can do', 'تعمل إيه')}</p>
            <ul className="space-y-2">
              {t.tips.map((f, i) => (
                <li key={i} className="flex gap-2 text-sm text-slate-700"><span className="mt-0.5 shrink-0 rounded-full bg-teal-50 px-1.5 text-[11px] font-bold text-teal-700">{i + 1}</span>{tr(f[0], f[1])}</li>
              ))}
            </ul>
          </div>

          <div className="rounded-2xl bg-white p-4 shadow-sm">
            <p className="flex items-center gap-2 text-sm text-slate-600"><Info className="h-4 w-4 text-teal-600" /> {tr('Source', 'المصدر')}</p>
            <a href={t.source} target="_blank" rel="noreferrer" className="mt-1 flex items-center gap-1 text-sm font-medium text-teal-700 underline" dir="ltr">
              {tr('WHO fact sheet', 'صفحة منظمة الصحة العالمية')} <ExternalLink className="h-3.5 w-3.5" />
            </a>
            <p className="mt-1 text-[11px] text-slate-400">{tr(`Updated ${t.updated}. Summarised from the WHO Arabic fact sheet; the wording here is ours.`, `آخر تحديث ${t.updated}. ملخّص من صفحة منظمة الصحة العالمية بالعربي، والصياغة هنا بصياغتنا.`)}</p>
            <p className="mt-2 rounded-xl bg-amber-50 p-2 text-[11px] text-amber-800">{tr('This is general information, not a diagnosis or a prescription. Your doctor knows your case.', 'دي معلومات عامة، مش تشخيص ولا وصفة. الدكتور بتاعك هو اللي يعرف حالتك.')}</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="pb-10">
      <Top title="Health library" onBack={onBack} />
      <div className="space-y-3 px-5">
        <div className="rounded-2xl bg-white p-4 shadow-sm">
          <p className="font-semibold text-slate-800">{tr('Health library', 'مكتبة الصحة')}</p>
          <p className="mt-1 text-sm text-slate-600">{tr('Short, plain topics in Arabic, summarised from the World Health Organization’s own Arabic fact sheets. Each topic links to its source, and the whole library works without internet.', 'مواضيع قصيرة وبسيطة بالعربي، ملخّصة من صفحات منظمة الصحة العالمية بالعربي. كل موضوع فيه لينك مصدره، والمكتبة كلها شغالة من غير إنترنت.')}</p>
          <p className="mt-2 text-[11px] text-slate-400">{tr(`Source: ${LIBRARY_SOURCE.name[0]} · ${LIBRARY_SOURCE.license[0]}`, `المصدر: ${LIBRARY_SOURCE.name[1]} · ${LIBRARY_SOURCE.license[1]}`)}</p>
        </div>

        <div className="flex items-center gap-2 rounded-xl bg-white px-3 py-2 shadow-sm">
          <Search className="h-4 w-4 text-slate-400" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={tr('Search: pressure, sugar, weight…', 'دوّر: ضغط، سكر، وزن…')} className="w-full bg-transparent text-sm outline-none" />
        </div>

        {list.length === 0 && <p className="rounded-2xl bg-white p-4 text-sm text-slate-500 shadow-sm">{tr('Nothing matches that word. Try: pressure, sugar, weight, mood, asthma, blood.', 'مفيش حاجة بالكلمة دي. جرّب: ضغط، سكر، وزن، مزاج، ربو، دم.')}</p>}

        {list.map((t) => {
          const Icon = ICONS[t.icon] || HeartPulse;
          return (
            <button key={t.id} onClick={() => setOpen(t)} className="flex w-full items-center gap-3 rounded-2xl bg-white p-4 text-start shadow-sm">
              <span className="rounded-xl bg-teal-50 p-2"><Icon className="h-5 w-5 text-teal-600" /></span>
              <span className="min-w-0 flex-1">
                <span className="block font-semibold text-slate-800">{tr(t.title[0], t.title[1])}</span>
                <span className="block truncate text-xs text-slate-500">{tr(t.lead[0], t.lead[1])}</span>
              </span>
              <ChevronLeft className="h-4 w-4 shrink-0 text-slate-300 rtl:rotate-180" />
            </button>
          );
        })}
      </div>
    </div>
  );
}
