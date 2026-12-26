// الباسورد: تغييره من جوه الحساب، وكودات الاسترجاع اللي بيعمل بيها باسورد جديد لو نسيه،
// ومن غير إيميل ولا خدمة إرسال. الكودات بتتعرض مرة واحدة وبيتخزن هاشها بس.
import { tr, LANG } from './i18n.js';
import React, { useEffect, useState } from 'react';
import { KeyRound, ShieldCheck, Copy, Check, RefreshCw, LogIn } from 'lucide-react';
import { TEAL, Top, Field } from './ui.jsx';
import { changePassword, newRecoveryCodes, recoveryStatus, resetPassword, forgotPassword, resetByEmail, mailStatus, sendVerifyCode, confirmVerifyCode } from './auth.js';

export function CodeList({ codes }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try { await navigator.clipboard.writeText(codes.join('\n')); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch {}
  };
  return (
    <div className="rounded-2xl bg-white p-4 shadow-sm">
      <div className="grid grid-cols-2 gap-2">
        {codes.map((c) => <p key={c} dir="ltr" className="rounded-xl bg-slate-50 px-2 py-1.5 text-center font-mono text-sm text-slate-800">{c}</p>)}
      </div>
      <button onClick={copy} className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl border border-teal-600 py-2 text-sm font-semibold text-teal-700">{copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />} {copied ? tr('Copied', 'اتنسخ') : tr('Copy all', 'انسخ الكل')}</button>
    </div>
  );
}

// بتظهر مرة واحدة بعد إنشاء الحساب أو بعد تجديد الكودات
export function NewCodes({ codes, onDone }) {
  return (
    <div className="min-h-screen bg-slate-100">
      <div className="mx-auto min-h-screen max-w-md bg-slate-50 px-5 py-8 text-slate-800 shadow-xl">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-teal-600 text-white"><KeyRound className="h-6 w-6" /></div>
          <h1 className="text-lg font-semibold">{tr('Save your recovery codes', 'احفظ كودات الاسترجاع')}</h1>
        </div>
        <p className="mt-3 rounded-2xl bg-white p-4 text-sm text-slate-600 shadow-sm">{tr('These 8 codes are the only way to set a new password if you forget yours. Each one works once. Save them somewhere safe, or copy them now: they will not be shown again.', 'الـ ٨ كودات دول هما الطريقة الوحيدة تعمل باسورد جديد لو نسيت باسوردك. كل كود بيشتغل مرة واحدة. احفظهم في مكان آمن أو انسخهم دلوقتي: مش هيظهروا تاني.')}</p>
        <div className="mt-3"><CodeList codes={codes} /></div>
        <button onClick={onDone} className={`mt-4 w-full rounded-xl py-3 font-semibold ${TEAL}`}>{tr('I saved them', 'حفظتهم')}</button>
      </div>
    </div>
  );
}

