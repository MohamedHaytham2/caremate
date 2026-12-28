import { tr } from './i18n.js';
const ERRORS = {
  not_configured: tr('AI is not set up: add the API key on the server.', 'الذكاء الاصطناعي لسه مش متفعّل: ضيف مفتاح API على السيرفر.'),
  auth: tr('Your session ended. Sign in again.', 'جلستك خلصت. سجل دخول تاني.'),
  rate_limit: tr('Too many requests, wait a minute.', 'طلبات كتير، استنى دقيقة وجرب تاني.'),
  quota: tr('The free AI limit is used up. Try again later.', 'خلصت حد الباقة المجانية للذكاء الاصطناعي. جرب تاني بعد شوية أو بكرة.'),
  too_large: tr('The file is too large.', 'الملف كبير جدًا.'),
  daily_limit: tr('You reached today\'s AI limit for this account. Try again tomorrow.', 'خلصت حد الذكاء الاصطناعي للحساب ده النهارده. جرب تاني بكرة.'),
  bad_file: tr('Unsupported file type.', 'نوع الملف مش مدعوم.'),
  no_answer: tr('No answer. Try again or use a clearer input.', 'ما قدرتش أطلع إجابة. جرب تاني أو بصورة أوضح.'),
  busy: tr('The reading service is busy right now. Wait a moment and try again, or type the medicine name yourself.', 'خدمة القراءة مشغولة دلوقتي. استنى لحظة وجرب تاني، أو اكتب اسم الدوا بنفسك.'),
};

// إيميل الحساب اللي داخل كان بيتبعت للسيرفر يحسب حد كل حساب؛ بقى السيرفر بياخده من الجلسة بنفسه

export async function askAI(payload) {
  let res, data;
  try {
    // سقف زمني أقصر: السؤال العادي لازم يرد في ثواني. لو اتأخر بنقول للمستخدم بدل ما الشاشة تعلّق دقيقة.
    const cap = payload && payload.task === 'chat' ? 22000 : 50000;
    res = await fetch('/api/ai', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(payload), signal: AbortSignal.timeout(cap) });
    data = await res.json();
  } catch (e) {
    if (e && (e.name === 'TimeoutError' || e.name === 'AbortError')) throw Object.assign(new Error(tr('The AI service is slow right now. Try again in a minute.', 'خدمة الذكاء الاصطناعي بطيئة دلوقتي. جرب تاني بعد دقيقة.')), { code: 'timeout' });
    throw new Error(tr('Could not reach the server.', 'تعذر الاتصال بالسيرفر.'));
  }
  if (!res.ok) throw Object.assign(new Error(ERRORS[data.error] || tr('The AI service had a problem. Try again.', 'حصلت مشكلة في خدمة الذكاء الاصطناعي. جرب تاني.')), { code: data.error });
  return data;
}

// تصغير الصورة قبل الحفظ عشان مساحة المتصفح محدودة (حوالي 5 ميجا)
export async function prepareFile(file) {
  const asDataUrl = (blob) => new Promise((ok, fail) => {
    const r = new FileReader();
    r.onload = () => ok(r.result);
    r.onerror = fail;
    r.readAsDataURL(blob);
  });
  if (file.type === 'application/pdf') {
    if (file.size > 2 * 1024 * 1024) throw new Error(tr('The PDF must be under 2 MB.', 'ملف الـ PDF لازم يكون أقل من 2 ميجا.'));
    return asDataUrl(file);
  }
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const scale = Math.min(1, 1600 / Math.max(img.width, img.height));
    const c = document.createElement('canvas');
    c.width = Math.round(img.width * scale);
    c.height = Math.round(img.height * scale);
    const g = c.getContext('2d');
    g.fillStyle = '#fff';
    g.fillRect(0, 0, c.width, c.height);
    g.drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', 0.8);
  } catch {
    throw new Error(tr('Could not open the image. Use JPG or PNG.', 'مقدرتش أفتح الصورة. استخدم JPG أو PNG.'));
  } finally {
    URL.revokeObjectURL(url);
  }
}

export const toPayload = (dataUrl) => {
  const [head, data] = dataUrl.split(',');
  return { mediaType: head.slice(5).split(';')[0], data };
};
