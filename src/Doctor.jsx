// تواصل مع الدكتور: المريض بيعمل رابط مقروء فيه التقرير وقائمة الأدوية، الدكتور يفتحه
// من غير حساب ويكتب تعليماته، والتعليمات بترجع للمريض هنا مع سجل بكل مرة اتشارك فيها.
import { tr, LANG } from './i18n.js';
import React, { useEffect, useState } from 'react';
import { Share2, Copy, Check, Link2, Ban, RefreshCw, MessageSquare, Clock, AlertTriangle, ShieldCheck, ExternalLink, ChevronRight } from 'lucide-react';
import { TEAL, Top, Field } from './ui.jsx';
import { listShares, createShare, revokeShare, shareLink, shareError } from './share.js';

const fmt = (ts) => new Date(ts).toLocaleString(LANG === 'ar' ? 'ar-EG' : 'en-GB', { dateStyle: 'medium', timeStyle: 'short' });
const DAYS = [[1, '24 hours', '٢٤ ساعة'], [7, '7 days', '٧ أيام'], [30, '30 days', '٣٠ يوم']];

export default function Doctor({ buildSnapshot, ownerName, onBack, onAccess, say }) {
  const [shares, setShares] = useState([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [doctor, setDoctor] = useState('');
  const [days, setDays] = useState(7);
  const [includeReport, setIncludeReport] = useState(true);
  const [includeMeds, setIncludeMeds] = useState(true);
  const [made, setMade] = useState(null);
  const [copied, setCopied] = useState('');
  const [open, setOpen] = useState(null);

  const load = async () => {
    try { const { shares: list } = await listShares(); setShares(list || []); }
    catch (e) { setErr(shareError(e.code)); }
  };
  useEffect(() => { load(); }, []);

  const create = async () => {
    setBusy(true); setErr(''); setMade(null);
    try {
      const { share } = await createShare({ snapshot: buildSnapshot(), ownerName, doctor, days, include: { report: includeReport, meds: includeMeds } });
      setMade(share);
      setDoctor('');
      await load();
    } catch (e) { setErr(shareError(e.code)); }
    setBusy(false);
  };

  const copy = async (token) => {
    const url = shareLink(token);
    try { await navigator.clipboard.writeText(url); setCopied(token); setTimeout(() => setCopied(''), 2000); }
    catch { window.prompt(tr('Copy this link', 'انسخ الرابط ده'), url); }
  };

  const share = async (token) => {
    const url = shareLink(token);
    const text = tr('My health report and medicine list on CareMate', 'تقريري الصحي وقائمة أدويتي على CareMate');
    if (navigator.share) { try { await navigator.share({ title: 'CareMate', text, url }); return; } catch {} }
    copy(token);
    say(tr('Link copied', 'الرابط اتنسخ'));
  };

  const revoke = async (token) => {
    if (!window.confirm(tr('Stop this link? Your doctor will not be able to open it again.', 'توقف الرابط ده؟ الدكتور مش هيقدر يفتحه تاني.'))) return;
    try { await revokeShare(token); await load(); if (made?.token === token) setMade(null); say(tr('Link stopped', 'الرابط اتوقف')); }
    catch (e) { setErr(shareError(e.code)); }
  };

  return (
    <div className="pb-10">
      <Top title="Doctor communication" onBack={onBack} />
      <div className="px-5 space-y-3 md:max-w-lg md:mx-auto">
        <button onClick={onAccess} className="flex w-full items-center justify-between gap-3 rounded-2xl bg-gradient-to-br from-teal-600 to-blue-800 p-4 text-start text-white shadow-sm">
          <span>
            <span className="flex items-center gap-2 font-semibold"><ShieldCheck className="w-4 h-4" /> {tr('Doctor accounts with your consent', 'حسابات دكاترة بموافقتك')}</span>
            <span className="mt-0.5 block text-xs opacity-90">{tr('Invite a doctor, choose exactly what they see, and stop it any time', 'اعمل دعوة لدكتور، اختار بالظبط اللي يشوفه، ووقفه في أي وقت')}</span>
          </span>
          <ChevronRight className="w-5 h-5 shrink-0" />
        </button>
        <div className="rounded-2xl bg-white p-4 shadow-sm">
          <p className="flex items-center gap-2 font-semibold text-slate-800"><Share2 className="w-4 h-4 text-teal-600" /> {tr('Send your doctor a link', 'ابعت للدكتور رابط')}</p>
          <p className="mt-1 text-sm text-slate-600">{tr('The link opens a read-only page with your report and medicine list. Your doctor needs no account: they open it, read it, and can write instructions that come back to you here.', 'الرابط بيفتح صفحة قراءة بس فيها تقريرك وقائمة أدويتك. الدكتور مش محتاج حساب: يفتحه، يقراه، ويكتب تعليمات ترجع لك هنا.')}</p>
          <div className="mt-3 space-y-2">
            <Field label="Doctor name (optional)" value={doctor} onChange={(e) => setDoctor(e.target.value)} placeholder={tr('Dr. Ahmed Hassan', 'د. أحمد حسن')} />
            <div>
              <span className="text-sm text-slate-600">{tr('Link stays open for', 'الرابط شغال لمدة')}</span>
              <div className="mt-1 flex gap-2">
                {DAYS.map(([d, en, ar]) => (
                  <button key={d} onClick={() => setDays(d)} className={`rounded-full px-3 py-1.5 text-sm ${days === d ? 'bg-teal-600 text-white' : 'bg-slate-100 text-slate-600'}`}>{tr(en, ar)}</button>
                ))}
              </div>
            </div>
            <div className="flex flex-wrap gap-3 pt-1 text-sm text-slate-700">
              <label className="flex items-center gap-2"><input type="checkbox" checked={includeReport} onChange={(e) => setIncludeReport(e.target.checked)} /> {tr('Health report', 'التقرير الصحي')}</label>
              <label className="flex items-center gap-2"><input type="checkbox" checked={includeMeds} onChange={(e) => setIncludeMeds(e.target.checked)} /> {tr('Medicine list', 'قائمة الأدوية')}</label>
            </div>
          </div>
          <button onClick={create} disabled={busy || (!includeReport && !includeMeds)} className={`mt-3 w-full rounded-xl py-3 font-semibold disabled:opacity-50 flex items-center justify-center gap-2 ${TEAL}`}>
            <Link2 className="w-4 h-4" /> {busy ? tr('Creating…', 'بيعمل الرابط…') : tr('Create the link', 'اعمل الرابط')}
          </button>
          {err && <p className="mt-2 rounded-xl bg-red-50 p-2 text-sm text-red-700 ring-1 ring-red-200">{err}</p>}
        </div>

        {made && (
          <div className="rounded-2xl bg-teal-50 p-4 ring-1 ring-teal-200">
            <p className="flex items-center gap-1 text-sm font-semibold text-teal-800"><Check className="w-4 h-4" /> {tr('Link ready', 'الرابط جاهز')}</p>
            <p dir="ltr" className="mt-1 break-all rounded-lg bg-white p-2 text-xs text-slate-700 ring-1 ring-slate-200">{shareLink(made.token)}</p>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <button onClick={() => copy(made.token)} className="rounded-xl border border-teal-600 py-2 text-sm font-semibold text-teal-700 flex items-center justify-center gap-1">{copied === made.token ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />} {copied === made.token ? tr('Copied', 'اتنسخ') : tr('Copy', 'انسخ')}</button>
              <button onClick={() => share(made.token)} className={`rounded-xl py-2 text-sm font-semibold flex items-center justify-center gap-1 ${TEAL}`}><Share2 className="w-4 h-4" /> {tr('Share', 'شارك')}</button>
            </div>
            <p className="mt-2 text-xs text-teal-800">{tr('Send it on WhatsApp or by message to your doctor. Anyone with the link can read it, so send it only to them.', 'ابعته واتساب أو رسالة للدكتور. أي حد معاه الرابط يقدر يقراه، فابعته له هو بس.')}</p>
          </div>
        )}

        <div className="rounded-2xl bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="font-semibold text-slate-800">{tr('History', 'السجل')}</p>
            <button onClick={load} className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700"><RefreshCw className="w-3.5 h-3.5" /> {tr('Refresh', 'حدّث')}</button>
          </div>
          {shares.length === 0 && <p className="mt-2 text-sm text-slate-400">{tr('Nothing shared yet.', 'لسه مفيش حاجة اتشاركت.')}</p>}
          <div className="mt-2 space-y-2">
            {shares.map((s) => {
              const dead = s.revoked || s.expired;
              const replies = s.replies || [];
              return (
                <div key={s.token} className="rounded-xl border border-slate-200 p-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-800">{s.doctor || tr('No doctor name', 'بدون اسم دكتور')}</p>
                      <p className="text-xs text-slate-500">{fmt(s.createdAt)} · {[s.include?.report && tr('report', 'تقرير'), s.include?.meds && tr('medicines', 'أدوية')].filter(Boolean).join(' + ')}</p>
                      <p className="text-xs text-slate-400">{tr('Opened', 'اتفتح')} {s.views} {tr('times', 'مرة')} · {dead ? (s.revoked ? tr('Stopped', 'متوقف') : tr('Expired', 'انتهت مدته')) : `${tr('expires', 'ينتهي')} ${fmt(s.expiresAt)}`}</p>
                    </div>
                    <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold ring-1 ${dead ? 'bg-slate-50 text-slate-500 ring-slate-200' : 'bg-teal-50 text-teal-700 ring-teal-200'}`}>{dead ? tr('Closed', 'مقفول') : tr('Open', 'شغال')}</span>
                  </div>
                  <div className="mt-2 flex flex-wrap gap-2">
                    <button onClick={() => { setOpen(open === s.token ? null : s.token); }} className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700"><MessageSquare className="w-3.5 h-3.5" /> {tr('Instructions', 'تعليمات')} ({replies.length})</button>
                    {!dead && <a href={shareLink(s.token)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700"><ExternalLink className="w-3.5 h-3.5" /> {tr('Open', 'افتح')}</a>}
                    {!dead && <button onClick={() => share(s.token)} className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700"><Share2 className="w-3.5 h-3.5" /> {tr('Send again', 'ابعت تاني')}</button>}
                    {!dead && <button onClick={() => revoke(s.token)} className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2.5 py-1 text-xs font-semibold text-red-700"><Ban className="w-3.5 h-3.5" /> {tr('Stop', 'وقّف')}</button>}
                  </div>
                  {open === s.token && (
                    <div className="mt-2 space-y-2">
                      {replies.length === 0 && <p className="text-xs text-slate-400">{tr('The doctor has not written anything yet.', 'الدكتور لسه مكاتبش حاجة.')}</p>}
                      {replies.map((r, i) => (
                        <div key={i} className="rounded-xl bg-teal-50 p-3">
                          <p className="text-[11px] text-teal-800">{r.doctor || tr('Doctor', 'الدكتور')} · {fmt(r.at)}</p>
                          <p className="mt-1 whitespace-pre-wrap text-sm text-slate-800">{r.text}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        <div className="rounded-2xl bg-white p-4 text-sm text-slate-600 shadow-sm">
          <p className="flex items-center gap-2 font-semibold text-slate-800"><ShieldCheck className="w-4 h-4 text-teal-600" /> {tr('What works today', 'اللي شغال دلوقتي')}</p>
          <ul className="mt-1 list-disc space-y-1 ps-5">
            <li>{tr('A private link with a copy of your report and medicines, which you can stop at any time.', 'رابط خاص فيه نسخة من تقريرك وأدويتك، وتقدر توقفه في أي وقت.')}</li>
            <li>{tr('Your doctor opens it without an account and writes instructions that come back here.', 'الدكتور يفتحه من غير حساب ويكتب تعليمات ترجع هنا.')}</li>
            <li>{tr('A log of every link: when, to whom, what was included, how many times it was opened, and the replies.', 'سجل بكل رابط: إمتى، لمين، فيه إيه، اتفتح كام مرة، والردود.')}</li>
          </ul>
          <p className="mt-2 flex items-center gap-2 font-semibold text-slate-800"><AlertTriangle className="w-4 h-4 text-amber-600" /> {tr('What needs the doctor to join', 'اللي محتاج الدكتور يشترك')}</p>
          <ul className="mt-1 list-disc space-y-1 ps-5">
            <li>{tr('A doctor account that logs in and follows several patients, with their consent, comes with the doctor dashboard.', 'عايز الدكتور يتابعك بحساب بيدخل بيه في أي وقت؟ استخدم «حسابات دكاترة بموافقتك» فوق، وحدد هو يشوف إيه.')}</li>
            <li>{tr('We cannot confirm the person who opened the link is really a doctor: the link is the key, so send it to the right number.', 'مش بنقدر نتأكد إن اللي فتح الرابط دكتور فعلاً: الرابط هو المفتاح، فابعته على الرقم الصح.')}</li>
            <li>{tr('A reply is whatever the person with the link wrote; it is not signed or verified.', 'الرد هو اللي كتبه صاحب الرابط، ومش موقّع ولا متحقق منه.')}</li>
          </ul>
        </div>
      </div>
    </div>
  );
}