export default function Security({ onBack, say }) {
  const [password, setPassword] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [remaining, setRemaining] = useState(null);
  const [codes, setCodes] = useState(null);

  const load = () => recoveryStatus().then((d) => setRemaining(d.remaining)).catch(() => setRemaining(null));
  useEffect(() => { load(); }, []);
  const [mail, setMail] = useState(null);
  const [vcode, setVcode] = useState('');
  const [vsent, setVsent] = useState(false);
  useEffect(() => { mailStatus().then(setMail).catch(() => setMail(null)); }, []);

  const change = async (e) => {
    e.preventDefault();
    if (next !== confirm) return setErr(tr('The two new passwords are not the same.', 'الباسوردين الجدد مش زي بعض.'));
    setBusy(true); setErr('');
    try {
      await changePassword(password, next);
      setPassword(''); setNext(''); setConfirm('');
      say(tr('Password changed. Other devices are signed out.', 'الباسورد اتغير. الأجهزة التانية اتسجل خروجها.'));
    } catch (e2) { setErr(e2.message); }
    setBusy(false);
  };

  const regenerate = async () => {
    if (!password) return setErr(tr('Type your current password first.', 'اكتب باسوردك الحالي الأول.'));
    setBusy(true); setErr('');
    try { const d = await newRecoveryCodes(password); setCodes(d.codes); await load(); setPassword(''); }
    catch (e2) { setErr(e2.message); }
    setBusy(false);
  };

  if (codes) return <NewCodes codes={codes} onDone={() => { setCodes(null); onBack(); }} />;

  return (
    <div className="pb-10">
      <Top title="Password & recovery" onBack={onBack} />
      <div className="space-y-3 px-5 md:mx-auto md:max-w-lg">
        {err && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{err}</p>}

        {mail && mail.configured && (
        <div className="mt-3 rounded-2xl bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-sm font-semibold">{tr('Email confirmation', 'تأكيد الإيميل')}</p>
            <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${mail.verified ? 'bg-teal-50 text-teal-700' : 'bg-amber-50 text-amber-700'}`}>{mail.verified ? tr('Confirmed', 'متأكد') : tr('Not confirmed', 'مش متأكد')}</span>
          </div>
          <p className="mt-1 text-xs text-slate-500">{mail.email}</p>
          {!mail.verified && (
            <div className="mt-2 space-y-2">
              <button type="button" onClick={async () => { try { await sendVerifyCode(); setVsent(true); say(tr('A code is on its way to your email.', 'الكود في السكة على إيميلك.')); } catch (e2) { say(e2.message); } }} className="w-full rounded-xl border border-teal-600 py-2 text-sm font-semibold text-teal-700">{vsent ? tr('Send the code again', 'ابعت الكود تاني') : tr('Send me a code', 'ابعتلي كود')}</button>
              <div className="flex gap-2">
                <input value={vcode} onChange={(e) => setVcode(e.target.value)} placeholder="123456" dir="ltr" inputMode="numeric" className="w-28 rounded-xl border border-slate-200 px-3 py-2 text-center font-mono tracking-widest" />
                <button type="button" onClick={async () => { try { await confirmVerifyCode(vcode); setMail({ ...mail, verified: true }); setVcode(''); say(tr('Email confirmed.', 'الإيميل اتأكد.')); } catch (e2) { say(tr('The code is wrong or expired.', 'الكود غلط أو خلص وقته.')); } }} className={`flex-1 rounded-xl py-2 text-sm font-semibold ${TEAL}`}>{tr('Confirm', 'تأكيد')}</button>
              </div>
            </div>
          )}
        </div>
      )}
      <form onSubmit={change} className="space-y-3 rounded-2xl bg-white p-4 shadow-sm">
          <p className="flex items-center gap-2 font-semibold text-slate-800"><ShieldCheck className="h-4 w-4 text-teal-600" /> {tr('Change your password', 'غيّر باسوردك')}</p>
          <Field label="Current password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
          <Field label="New password (8 characters or more)" type="password" autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} />
          <Field label="Repeat the new password" type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
          <button disabled={busy} className={`w-full rounded-xl py-3 font-semibold disabled:opacity-60 ${TEAL}`}>{busy ? tr('Saving…', 'بيحفظ…') : tr('Change the password', 'غيّر الباسورد')}</button>
          <p className="text-xs text-slate-500">{tr('Any other device signed in to this account will be signed out.', 'أي جهاز تاني داخل على الحساب ده هيتسجل خروجه.')}</p>
        </form>

        <div className="space-y-2 rounded-2xl bg-white p-4 shadow-sm">
          <p className="flex items-center gap-2 font-semibold text-slate-800"><KeyRound className="h-4 w-4 text-teal-600" /> {tr('Recovery codes', 'كودات الاسترجاع')}</p>
          <p className="text-sm text-slate-600">{tr('If you forget your password, one of these codes lets you set a new one without waiting for anyone. They are shown once when they are made.', 'لو نسيت الباسورد، واحد من الكودات دي بيخليك تعمل باسورد جديد من غير ما تستنى حد. بيظهروا مرة واحدة وقت ما بيتعملوا.')}</p>
          {remaining !== null && <p className="text-sm font-semibold text-slate-800">{tr('Left', 'الفاضل')}: {remaining}</p>}
          <button onClick={regenerate} disabled={busy} className="flex w-full items-center justify-center gap-2 rounded-xl border border-teal-600 py-2.5 text-sm font-semibold text-teal-700 disabled:opacity-60"><RefreshCw className="h-4 w-4" /> {tr('Make a new set (needs your current password)', 'اعمل مجموعة جديدة (محتاج باسوردك الحالي)')}</button>
          <p className="text-xs text-slate-500">{tr('A new set replaces the old one: any code you saved before stops working.', 'المجموعة الجديدة بتلغي القديمة: أي كود حفظته قبل كده بيقف.')}</p>
        </div>
      </div>
    </div>
  );
}

// شاشة "نسيت الباسورد" من شاشة الدخول
export function ResetPassword({ onBack, onDone }) {
  const [mode, setMode] = useState('email'); // email = كود على الإيميل، code = كود استرجاع
  const [form, setForm] = useState({ email: '', code: '', password: '', confirm: '' });
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [err, setErr] = useState('');
  const [note, setNote] = useState('');

  const sendCode = async () => {
    setBusy(true); setErr(''); setNote('');
    try {
      const r = await forgotPassword(form.email.trim());
      setSent(true);
      setNote(r.configured ? tr('A code is on its way to your email. It works for 15 minutes.', 'الكود في السكة على إيميلك، وصالح ١٥ دقيقة.') : tr('Email sending is not set up yet. Use a recovery code instead.', 'إرسال الإيميل لسه مش متظبط. استخدم كود استرجاع بداله.'));
    } catch (e2) { setErr(e2.message); } finally { setBusy(false); }
  };

  const submit = async (e) => {
    e.preventDefault();
    if (form.password !== form.confirm) return setErr(tr('The two passwords are not the same.', 'الباسوردين مش زي بعض.'));
    setBusy(true); setErr('');
    try {
      if (mode === 'email') await resetByEmail(form.email.trim(), form.code.trim(), form.password);
      else await resetPassword(form.email, form.code, form.password);
      onDone();
    } catch (e2) { setErr(e2.message); setBusy(false); }
  };

  return (
    <div className="min-h-screen bg-slate-100">
      <div className="mx-auto min-h-screen max-w-md bg-slate-50 px-5 py-8 text-slate-800 shadow-xl">
        <button onClick={onBack} className="mb-4 rounded-full bg-white px-3 py-1.5 text-sm font-semibold text-teal-700 shadow-sm ring-1 ring-slate-200">{tr('Back', 'رجوع')}</button>
        <h1 className="text-lg font-semibold">{tr('Forgot your password?', 'نسيت الباسورد؟')}</h1>
        <div className="mt-3 grid grid-cols-2 gap-2 rounded-xl bg-slate-100 p-1">
          <button onClick={() => { setMode('email'); setErr(''); }} className={`rounded-lg py-2 text-sm font-semibold ${mode === 'email' ? 'bg-white text-teal-700 shadow-sm' : 'text-slate-500'}`}>{tr('Code to my email', 'كود على إيميلي')}</button>
          <button onClick={() => { setMode('code'); setErr(''); }} className={`rounded-lg py-2 text-sm font-semibold ${mode === 'code' ? 'bg-white text-teal-700 shadow-sm' : 'text-slate-500'}`}>{tr('Recovery code', 'كود استرجاع')}</button>
        </div>
        <p className="mt-2 text-sm text-slate-600">{mode === 'email'
          ? tr('Write your email, we send a 6-digit code, then you choose a new password.', 'اكتب إيميلك، بنبعتلك كود ٦ أرقام، وبعدها تختار باسورد جديد.')
          : tr('Use one of the recovery codes you saved when you created the account.', 'استخدم واحد من كودات الاسترجاع اللي حفظتها وقت ما عملت الحساب.')}</p>
        {err && <p role="alert" className="mt-3 rounded-xl bg-red-50 p-3 text-sm text-red-700">{err}</p>}
        {note && <p className="mt-3 rounded-xl bg-teal-50 p-3 text-sm text-teal-800">{note}</p>}
        <form onSubmit={submit} className="mt-3 space-y-3 rounded-2xl bg-white p-4 shadow-sm">
          <Field label="Email" type="email" autoComplete="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} dir="ltr" />
          {mode === 'email' && (
            <button type="button" onClick={sendCode} disabled={busy || !form.email.trim()} className="w-full rounded-xl border border-teal-600 py-2.5 text-sm font-semibold text-teal-700 disabled:opacity-50">
              {sent ? tr('Send the code again', 'ابعت الكود تاني') : tr('Send the code to my email', 'ابعت الكود على إيميلي')}
            </button>
          )}
          <Field label={mode === 'email' ? tr('The 6-digit code', 'الكود (٦ أرقام)') : 'Recovery code'} value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} placeholder={mode === 'email' ? '123456' : 'XXXX-XXXX'} dir="ltr" />
          <Field label="New password (8 characters or more)" type="password" autoComplete="new-password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
          <Field label="Repeat the new password" type="password" autoComplete="new-password" value={form.confirm} onChange={(e) => setForm({ ...form, confirm: e.target.value })} />
          <button disabled={busy} className={`flex w-full items-center justify-center gap-2 rounded-xl py-3 font-semibold disabled:opacity-60 ${TEAL}`}><LogIn className="h-4 w-4" /> {busy ? tr('Checking…', 'بيتحقق…') : tr('Set the new password and log in', 'اعمل الباسورد الجديد وادخل')}</button>
        </form>
        <p className="mt-3 text-xs text-slate-500">{tr('No email and no recovery codes? Someone who is already signed in to the account can make a new set from Settings.', 'مفيش إيميل ولا كودات؟ أي حد داخل على الحساب يقدر يعمل مجموعة جديدة من الإعدادات.')}</p>
      </div>
    </div>
  );
}
