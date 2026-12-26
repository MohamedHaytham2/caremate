// وصول الدكتور: المريض بيعمل دعوة لدكتور بإيميله، بيختار بالظبط اللي يتشارك ولمدة قد إيه،
// ويقدر يغيّرها أو يوقفها في أي لحظة. الدكتور مابيشوفش حاجة برّه اللي متعَلّم عليه هنا.
import { tr, LANG } from './i18n.js';
import React, { useEffect, useState } from 'react';
import { Stethoscope, Copy, Check, Ban, Clock, Eye, MessageSquare, ShieldCheck, Link2, Pencil, X } from 'lucide-react';
import { TEAL, Top, Field } from './ui.jsx';
import { myConsents, createConsent, revokeConsent, updateConsent, consentLink, portalError, SHARE_SCOPES } from './portal.js';

const when = (ts) => (ts ? new Date(ts).toLocaleString(LANG === 'ar' ? 'ar-EG' : 'en-GB', { dateStyle: 'medium', timeStyle: 'short' }) : '');
const STATUS = {
  pending: ['Waiting for the doctor to open the link', 'مستني الدكتور يفتح الرابط', 'bg-amber-50 text-amber-700'],
  accepted: ['Active', 'شغال', 'bg-teal-50 text-teal-700'],
  revoked: ['Stopped', 'متوقف', 'bg-slate-100 text-slate-500'],
};
const DAYS = [[7, '7 days', '٧ أيام'], [30, '30 days', '٣٠ يوم'], [90, '90 days', '٩٠ يوم'], [365, 'A year', 'سنة']];

function ScopePicker({ value, onChange }) {
  return (
    <div className="space-y-1.5">
      {SHARE_SCOPES.map(([key, en, ar]) => (
        <label key={key} className="flex items-start gap-2 rounded-xl border border-slate-200 p-2.5 text-sm">
          <input type="checkbox" checked={value.includes(key)} onChange={(e) => onChange(e.target.checked ? [...value, key] : value.filter((k) => k !== key))} className="mt-0.5 h-4 w-4 accent-teal-600" />
          <span className="text-slate-700" dir="auto">{tr(en, ar)}</span>
        </label>
      ))}
    </div>
  );
}

