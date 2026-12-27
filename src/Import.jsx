// استيراد قراءات من جهازك: ملف CSV أو JSON من ساعة أو تطبيق صحي، أو لزق البيانات.
// بنقرا الملف ونعرض اللي فيه قبل أي حفظ، ومفيش حاجة بتتحفظ غير لما تأكد.
import { tr, fmtDate, roundNum } from './i18n.js';
import React, { useMemo, useState } from 'react';
import { Upload, FileText, Check, AlertTriangle, Watch } from 'lucide-react';
import { TEAL, Top } from './ui.jsx';

const KINDS = [
  ['bp', 'Blood pressure', 'ضغط الدم'],
  ['sugar', 'Blood sugar', 'سكر الدم'],
  ['temp', 'Temperature', 'الحرارة'],
  ['pulse', 'Pulse', 'النبض'],
  ['oxygen', 'Oxygen', 'الأكسجين'],
  ['resp', 'Breathing rate', 'معدل التنفس'],
  ['weight', 'Weight', 'الوزن'],
  ['steps', 'Steps', 'الخطوات'],
];
const KIND_LABEL = Object.fromEntries(KINDS.map(([k, en, ar]) => [k, tr(en, ar)]));

// أسماء الأعمدة اللي بنعرفها، بالعربي والإنجليزي
const DATE_COLS = ['date', 'day', 'time', 'timestamp', 'datetime', 'start', 'التاريخ', 'اليوم', 'الوقت'];
const TYPE_COLS = ['type', 'metric', 'kind', 'measure', 'reading type', 'النوع', 'القياس'];
const VALUE_COLS = ['value', 'reading', 'result', 'amount', 'القيمة', 'القراءة'];
const SYSTOLIC = ['systolic', 'sys', 'sbp', 'الانقباضي'];
const DIASTOLIC = ['diastolic', 'dia', 'dbp', 'الانبساطي'];

const TYPE_MAP = {
  bp: 'bp', 'blood pressure': 'bp', pressure: 'bp', ضغط: 'bp', 'الضغط': 'bp', 'ضغط الدم': 'bp',
  sugar: 'sugar', glucose: 'sugar', 'blood sugar': 'sugar', 'blood glucose': 'sugar', سكر: 'sugar', 'السكر': 'sugar',
  temp: 'temp', temperature: 'temp', حرارة: 'temp', 'الحرارة': 'temp',
  pulse: 'pulse', hr: 'pulse', heart: 'pulse', 'heart rate': 'pulse', نبض: 'pulse', 'النبض': 'pulse',
  oxygen: 'oxygen', spo2: 'oxygen', o2: 'oxygen', أكسجين: 'oxygen', 'الأكسجين': 'oxygen',
  resp: 'resp', respiration: 'resp', 'breathing rate': 'resp', تنفس: 'resp',
  weight: 'weight', kg: 'weight', وزن: 'weight', 'الوزن': 'weight',
  steps: 'steps', step: 'steps', خطوات: 'steps', 'الخطوات': 'steps',
};

const ymd = (raw) => {
  const s = String(raw || '').trim();
  if (!s) return '';
  const iso = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (iso) return `${iso[1]}-${iso[2]}-${iso[3]}`;
  const dmy = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})/);
  if (dmy) return `${dmy[3]}-${String(dmy[2]).padStart(2, '0')}-${String(dmy[1]).padStart(2, '0')}`;
  const d = new Date(s);
  if (!Number.isNaN(d.getTime())) return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  return '';
};

const bpValue = (raw) => {
  const m = String(raw || '').match(/(\d{2,3})\s*[/-]\s*(\d{2,3})/);
  return m ? `${Number(m[1])}/${Number(m[2])}` : '';
};

const num = (v) => {
  const n = Number(String(v ?? '').replace(',', '.').replace(/[^\d.-]/g, ''));
  return Number.isFinite(n) ? n : null;
};

const findCol = (headers, names) => headers.findIndex((h) => names.includes(String(h).toLowerCase().trim()));

// بنفصل السطور بعمود أو فاصلة أو تاب، ونشوف لو فيه هيدر
function splitRows(text) {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (!lines.length) return [];
  const sep = lines[0].includes('\t') ? '\t' : lines[0].split(';').length > lines[0].split(',').length ? ';' : ',';
  return lines.map((l) => l.split(sep).map((c) => c.trim().replace(/^"|"$/g, '')));
}

