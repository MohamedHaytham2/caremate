// خطة الرعاية الشخصية: مهام متابعة (قياس ضغط، قياس سكر، تحليل، دوا، زيارة، هدف صحي)
// لكل واحدة تاريخ استحقاق وتكرار، وتتعلّم "اتعملت" أو "فاضلة"، وبتظهر في نظرة اليوم.
import { tr, fmtDate } from './i18n.js';
import React, { useState } from 'react';
import { Plus, Check, Trash2, Activity, Droplet, FlaskConical, Pill, CalendarCheck, Target } from 'lucide-react';
import { TEAL, Field, Area, Top } from './ui.jsx';

const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const today = () => ymd(new Date());
const addDays = (d, n) => { const x = new Date(d + 'T00:00:00'); x.setDate(x.getDate() + n); return ymd(x); };

export const KINDS = [
  ['bp', 'Blood pressure', 'قياس الضغط', Activity, '#0d9488'],
  ['sugar', 'Blood sugar', 'قياس السكر', Droplet, '#0284c7'],
  ['lab', 'Lab test', 'تحليل', FlaskConical, '#7c3aed'],
  ['med', 'Medicine', 'دوا', Pill, '#db2777'],
  ['visit', 'Follow-up visit', 'زيارة متابعة', CalendarCheck, '#ea580c'],
  ['goal', 'Health goal', 'هدف صحي', Target, '#65a30d'],
];
const kindOf = (k) => KINDS.find((x) => x[0] === k) || KINDS[0];

export const REPEATS = [
  ['once', 'One time', 'مرة واحدة'],
  ['daily', 'Every day', 'كل يوم'],
  ['weekly', 'Every week', 'كل أسبوع'],
  ['monthly', 'Every month', 'كل شهر'],
];

// هل المهمة مستحقة في اليوم ده؟
export function dueOn(item, day) {
  if (!item?.due || day < item.due) return false;
  if (item.repeat === 'daily') return true;
  if (item.repeat === 'weekly') return new Date(day + 'T00:00:00').getDay() === new Date(item.due + 'T00:00:00').getDay();
  if (item.repeat === 'monthly') return new Date(day + 'T00:00:00').getDate() === new Date(item.due + 'T00:00:00').getDate();
  return day === item.due;
}

export const isDone = (item, day = today()) => !!item?.done?.[day];

// الملخص: مهام النهارده، الفايتة، اللي جاي، ونسبة آخر ٧ أيام
export function planSummary(items = [], day = today()) {
  const todayItems = items.filter((i) => dueOn(i, day));
  const overdue = items.filter((i) => i.repeat === 'once' && i.due < day && !isDone(i, i.due));
  const upcoming = items.filter((i) => i.repeat === 'once' && i.due > day);
  let expected = 0, doneCount = 0;
  for (let n = 6; n >= 0; n -= 1) {
    const d = addDays(day, -n);
    for (const i of items) {
      if (!dueOn(i, d)) continue;
      expected += 1;
      if (isDone(i, d)) doneCount += 1;
    }
  }
  return {
    todayItems,
    todayDone: todayItems.filter((i) => isDone(i, day)).length,
    overdue,
    upcoming: [...upcoming].sort((a, b) => a.due.localeCompare(b.due)),
    weekPct: expected ? Math.round((doneCount / expected) * 100) : null,
    weekDone: doneCount,
    weekExpected: expected,
  };
}

