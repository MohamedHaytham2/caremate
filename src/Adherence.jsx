// الالتزام بالأدوية: نسبة الالتزام أسبوعي وشهري، لكل دوا وللكل،
// مع سجل كامل لكل دوا وتنبيه لو الجرعات بتتفوت.
import { tr, LANG, arCount, fmtDate } from './i18n.js';
import React, { useState } from 'react';
import { Check, Clock, X, AlertTriangle, ChevronRight } from 'lucide-react';
import { Top } from './ui.jsx';
import { adherenceFor, daysBack, daysBetween, doseStatus, doseEntry, REASONS, todayStr, scheduledOn, startedOn } from './adherence.js';

const COLOR = { taken: '#0d9488', snoozed: '#0284c7', skipped: '#d97706', missed: '#dc2626', pending: '#94a3b8' };
const LABEL = {
  taken: ['Taken', 'اتاخد'],
  snoozed: ['Snoozed', 'متأجل'],
  skipped: ['Skipped', 'مترفض'],
  missed: ['Missed', 'فات'],
  pending: ['Due', 'مستني'],
};

const Bar = ({ pct }) => (
  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
    <div className="h-full rounded-full" style={{ width: `${pct ?? 0}%`, background: (pct ?? 0) >= 80 ? '#0d9488' : (pct ?? 0) >= 50 ? '#d97706' : '#dc2626' }} />
  </div>
);

