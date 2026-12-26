// حساب الالتزام بالأدوية: بيقرا السجل الجديد (log) ولسه بيفهم البيانات القديمة (done)
const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const todayStr = () => ymd(new Date());
export const daysBack = (n) => ymd(new Date(Date.now() - n * 86400000));

export const REASONS = [
  ['forgot', 'I forgot', 'نسيت'],
  ['side_effects', 'Side effects', 'أعراض جانبية'],
  ['felt_better', 'I felt better', 'حسّيت إني أحسن'],
  ['out_of_stock', 'Out of stock', 'خلص من الصيدلية'],
  ['other', 'Other reason', 'سبب تاني'],
];

export function doseEntry(m, day) {
  const rec = m?.log?.[day];
  if (rec?.status) return rec;
  if (m?.done?.[day]) return { status: 'taken' };
  return null;
}

// taken / snoozed / skipped / missed / pending
export function doseStatus(m, day, today = todayStr()) {
  const rec = doseEntry(m, day);
  if (rec) return rec.status;
  return day < today ? 'missed' : 'pending';
}

export function daysBetween(from, to) {
  const out = [];
  for (let d = new Date(from + 'T00:00:00'); ymd(d) <= to; d.setDate(d.getDate() + 1)) out.push(ymd(d));
  return out;
}

export const scheduledOn = (m, day) => {
  if (m.freq === 'As needed') return false;
  if (m.freq === 'Weekly') return new Date(Number(m.id)).getDay() === new Date(day + 'T00:00:00').getDay();
  return true;
};

// الدوا بيبدأ يتحسب من يوم ما اتضاف، مش من قبله
export const startedOn = (m) => {
  const n = Number(m.id);
  return Number.isFinite(n) && n > 1e12 ? ymd(new Date(n)) : null;
};

export function adherenceFor(meds, from, to) {
  const days = daysBetween(from, to);
  const per = [];
  let due = 0, taken = 0, skipped = 0, missed = 0;
  for (const m of meds) {
    let md = 0, mt = 0, ms = 0, mm = 0;
    const start = startedOn(m);
    for (const day of days) {
      if (!scheduledOn(m, day)) continue;
      if (start && day < start) continue;
      const s = doseStatus(m, day);
      if (s === 'pending' || s === 'snoozed') continue;
      md += 1;
      if (s === 'taken') mt += 1;
      else if (s === 'skipped') ms += 1;
      else if (s === 'missed') mm += 1;
    }
    per.push({ id: m.id, name: m.name, due: md, taken: mt, skipped: ms, missed: mm, pct: md ? Math.round((mt / md) * 100) : null });
    due += md; taken += mt; skipped += ms; missed += mm;
  }
  return { days: days.length, due, taken, skipped, missed, pct: due ? Math.round((taken / due) * 100) : null, per };
}

// الأدوية اللي فاتت جرعاتها كتير في آخر أسبوع
export function missedRecently(meds, days = 7) {
  return adherenceFor(meds, daysBack(days - 1), todayStr()).per.filter((p) => p.missed + p.skipped >= 2);
}