export default function CarePlan({ items = [], setItems, onBack, say }) {
  const [view, setView] = useState('list');
  const [form, setForm] = useState({ due: today(), repeat: 'once', kind: 'bp' });
  const day = today();
  const s = planSummary(items, day);

  const setDone = (item, d, value) => {
    setItems(items.map((x) => (x.id !== item.id ? x : { ...x, done: { ...(x.done || {}), [d]: value ? new Date().toISOString() : '' } })));
    say(value ? tr('Marked as done', 'اتعملت') : tr('Back to pending', 'رجعت فاضلة'));
  };

  const save = (e) => {
    e.preventDefault();
    if (!String(form.title || '').trim()) return say(tr('Write what the plan item is.', 'اكتب المهمة.'));
    if (!form.due) return say(tr('Choose a due date.', 'اختار تاريخ الاستحقاق.'));
    const item = {
      id: form.id || Date.now(),
      kind: form.kind || 'bp',
      title: String(form.title).trim(),
      notes: String(form.notes || '').trim(),
      due: form.due,
      repeat: form.repeat || 'once',
      done: form.done || {},
      createdAt: new Date().toISOString(),
    };
    setItems(form.id ? items.map((x) => (x.id === form.id ? { ...item, done: x.done || {} } : x)) : [...items, item]);
    setForm({ due: today(), repeat: 'once', kind: 'bp' });
    setView('list');
    say(tr('Plan item saved', 'اتحفظت في الخطة'));
  };

  if (view === 'add') {
    const k = kindOf(form.kind);
    return (
      <div className="pb-10">
        <Top title="Plan item" onBack={() => { setView('list'); setForm({ due: today(), repeat: 'once', kind: 'bp' }); }} />
        <form onSubmit={save} className="px-5 space-y-3 md:max-w-lg md:mx-auto">
          <div className="rounded-2xl bg-white p-4 shadow-sm">
            <p className="mb-2 text-sm text-slate-600">{tr('What is it?', 'المهمة إيه؟')}</p>
            <div className="flex flex-wrap gap-2">
              {KINDS.map(([key, en, ar, Icon]) => (
                <button type="button" key={key} onClick={() => setForm((f) => ({ ...f, kind: key }))} className={`flex items-center gap-1 rounded-full px-3 py-1.5 text-sm ${form.kind === key ? 'bg-teal-600 text-white' : 'bg-slate-100 text-slate-600'}`}>
                  <Icon className="w-3.5 h-3.5" /> {tr(en, ar)}
                </button>
              ))}
            </div>
          </div>
          <div className="rounded-2xl bg-white p-4 shadow-sm space-y-3">
            <Field label="Task" value={form.title || ''} onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))} placeholder={tr('Measure blood pressure in the morning', 'قياس الضغط الصبح')} />
            <div className="grid grid-cols-2 gap-3">
              <Field label="Due date" type="date" value={form.due} onChange={(e) => setForm((f) => ({ ...f, due: e.target.value }))} />
              <label className="block">
                <span className="text-sm text-slate-600">{tr('Repeat', 'التكرار')}</span>
                <select value={form.repeat} onChange={(e) => setForm((f) => ({ ...f, repeat: e.target.value }))} className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 outline-none focus:border-teal-500">
                  {REPEATS.map(([v, en, ar]) => <option key={v} value={v}>{tr(en, ar)}</option>)}
                </select>
              </label>
            </div>
            <Area label="Notes (optional)" value={form.notes || ''} onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))} />
            <p className="text-xs text-slate-500" style={{ color: k[4] }}>{tr('It shows on the daily view when it is due.', 'بتظهر في نظرة اليوم لما يحين ميعادها.')}</p>
          </div>
          <button className={`w-full rounded-xl py-3 font-semibold flex items-center justify-center gap-2 ${TEAL}`}><Plus className="w-5 h-5" /> {tr('Save', 'احفظ')}</button>
        </form>
      </div>
    );
  }

  const Row = ({ item, d }) => {
    const [key, , , Icon, color] = kindOf(item.kind);
    const done = isDone(item, d);
    return (
      <div className="flex items-start gap-3 rounded-xl bg-white p-3 shadow-sm">
        <button onClick={() => setDone(item, d, !done)} aria-label={done ? tr('Mark as not done', 'رجّعها فاضلة') : tr('Mark as done', 'علّم إنها اتعملت')} className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 ${done ? 'border-teal-600 bg-teal-600 text-white' : 'border-slate-300 text-transparent'}`}><Check className="w-4 h-4" /></button>
        <div className="min-w-0 flex-1">
          <p className={`font-medium ${done ? 'text-slate-400 line-through' : 'text-slate-800'}`} dir="auto">{item.title}</p>
          <p className="flex items-center gap-1 text-xs" style={{ color }}>
            <Icon className="w-3 h-3" /> {tr(...kindOf(item.kind).slice(1, 3))}
            {item.repeat !== 'once' && <span className="text-slate-500">· {tr(...(REPEATS.find((r) => r[0] === item.repeat)?.slice(1) || ['', '']))}</span>}
            {item.repeat === 'once' && <span className="text-slate-500">· {fmtDate(item.due)}</span>}
          </p>
          {item.notes && <p className="mt-0.5 text-xs text-slate-600" dir="auto">{item.notes}</p>}
        </div>
        <button onClick={() => { if (window.confirm(tr('Delete this plan item?', 'تمسح المهمة دي من الخطة؟'))) setItems(items.filter((x) => x.id !== item.id)); }} aria-label={tr('Delete', 'امسح')} className="text-slate-300 hover:text-red-500"><Trash2 className="w-4 h-4" /></button>
      </div>
    );
  };

  return (
    <div className="pb-10">
      <Top title="Care Plan" onBack={onBack} />
      <div className="px-5 space-y-3">
        <div className="rounded-2xl bg-gradient-to-br from-teal-600 to-blue-800 p-4 text-white shadow-sm">
          <p className="text-sm opacity-90">{tr("Today's plan", 'خطة النهارده')}</p>
          <p className="mt-1 text-3xl font-bold">{s.todayDone}/{s.todayItems.length}</p>
          <p className="mt-1 text-xs opacity-90">{tr('Done today', 'اتعمل النهارده')} · {tr('Last 7 days', 'آخر ٧ أيام')}: {s.weekPct === null ? '—' : `${s.weekPct}%`} ({s.weekDone}/{s.weekExpected})</p>
        </div>

        <button onClick={() => { setForm({ due: today(), repeat: 'once', kind: 'bp' }); setView('add'); }} className={`w-full rounded-xl py-3 font-semibold flex items-center justify-center gap-2 ${TEAL}`}><Plus className="w-5 h-5" /> {tr('Add to the plan', 'ضيف للخطة')}</button>

        {items.length === 0 && (
          <p className="rounded-2xl bg-white p-6 text-center text-sm text-slate-500 shadow-sm">{tr('No plan yet. Add what you need to do: measure your pressure, do a lab test, a follow-up visit, or a goal like walking 30 minutes.', 'مفيش خطة لسه. ضيف اللي محتاج تعمله: قياس الضغط، تحليل، زيارة متابعة، أو هدف زي المشي ٣٠ دقيقة.')}</p>
        )}

        {s.todayItems.length > 0 && (
          <section>
            <h2 className="mb-2 px-1 text-sm font-semibold text-slate-500">{tr('Due today', 'مستحق النهارده')}</h2>
            <div className="space-y-2">{s.todayItems.map((i) => <Row key={i.id} item={i} d={day} />)}</div>
          </section>
        )}

        {s.overdue.length > 0 && (
          <section>
            <h2 className="mb-2 px-1 text-sm font-semibold text-red-600">{tr('Overdue', 'فات ميعادها')}</h2>
            <div className="space-y-2">{s.overdue.map((i) => <Row key={i.id} item={i} d={i.due} />)}</div>
          </section>
        )}

        {s.upcoming.length > 0 && (
          <section>
            <h2 className="mb-2 px-1 text-sm font-semibold text-slate-500">{tr('Coming up', 'جاي')}</h2>
            <div className="space-y-2">{s.upcoming.slice(0, 10).map((i) => <Row key={i.id} item={i} d={i.due} />)}</div>
          </section>
        )}

        <p className="text-center text-[11px] text-slate-400">{tr('Your plan is yours. Your doctor can add to it later from their side.', 'الخطة بتاعتك. والدكتور يقدر يضيف عليها بعدين من ناحيته.')}</p>
      </div>
    </div>
  );
}