export default function Adherence({ meds = [], onBack, onLog }) {
  const [range, setRange] = useState(7);
  const [open, setOpen] = useState(null);
  const from = daysBack(range - 1), to = todayStr();
  const stats = adherenceFor(meds, from, to);
  const days = daysBetween(from, to);

  return (
    <div className="pb-10">
      <Top title="Adherence" onBack={onBack} />
      <div className="px-5 space-y-3">
        <div className="flex rounded-xl bg-white p-1 shadow-sm">
          {[[7, 'This week', 'الأسبوع'], [30, 'This month', 'الشهر']].map(([d, en, ar]) => (
            <button key={d} onClick={() => setRange(d)} className={`flex-1 rounded-lg py-2 text-sm font-semibold ${range === d ? 'bg-teal-600 text-white' : 'text-slate-600'}`}>{tr(en, ar)}</button>
          ))}
        </div>

        <div className="rounded-2xl bg-white p-4 shadow-sm">
          <div className="flex items-end justify-between">
            <div>
              <p className="text-sm text-slate-500">{tr('Overall adherence', 'الالتزام الكلي')}</p>
              <p className="text-4xl font-bold" style={{ color: stats.pct === null ? '#94a3b8' : stats.pct >= 80 ? '#0d9488' : stats.pct >= 50 ? '#d97706' : '#dc2626' }}>{stats.pct === null ? '—' : `${stats.pct}%`}</p>
            </div>
            <div className="text-end text-xs text-slate-600">
              <p>{tr('Taken', 'اتاخد')}: <span className="font-semibold text-teal-700">{stats.taken}</span></p>
              <p>{tr('Missed', 'فات')}: <span className="font-semibold text-red-600">{stats.missed}</span></p>
              <p>{tr('Skipped', 'مترفض')}: <span className="font-semibold text-amber-600">{stats.skipped}</span></p>
            </div>
          </div>
          <div className="mt-3"><Bar pct={stats.pct} /></div>
          <p className="mt-2 text-xs text-slate-500">{tr('Out of', 'من')} {stats.due} {LANG === 'ar' ? arCount(stats.due, ['جرعة مطلوبة', 'جرعتين مطلوبة', 'جرعات مطلوبة']) : tr('scheduled doses')} · {fmtDate(from)} → {fmtDate(to)}</p>
        </div>

        {stats.per.filter((p) => p.missed + p.skipped >= 2).length > 0 && (
          <div role="alert" className="rounded-2xl bg-amber-50 p-4 text-sm text-amber-900 shadow-sm">
            <p className="flex items-center gap-2 font-semibold"><AlertTriangle className="w-4 h-4" /> {tr('Doses are being missed', 'في جرعات بتتفوت')}</p>
            <p className="mt-1 text-xs">{stats.per.filter((p) => p.missed + p.skipped >= 2).map((p) => `${p.name} (${p.missed + p.skipped})`).join(' · ')}</p>
            <p className="mt-1 text-xs">{tr('Tell your doctor or pharmacist. Do not stop a medicine on your own.', 'كلّم الدكتور أو الصيدلي. ولو هتبطل دوا، متعملهاش لوحدك.')}</p>
          </div>
        )}

        {meds.length === 0 && <p className="rounded-2xl bg-white p-6 text-center text-sm text-slate-500 shadow-sm">{tr('No medications yet.', 'مفيش أدوية لسه.')}</p>}

        {meds.map((m) => {
          const p = stats.per.find((x) => x.id === m.id);
          const isOpen = open === m.id;
          return (
            <div key={m.id} className="rounded-2xl bg-white p-4 shadow-sm">
              <button onClick={() => setOpen(isOpen ? null : m.id)} className="flex w-full items-center justify-between text-start">
                <div className="min-w-0">
                  <p className="font-semibold text-slate-800" dir="auto">{m.name}</p>
                  <p className="text-xs text-slate-500">{m.dosage} · {tr(m.freq, { Daily: 'كل يوم', Weekly: 'أسبوعي', 'As needed': 'عند الحاجة' }[m.freq] || m.freq)}</p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-lg font-bold" style={{ color: p.pct === null ? '#94a3b8' : p.pct >= 80 ? '#0d9488' : p.pct >= 50 ? '#d97706' : '#dc2626' }}>{p.pct === null ? '—' : `${p.pct}%`}</span>
                  <ChevronRight className={`w-4 h-4 text-slate-400 transition ${isOpen ? 'rotate-90' : ''}`} />
                </div>
              </button>
              <div className="mt-2"><Bar pct={p.pct} /></div>
              {isOpen && (
                <div className="mt-3 space-y-1">
                  <p className="text-xs text-slate-500">{tr('History', 'السجل')} · {tr('tap a day to change it', 'دوس على اليوم عشان تغيّره')}</p>
                  {[...days].reverse().map((day) => {
                    if (!scheduledOn(m, day)) return null;
                    const start = startedOn(m);
                    if (start && day < start) return null;
                    const st = doseStatus(m, day);
                    const rec = doseEntry(m, day);
                    const reason = rec?.reason ? tr(...(REASONS.find((r) => r[0] === rec.reason)?.slice(1) || ['', ''])) : '';
                    return (
                      <div key={day} className="flex items-center justify-between rounded-xl border border-slate-100 px-2 py-1.5">
                        <span className="text-sm text-slate-600">{day}</span>
                        <span className="flex items-center gap-1 text-xs font-semibold" style={{ color: COLOR[st] }}>
                          {st === 'taken' ? <Check className="w-3.5 h-3.5" /> : st === 'snoozed' ? <Clock className="w-3.5 h-3.5" /> : st === 'pending' ? null : <X className="w-3.5 h-3.5" />}
                          {tr(...LABEL[st])}{rec?.at ? ` ${rec.at}` : ''}{reason ? ` · ${reason}` : ''}
                        </span>
                        <span className="flex gap-1">
                          <button onClick={() => onLog(m, day, 'taken')} aria-label={tr('Taken', 'اتاخد')} className="rounded-full bg-teal-50 p-1.5 text-teal-700"><Check className="w-3.5 h-3.5" /></button>
                          <button onClick={() => onLog(m, day, 'skipped')} aria-label={tr('Skipped', 'مترفض')} className="rounded-full bg-amber-50 p-1.5 text-amber-700"><X className="w-3.5 h-3.5" /></button>
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
