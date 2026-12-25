import { tr, LANG, switchLang } from './i18n.js';
import React from 'react';
import { ChevronLeft } from 'lucide-react';

export const TEAL = 'bg-teal-600 hover:bg-teal-700 text-white';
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

export const Top = ({ title, onBack, right }) => (
  <div className="flex items-center justify-between px-5 pt-6 pb-3">
    {onBack ? (
      <button onClick={onBack} aria-label="Back" className="p-1"><ChevronLeft /></button>
    ) : <span className="w-8" />}
    <h1 className="text-lg font-semibold text-slate-800">{tr(title)}</h1>
    <span className="w-8 flex justify-end">{right}</span>
  </div>
);
