// إرسال إيميلات التطبيق (تأكيد الإيميل واسترجاع الباسورد) عبر Brevo.
// المفتاح في متغير بيئة على Vercel بس، ومش في الكود ولا في الريبو.
const KEY = process.env.BREVO_API_KEY || '';
const FROM = process.env.MAIL_FROM || 'CareMate <mkmeeehhh@gmail.com>';

export const mailOn = () => !!KEY;

function sender() {
  const m = String(FROM).match(/^\s*(.*?)\s*<([^>]+)>\s*$/);
  if (m) return { name: m[1] || 'CareMate', email: m[2].trim() };
  return { name: 'CareMate', email: String(FROM).trim() };
}

export async function sendMail({ to, subject, text, html }) {
  if (!KEY) throw Object.assign(new Error('no_mail'), { code: 'no_mail' });
  const res = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: { 'api-key': KEY, 'content-type': 'application/json', accept: 'application/json' },
    body: JSON.stringify({ sender: sender(), to: [{ email: to }], subject, textContent: text, htmlContent: html }),
  });
  if (!res.ok) {
    const body = await res.text();
    const err = new Error(`brevo ${res.status}`);
    err.status = res.status;
    err.detail = body.slice(0, 200);
    throw err;
  }
  return res.json().catch(() => ({}));
}

export const codeMail = (code, kind) => ({
  subject: kind === 'verify' ? `${code} كود تأكيد إيميلك في CareMate` : `${code} كود استرجاع الباسورد في CareMate`,
  text: [
    kind === 'verify' ? 'كود تأكيد الإيميل في CareMate:' : 'كود استرجاع الباسورد في CareMate:',
    '',
    code,
    '',
    'الكود صالح ١٥ دقيقة وبيشتغل مرة واحدة.',
    kind === 'verify' ? '' : 'لو مش انت اللي طلبته، اتجاهل الرسالة والباسورد مش هيتغير.',
    '',
    'CareMate - سجلك الصحي في مكان واحد',
  ].join('\n'),
  html: `<div dir="rtl" style="font-family:system-ui,-apple-system,Segoe UI,Tahoma,sans-serif;font-size:16px;color:#0f172a">
  <p style="margin:0 0 8px">${kind === 'verify' ? 'كود تأكيد الإيميل في CareMate' : 'كود استرجاع الباسورد في CareMate'}</p>
  <p style="font-size:34px;letter-spacing:6px;font-weight:700;margin:16px 0">${code}</p>
  <p style="margin:0 0 8px;color:#475569">الكود صالح ١٥ دقيقة وبيشتغل مرة واحدة.</p>
  ${kind === 'verify' ? '' : '<p style="margin:0 0 8px;color:#475569">لو مش انت اللي طلبته، اتجاهل الرسالة والباسورد مش هيتغير.</p>'}
  <p style="margin:18px 0 0;color:#94a3b8;font-size:13px">CareMate · سجلك الصحي في مكان واحد</p>
</div>`,
});