export default function DoctorAccess({ onBack, say }) {
  const [invites, setInvites] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [form, setForm] = useState({ doctorName: '', doctorEmail: '', scope: ['profile', 'vitals', 'meds'], days: 30 });
  const [made, setMade] = useState(null);
  const [copied, setCopied] = useState('');
  const [editing, setEditing] = useState(null);
  const [draft, setDraft] = useState({ scope: [], days: 30 });
  const [confirmStop, setConfirmStop] = useState('');

  const load = async () => {
    try { const d = await myConsents(); setInvites(d.invites || []); }
    catch (e) { setErr(portalError(e.code)); setInvites([]); }
  };
  useEffect(() => { load(); }, []);

  const create = async (e) => {
    e.preventDefault();
    setBusy(true); setErr(''); setMade(null);
    try {
      const d = await createConsent(form);
      setMade(d.invite);
      setForm({ doctorName: '', doctorEmail: '', scope: ['profile', 'vitals', 'meds'], days: 30 });
      await load();
    } catch (e2) { setErr(portalError(e2.code)); }
    setBusy(false);
  };

  const stop = async (inv) => {
    if (confirmStop !== inv.id) { setConfirmStop(inv.id); return; }
    setConfirmStop('');
    try { await revokeConsent(inv.id); await load(); say(tr('Access stopped.', 'الوصول اتوقف.')); }
    catch (e) { setErr(portalError(e.code)); }
  };

  const saveEdit = async (inv) => {
    setBusy(true); setErr('');
    try { await updateConsent(inv.id, draft); setEditing(null); await load(); say(tr('Updated.', 'اتحدّث.')); }
    catch (e) { setErr(portalError(e.code)); }
    setBusy(false);
  };

  const copy = async (inv) => {
    try { await navigator.clipboard.writeText(consentLink(inv.id)); setCopied(inv.id); setTimeout(() => setCopied(''), 2000); }
    catch { setErr(tr('Could not copy. Select the link and copy it.', 'مقدرتش أنسخ. حدد الرابط وانسخه.')); }
  };

  return (
    <div className="pb-28">
      <Top title="Doctor access" onBack={onBack} />
      <div className="px-5 space-y-3">
        <div className="rounded-2xl bg-gradient-to-br from-teal-600 to-blue-800 p-4 text-white shadow-sm">
          <p className="flex items-center gap-2 font-semibold"><ShieldCheck className="w-4 h-4" /> {tr('You decide what the doctor sees', 'إنت اللي بتحدد الدكتور يشوف إيه')}</p>
          <p className="mt-1 text-xs opacity-90" dir="auto">{tr('A doctor account is created only from your own invitation. They see only the parts you tick, for the period you choose, and every time they open your record it shows in your activity log. You can stop it at any moment.', 'حساب الدكتور بيتعمل من دعوتك إنت بس. بيشوف الأجزاء اللي بتعلّم عليها، للمدة اللي تختارها، وكل مرة يفتح سجلك بتتسجل في سجل التغييرات. وتقدر توقفه في أي لحظة.')}</p>
        </div>

        {err && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{err}</p>}

        {made && (
          <div className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-teal-200">
            <p className="text-sm font-semibold text-slate-800">{tr('Send this link to the doctor', 'ابعت الرابط ده للدكتور')}</p>
            <p dir="ltr" className="mt-1 break-all rounded-xl bg-slate-50 p-2 text-xs text-teal-700">{consentLink(made.id)}</p>
            <p className="mt-1 text-xs text-slate-500">{tr('The link works once, for 7 days. The doctor sets a password and gets their own account.', 'الرابط بيشتغل مرة واحدة، ولمدة ٧ أيام. الدكتور بيحط باسورد ويعمل حسابه.')}</p>
            <button onClick={() => copy(made)} className={`mt-2 flex w-full items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-semibold ${TEAL}`}>{copied === made.id ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />} {copied === made.id ? tr('Copied', 'اتنسخ') : tr('Copy the link', 'انسخ الرابط')}</button>
          </div>
        )}

        <form onSubmit={create} className="space-y-3 rounded-2xl bg-white p-4 shadow-sm">
          <p className="font-semibold text-slate-800">{tr('Invite a doctor', 'اعمل دعوة لدكتور')}</p>
          <Field label="Doctor name" value={form.doctorName} onChange={(e) => setForm({ ...form, doctorName: e.target.value })} placeholder={tr('Dr. Ahmed', 'د. أحمد')} />
          <Field label="Doctor email" type="email" value={form.doctorEmail} onChange={(e) => setForm({ ...form, doctorEmail: e.target.value })} placeholder="doctor@example.com" dir="ltr" />
          <div>
            <p className="mb-1 text-sm text-slate-600">{tr('What can they see?', 'هو هيشوف إيه؟')}</p>
            <ScopePicker value={form.scope} onChange={(scope) => setForm({ ...form, scope })} />
          </div>
          <label className="block">
            <span className="text-sm text-slate-600">{tr('For how long?', 'لمدة قد إيه؟')}</span>
            <select value={form.days} onChange={(e) => setForm({ ...form, days: Number(e.target.value) })} className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-4 py-3">
              {DAYS.map(([d, en, ar]) => <option key={d} value={d}>{tr(en, ar)}</option>)}
            </select>
          </label>
          <button disabled={busy} className={`w-full rounded-xl py-3 font-semibold disabled:opacity-60 ${TEAL}`}>{busy ? tr('Working…', 'بيشتغل…') : tr('Create the invitation', 'اعمل الدعوة')}</button>
        </form>

        <div className="space-y-2">
          <p className="px-1 text-sm font-semibold text-slate-500">{tr('Doctors with access', 'الدكاترة اللي عندهم وصول')}</p>
          {invites === null && <p className="rounded-2xl bg-white p-4 text-sm text-slate-500 shadow-sm">{tr('Loading…', 'بيحمّل…')}</p>}
          {invites && invites.length === 0 && <p className="rounded-2xl bg-white p-4 text-sm text-slate-500 shadow-sm">{tr('No doctor invitations yet.', 'مفيش دعوات لدكاترة لسه.')}</p>}
          {(invites || []).map((inv) => {
            const status = inv.status === 'accepted' && inv.expired ? 'revoked' : inv.status;
            const [label, labelAr, chip] = STATUS[status] || STATUS.revoked;
            return (
              <div key={inv.id} className="rounded-2xl bg-white p-4 shadow-sm">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="flex items-center gap-2 font-semibold text-slate-800"><Stethoscope className="w-4 h-4 text-teal-600" /> {inv.doctorName}</p>
                    <p dir="ltr" className="truncate text-xs text-slate-500">{inv.doctorEmail}</p>
                  </div>
                  <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-bold ${chip}`}>{tr(label, labelAr)}</span>
                </div>
                <div className="mt-2 flex flex-wrap gap-1">
                  {inv.scope.map((s) => {
                    const row = SHARE_SCOPES.find((x) => x[0] === s);
                    return <span key={s} className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] text-slate-600">{row ? tr(row[1], row[2]) : s}</span>;
                  })}
                </div>
                <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                  <span className="flex items-center gap-1"><Clock className="w-3 h-3" /> {inv.status === 'accepted' ? `${tr('Until', 'لحد')} ${when(inv.expiresAt)}` : `${tr('Link valid until', 'الرابط صالح لحد')} ${when(inv.linkExpiresAt)}`}</span>
                  {inv.lastSeenAt && <span className="flex items-center gap-1"><Eye className="w-3 h-3" /> {tr('Last opened', 'آخر فتح')} {when(inv.lastSeenAt)}</span>}
                </p>
                {(inv.notes || []).length > 0 && (
                  <div className="mt-2 space-y-1 rounded-xl bg-teal-50/60 p-2">
                    {inv.notes.slice(-3).map((n, i) => (
                      <p key={i} className="flex gap-1 text-xs text-slate-700"><MessageSquare className="mt-0.5 w-3 h-3 shrink-0 text-teal-600" /> <span dir="auto">{n.text}</span> <span className="text-slate-400">· {when(n.at)}</span></p>
                    ))}
                  </div>
                )}
                <div className="mt-3 flex flex-wrap gap-2">
                  {inv.status === 'pending' && <button onClick={() => copy(inv)} className="flex items-center gap-1 rounded-xl border border-teal-600 px-3 py-1.5 text-xs font-semibold text-teal-700">{copied === inv.id ? <Check className="w-3 h-3" /> : <Link2 className="w-3 h-3" />} {tr('Copy the link', 'انسخ الرابط')}</button>}
                  {inv.status !== 'revoked' && <button onClick={() => { setEditing(editing === inv.id ? null : inv.id); setDraft({ scope: inv.scope, days: inv.days }); }} className="flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700">{editing === inv.id ? <X className="w-3 h-3" /> : <Pencil className="w-3 h-3" />} {tr('Change what they see', 'غيّر اللي بيشوفه')}</button>}
                  {inv.status !== 'revoked' && <button onClick={() => stop(inv)} className={`flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-semibold ${confirmStop === inv.id ? 'bg-red-600 text-white' : 'border border-red-200 text-red-600'}`}><Ban className="w-3 h-3" /> {confirmStop === inv.id ? tr('Tap again to stop it', 'دوس تاني عشان توقفه') : tr('Stop access', 'وقف الوصول')}</button>}
                </div>
                {editing === inv.id && (
                  <div className="mt-3 space-y-2 rounded-xl bg-slate-50 p-3">
                    <ScopePicker value={draft.scope} onChange={(scope) => setDraft({ ...draft, scope })} />
                    <select value={draft.days} onChange={(e) => setDraft({ ...draft, days: Number(e.target.value) })} className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm">
                      {DAYS.map(([d, en, ar]) => <option key={d} value={d}>{tr(en, ar)}</option>)}
                    </select>
                    <button disabled={busy} onClick={() => saveEdit(inv)} className={`w-full rounded-xl py-2.5 text-sm font-semibold disabled:opacity-60 ${TEAL}`}>{tr('Save', 'احفظ')}</button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
