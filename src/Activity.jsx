// سجل التغييرات: كل حاجة مهمة حصلت في الحساب، بوقتها. بيتكتب على السيرفر ومابيتشالش بمسح بيانات المتصفح.
import { tr, LANG } from './i18n.js';
import React, { useEffect, useState } from 'react';
import { ShieldCheck, LogIn, UserPlus, Save, Share2, Stethoscope, Ban, Eye, MessageSquare, KeyRound } from 'lucide-react';
import { Top } from './ui.jsx';
import { activityLog, portalError } from './portal.js';

const LABELS = {
  'auth.signup': [UserPlus, 'Account created', 'اتعمل الحساب'],
  'auth.login': [LogIn, 'Signed in', 'تسجيل دخول'],
  'data.save': [Save, 'Record saved', 'حفظ في السجل'],
  'auth.password': [KeyRound, 'Password changed, other devices signed out', 'الباسورد اتغير، والأجهزة التانية اتسجل خروجها'],
  'auth.recovery-new': [KeyRound, 'New recovery codes made', 'اتعملت كودات استرجاع جديدة'],
  'auth.reset': [KeyRound, 'Password reset with a recovery code', 'الباسورد اتعمله جديد بكود استرجاع'],
  'share.created': [Share2, 'Report link created for a doctor', 'اتعمل رابط تقرير لدكتور'],
  'share.revoked': [Ban, 'Report link stopped', 'اتوقف رابط تقرير'],
  'doctor.invited': [Stethoscope, 'Doctor invited', 'اتعملت دعوة لدكتور'],
  'doctor.accepted': [Stethoscope, 'The doctor created the account and can now see what you allowed', 'الدكتور عمل حسابه وبقى يشوف اللي وافقت عليه'],
  'doctor.revoked': [Ban, 'Doctor access stopped', 'اتوقف وصول الدكتور'],
  'doctor.updated': [ShieldCheck, 'What the doctor can see was changed', 'اتغير اللي الدكتور بيشوفه'],
  'doctor.view': [Eye, 'The doctor opened your record', 'الدكتور فتح سجلك'],
  'doctor.note': [MessageSquare, 'The doctor wrote a note', 'الدكتور كتب ملاحظة'],
  'doctor.account': [UserPlus, 'Doctor account opened from a patient invitation', 'اتفتح حساب دكتور من دعوة مريض'],
  'doctor.revoked_by_patient': [Ban, 'A patient stopped your access', 'مريض وقّف وصولك'],
  'admin.activated': [KeyRound, 'Admin access activated on this account', 'اتفعّل دخول المسؤول على الحساب ده'],
  'admin.stepdown': [Ban, 'Admin access removed from this account', 'اتشال دخول المسؤول من الحساب ده'],
};

const when = (iso) => new Date(iso).toLocaleString(LANG === 'ar' ? 'ar-EG' : 'en-GB', { dateStyle: 'medium', timeStyle: 'short' });

export default function Activity({ onBack }) {
  const [events, setEvents] = useState(null);
  const [err, setErr] = useState('');

  useEffect(() => {
    activityLog().then((d) => setEvents(d.events || [])).catch((e) => { setErr(portalError(e.code)); setEvents([]); });
  }, []);

  return (
    <div className="pb-10">
      <Top title="Activity log" onBack={onBack} />
      <div className="px-5 space-y-3">
        <p className="rounded-2xl bg-white p-4 text-sm text-slate-600 shadow-sm">
          {tr('Every change on your account is recorded here: sign-ins, saves, doctor invitations and every time a doctor opens your record. The log is kept on the server, not on this device.', 'كل تغيير في حسابك متسجل هنا: الدخول، والحفظ، ودعوات الدكاترة، وكل مرة دكتور يفتح سجلك. السجل محفوظ على السيرفر مش على الجهاز ده.')}
        </p>
        {err && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{err}</p>}
        {events === null && <p className="p-4 text-sm text-slate-500">{tr('Loading…', 'بيحمّل…')}</p>}
        {events && events.length === 0 && <p className="rounded-2xl bg-white p-4 text-sm text-slate-500 shadow-sm">{tr('Nothing recorded yet.', 'مفيش حاجة متسجلة لسه.')}</p>}
        <div className="rounded-2xl bg-white shadow-sm divide-y divide-slate-100">
          {(events || []).map((e, i) => {
            const [Icon, en, ar] = LABELS[e.event] || [ShieldCheck, e.event, e.event];
            const extra = e.event === 'data.save' && e.changed?.length ? ` — ${e.changed.join(', ')}` : '';
            return (
              <div key={i} className="flex items-start gap-3 px-4 py-3">
                <Icon className="mt-0.5 w-4 h-4 shrink-0 text-teal-600" aria-hidden />
                <div className="min-w-0 flex-1">
                  <p className="text-sm text-slate-800" dir="auto">{tr(en, ar)}{extra}</p>
                  <p className="text-xs text-slate-500">{when(e.at)}{e.who ? ` · ${e.who}` : ''}</p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
