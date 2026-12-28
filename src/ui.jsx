import { tr, LANG, switchLang } from './i18n.js';
import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

export const TEAL = 'bg-teal-600 hover:bg-teal-700 text-white';

// سطر أسفل كل شاشة: نفس النص ونفس الحجم في العربي والإنجليزي
export const Footer = ({ className = '' }) => (
  <footer dir="ltr" className={`print:hidden mt-auto pt-2 text-center text-[10px] text-slate-400 ${className}`}>CareMate. <span className="font-semibold text-slate-500">MH©2027</span></footer>
);
const BOX = 'mt-1 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 outline-none focus:border-teal-500';

export const Field = ({ label, ...p }) => (
  <label className="block">
    <span className="text-sm text-slate-600">{tr(label)}</span>
    <input {...p} className={BOX} />
  </label>
);

export const Area = ({ label, ...p }) => (
  <label className="block">
    <span className="text-sm text-slate-600">{tr(label)}</span>
    <textarea rows={2} dir="auto" {...p} className={BOX} />
  </label>
);

// زر الرجوع: نفس الشكل ونفس المكان في كل الشاشات. في العربي السهم بيشاور لليمين.
export const BackBtn = ({ onClick, label }) => {
  const Arrow = LANG === 'ar' ? ChevronRight : ChevronLeft;
  return (
    <button onClick={onClick} aria-label={tr('Back', 'رجوع')}
      className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1.5 text-sm font-semibold text-teal-700 shadow-sm ring-1 ring-slate-200 active:scale-95">
      <Arrow className="w-4 h-4" />
      {label !== false && <span>{tr('Back', 'رجوع')}</span>}
    </button>
  );
};

export const Top = ({ title, onBack, right }) => (
  <div className="flex items-center justify-between px-5 pt-6 pb-3">
    {onBack ? <BackBtn onClick={onBack} /> : <span className="w-[70px]" />}
    <h1 className="text-lg font-semibold text-slate-800">{tr(title)}</h1>
    <span className="w-[70px] flex justify-end">{right}</span>
  </div>
);
