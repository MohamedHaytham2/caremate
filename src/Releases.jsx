// إصدارات التطبيق: رقم الإصدار الحالي وقائمة بكل إصدار وتاريخه واللي اتضاف فيه
import { tr } from './i18n.js';
import React from 'react';
import { Tag, Check } from 'lucide-react';
import { Top } from './ui.jsx';

export const VERSION = '1.5';

export const RELEASES = [
  {
    v: '1.5',
    date: '2026-12-26',
    title: ['Versioning and What\'s new', 'الإصدارات وصفحة الجديد'],
    items: [
      ['The app now carries a version number, shown on the profile', 'التطبيق بقى ليه رقم إصدار، ظاهر في حسابي'],
      ['A What\'s new screen lists every release with its date and what it added', 'صفحة "الجديد" فيها كل إصدار بتاريخه واللي اتضاف فيه'],
    ],
  },
  {
    v: '1.4',
    date: '2026-12-26',
    title: ['Medication adherence', 'الالتزام بالأدوية'],
    items: [
      ['Taken, snoozed or skipped on every scheduled dose, with the real time it was taken', 'اتاخد / اتأجل / ماخدتهاش لكل جرعة، مع الوقت الحقيقي'],
      ['A reason is saved when a dose is skipped, and missed doses are recorded', 'سبب بيتحفظ لما الجرعة تتفوت، والجرعات الفايتة بتتسجل'],
      ['Weekly and monthly adherence percentage overall and for each medicine', 'نسبة الالتزام أسبوعي وشهري، للكل ولكل دوا'],
      ['Full history per medicine, and a warning when doses keep getting missed', 'سجل كامل لكل دوا، وتنبيه لما الجرعات تتفوت'],
    ],
  },
  {
    v: '1.3',
    date: '2026-12-26',
    title: ['Labs and imaging', 'التحاليل والأشعة'],
    items: [
      ['Lab results with the result, unit and the lab reference range', 'نتائج التحاليل بالقيمة والوحدة والمعدل المرجعي للمعمل'],
      ['Out-of-range values flagged, comparison with the previous result and a trend line', 'تمييز القيم خارج المعدل، ومقارنة بالنتيجة السابقة ورسم للتطور'],
      ['Photo or PDF of the result kept with it, and imaging reports stored', 'صورة أو PDF للنتيجة محفوظة معاها، وتقارير الأشعة'],
    ],
  },
  {
    v: '1.2',
    date: '2026-12-26',
    title: ['Health report with PDF', 'التقرير الصحي وPDF'],
    items: [
      ['One report from the whole record: history, medicines, vitals, symptoms, labs, appointments', 'تقرير واحد من كل السجل: التاريخ المرضي والأدوية والقياسات والأعراض والتحاليل والمواعيد'],
      ['Last 7 days, 30 days, 3 months or a custom period', 'آخر ٧ أيام أو ٣٠ يوم أو ٣ شهور أو فترة محددة'],
      ['Save as PDF to share with the doctor, and a preview of exactly what the PDF shows', 'حفظ PDF للمشاركة مع الدكتور، ومعاينة لشكل الـ PDF'],
    ],
  },
  {
    v: '1.1',
    date: '2026-12-26',
    title: ['Daily symptoms', 'الأعراض اليومية'],
    items: [
      ['Log a symptom with its severity from 0 to 10 and where it hurts on a body map', 'تسجيل العرض وشدته من ٠ لـ ١٠ ومكانه على رسم الجسم'],
      ['Start time, duration, notes, a photo and a voice note', 'وقت البداية والمدة والملاحظات وصورة وتسجيل صوتي'],
      ['A 14-day chart to see how symptoms change over time', 'رسم لآخر ١٤ يوم لمتابعة تغير الأعراض'],
    ],
  },
  {
    v: '1.0',
    date: '2026-12-26',
    title: ['Accounts', 'الحسابات'],
    items: [
      ['Real sign up and login with a hashed password and a 30-day session', 'تسجيل حساب ودخول حقيقي بكلمة سر مشفرة وجلسة ٣٠ يوم'],
      ['Records saved in the account, so they come back on any phone or browser', 'البيانات محفوظة في الحساب، فبترجع على أي موبايل أو متصفح'],
      ['Records already on a device are moved into the new account', 'بيانات الجهاز القديمة بتتنقل للحساب الجديد'],
    ],
  },
];

export default function Releases({ onBack }) {
  return (
    <div className="pb-10">
      <Top title="What's new" onBack={onBack} />
      <div className="px-5 space-y-3">
        <div className="rounded-2xl bg-gradient-to-br from-teal-600 to-blue-800 p-5 text-white shadow-sm">
          <p className="flex items-center gap-2 text-sm opacity-90"><Tag className="w-4 h-4" /> {tr('Current version', 'الإصدار الحالي')}</p>
          <p className="mt-1 text-3xl font-bold">{VERSION}</p>
          <p className="mt-1 text-xs opacity-90">{tr('CareMate grows in versions. Every release is listed below with its date and what it added.', 'CareMate بيكبر بإصدارات. كل إصدار متسجل تحت بتاريخه واللي اتضاف فيه.')}</p>
        </div>
        {RELEASES.map((r) => (
          <div key={r.v} className="rounded-2xl bg-white p-4 shadow-sm">
            <div className="flex items-center justify-between">
              <p className="font-semibold text-slate-800">{tr(...r.title)}</p>
              <span className="rounded-full bg-teal-50 px-2 py-0.5 text-xs font-bold text-teal-700">{r.v}</span>
            </div>
            <p className="text-xs text-slate-500">{r.date}</p>
            <ul className="mt-2 space-y-1">
              {r.items.map((it, i) => (
                <li key={i} className="flex gap-2 text-sm text-slate-700"><Check className="mt-0.5 w-3.5 h-3.5 shrink-0 text-teal-600" /> <span dir="auto">{tr(...it)}</span></li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
}