export function parseImport(text) {
  const rows = splitRows(text || '');
  if (!rows.length) return { readings: [], skipped: 0, note: 'empty' };

  // JSON: مصفوفة فيها date و type و value
  if (rows.length === 1 && rows[0].join('').startsWith('[')) {
    try {
      const data = JSON.parse(text);
      const readings = [];
      for (const item of data) {
        const kind = TYPE_MAP[String(item.type || item.kind || '').toLowerCase().trim()];
        const date = ymd(item.date || item.day);
        const raw = String(item.value ?? item.v ?? '');
        const value = kind === 'bp' ? bpValue(raw) : num(raw);
        if (kind && date && value !== '' && value !== null) readings.push({ kind, date, value, raw: `${item.date} ${raw}` });
      }
      return { readings, skipped: data.length - readings.length, note: 'json' };
    } catch { return { readings: [], skipped: 0, note: 'bad_json' }; }
  }

  const header = rows[0].map((h) => String(h).toLowerCase().trim());
  const dateCol = findCol(header, DATE_COLS);
  const typeCol = findCol(header, TYPE_COLS);
  const valueCol = findCol(header, VALUE_COLS);
  const sysCol = findCol(header, SYSTOLIC);
  const diaCol = findCol(header, DIASTOLIC);
  const hasHeader = dateCol >= 0 || typeCol >= 0 || sysCol >= 0 || valueCol >= 0;
  const body = hasHeader ? rows.slice(1) : rows;
  const readings = [];
  let skipped = 0;

  for (const cells of body) {
    const get = (i) => (i >= 0 ? cells[i] : '');
    const date = ymd(get(dateCol >= 0 ? dateCol : 0));
    if (!date) { skipped += 1; continue; }

    // ضغط الدم ممكن يكون عمودين
    if (sysCol >= 0 && diaCol >= 0) {
      const sys = num(get(sysCol)), dia = num(get(diaCol));
      if (sys && dia) { readings.push({ kind: 'bp', date, value: `${sys}/${dia}`, raw: `${sys}/${dia}` }); continue; }
    }
    const kind = TYPE_MAP[String(get(typeCol)).toLowerCase().trim()] || (typeCol < 0 ? 'bp' : '');
    const rawValue = get(valueCol >= 0 ? valueCol : cells.length - 1);
    // الضغط لازم يكون انقباضي/انبساطي، مش رقم واحد
    if (kind === 'bp') {
      const bp = bpValue(rawValue);
      if (!bp) { skipped += 1; continue; }
      readings.push({ kind, date, value: bp, raw: rawValue });
      continue;
    }
    const value = num(rawValue);
    if (!kind || value === null) { skipped += 1; continue; }
    readings.push({ kind, date, value, raw: rawValue });
  }
  return { readings, skipped, note: hasHeader ? 'csv' : 'csv_no_header' };
}

export default function Import({ onImport, onBack, say }) {
  const [text, setText] = useState('');
  const [fileName, setFileName] = useState('');
  const [done, setDone] = useState(false);
  const parsed = useMemo(() => (text.trim() ? parseImport(text) : null), [text]);
  const grouped = useMemo(() => {
    const out = {};
    for (const r of parsed?.readings || []) { (out[r.kind] = out[r.kind] || []).push(r); }
    return out;
  }, [parsed]);

  const pick = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 4 * 1024 * 1024) return say(tr('The file is larger than 4 MB. Export a shorter period.', 'الملف أكبر من ٤ ميجا. صدّر فترة أقصر.'));
    try { setText(await file.text()); setFileName(file.name); setDone(false); }
    catch { say(tr('Could not read the file.', 'مقدرتش أقرا الملف.')); }
  };

  const save = () => {
    const n = onImport(grouped);
    setDone(true);
    say(tr(`${n} readings added`, `اتضاف ${n} قراءة`));
  };

  const total = parsed?.readings.length || 0;

  return (
    <div className="pb-10">
      <Top title="Import from your device" onBack={onBack} />
      <div className="space-y-3 px-5 md:mx-auto md:max-w-lg">
        <div className="rounded-2xl bg-white p-4 shadow-sm">
          <p className="flex items-center gap-2 font-semibold text-slate-800"><Watch className="w-4 h-4 text-teal-600" /> {tr('From a watch, a cuff or a health app', 'من ساعة أو جهاز ضغط أو تطبيق صحي')}</p>
          <p className="mt-1 text-sm text-slate-600" dir="auto">{tr('Export your readings from the device app as CSV (or JSON), then open the file here. Columns it understands: date, type, value - or date with systolic and diastolic. Nothing is saved until you check the list below.', 'صدّر قراءاتك من تطبيق الجهاز بصيغة CSV (أو JSON) وافتح الملف هنا. الأعمدة المفهومة: التاريخ والنوع والقيمة، أو التاريخ مع الانقباضي والانبساطي. مفيش حاجة بتتحفظ غير لما تراجع القائمة تحت.')}</p>
          <label className="mt-3 flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-teal-600 py-2.5 text-sm font-semibold text-teal-700">
            <Upload className="w-4 h-4" /> {fileName || tr('Choose the file', 'اختار الملف')}
            <input type="file" accept=".csv,.txt,.json,text/csv,application/json" onChange={pick} className="sr-only" />
          </label>
          <p className="mt-3 text-sm text-slate-600">{tr('Or paste the rows here', 'أو الزق السطور هنا')}</p>
          <textarea rows={5} value={text} onChange={(e) => { setText(e.target.value); setDone(false); }} dir="ltr" placeholder={'date,type,value\n2026-12-20,bp,120/80\n2026-12-21,sugar,110'} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 font-mono text-xs outline-none focus:border-teal-500" />
        </div>

        {parsed && (
          <div className="rounded-2xl bg-white p-4 shadow-sm">
            <p className="flex items-center gap-2 font-semibold text-slate-800"><FileText className="w-4 h-4 text-teal-600" /> {tr('What the file has', 'اللي في الملف')}</p>
            {total === 0 && <p className="mt-2 flex items-start gap-2 rounded-xl bg-amber-50 p-2 text-sm text-amber-800"><AlertTriangle className="mt-0.5 w-4 h-4 shrink-0" /> {tr('No readings I can read. Check the columns: date, type, value.', 'مفيش قراءات مفهومة. راجع الأعمدة: التاريخ والنوع والقيمة.')}</p>}
            {KINDS.filter(([k]) => grouped[k]?.length).map(([k]) => (
              <div key={k} className="mt-2 flex items-center justify-between border-b border-slate-100 pb-1 text-sm">
                <span className="text-slate-700">{KIND_LABEL[k]}</span>
                <span className="font-semibold text-slate-800">{grouped[k].length}</span>
              </div>
            ))}
            {total > 0 && (
              <>
                <div className="mt-2 max-h-40 overflow-auto rounded-xl bg-slate-50 p-2">
                  {parsed.readings.slice(0, 12).map((r, i) => (
                    <p key={i} className="text-xs text-slate-600" dir="ltr">{fmtDate(r.date)} · {KIND_LABEL[r.kind]} · {roundNum(r.value, 2)}</p>
                  ))}
                  {total > 12 && <p className="mt-1 text-xs text-slate-400">+{total - 12}</p>}
                </div>
                {parsed.skipped > 0 && <p className="mt-2 text-xs text-amber-700">{tr(`${parsed.skipped} rows skipped (no date or no value)`, `${parsed.skipped} سطر اتخطى (مفيش تاريخ أو قيمة)`)}</p>}
                <button onClick={save} disabled={done} className={`mt-3 flex w-full items-center justify-center gap-2 rounded-xl py-3 font-semibold disabled:opacity-60 ${TEAL}`}><Check className="w-5 h-5" /> {done ? tr('Imported', 'اتضاف') : tr(`Add ${total} readings to my record`, `ضيف ${total} قراءة لسجلي`)}</button>
              </>
            )}
          </div>
        )}

        <p className="rounded-2xl bg-white p-4 text-xs text-slate-500 shadow-sm">{tr('Bluetooth pairing with a specific device is not available on the web app; the export route works with any watch or cuff that can save a file.', 'الاتصال بالبلوتوث بجهاز معين مش متاح في نسخة الويب؛ الاستيراد بالملف بيشتغل مع أي ساعة أو جهاز ضغط بيحفظ ملف.')}</p>
      </div>
    </div>
  );
}
