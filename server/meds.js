import { readFileSync } from 'node:fs';
// البحث في قاعدة الأدوية المصرية (CC0) — من غير أي ذكاء اصطناعي ولا مفتاح.
// المصدر: github.com/karem505/egyptian-drug-database — 25 ألف دواء مسجل في مصر،
// بأسماء عربية وإنجليزية والمادة الفعالة والشركة والسعر.


let RECS = null;
let loading = null;
let lastSource = '';
let requestOrigin = '';

export const setOrigin = (o) => { if (o) requestOrigin = o; };
export const dbSource = () => lastSource;

// الملف بيتقرا مرة واحدة ويفضل في الذاكرة: من الديسك لو موجود، وإلا من نفس الموقع
const origin = () => requestOrigin || process.env.SITE_ORIGIN || (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : `http://localhost:${process.env.PORT || 3000}`);

function readLocal() {
  const paths = [
    `${process.cwd()}/public/eg-drugs.txt`,
    `${process.cwd()}/eg-drugs.txt`,
    '/var/task/public/eg-drugs.txt',
    '/var/task/eg-drugs.txt',
  ];
  try { paths.push(new URL('../public/eg-drugs.txt', import.meta.url).pathname); } catch {}
  for (const path of paths) {
    try {
      const text = readFileSync(path, 'utf8');
      if (text.length > 1000) return text;
    } catch {}
  }
  return null;
}

const NOISE = /\b\d+(?:[.,]\d+)?\b|\b(?:f\.?c\.?|tabs?|caps?|susp|syr|pd|for|oral|iv|im|amp|vials?|mg|gm|g|ml|mcg|iu|sachets?|sach|supp|cream|oint|gel|lotion|drops?|inhaler|spray|n\/a|pack|box|strip|blister)\b\.?/gi;

export const normKey = (name) => {
  let out = String(name || '').toLowerCase().replace(/\//g, ' ').replace(/[^a-z0-9\u0600-\u06FF ]+/g, ' ');
  // مرتين: مرة بتشيل الكلمات الزايدة، ومرة بتشيل الأرقام اللي فضلت لوحدها بعدها
  for (let i = 0; i < 2; i += 1) out = out.replace(NOISE, ' ');
  return out.replace(/\s+/g, ' ').trim();
};

export const normAr = (s) => String(s || '')
  .replace(/[\u064B-\u0652\u0670\u0640]/g, '')
  .replace(/[أإآ]/g, 'ا')
  .replace(/ى/g, 'ي')
  .replace(/ة/g, 'ه')
  .replace(/ؤ/g, 'و')
  .replace(/ئ/g, 'ي')
  .replace(/\s+/g, ' ')
  .trim();

async function load() {
  if (RECS) return RECS;
  if (!loading) {
    loading = (async () => {
      let text = readLocal();
      lastSource = text ? 'file' : '';
      if (!text) {
        const res = await fetch(`${origin()}/eg-drugs.txt`, { signal: AbortSignal.timeout(15000) });
        if (!res.ok) throw new Error(`drugs ${res.status}`);
        text = await res.text();
        lastSource = 'http';
      }
      const recs = [];
      for (const line of text.split('\n')) {
        if (!line) continue;
        const [en, ar, ing, man, strength, form, price] = line.split('\t');
        const key = normKey(en);
        if (!key) continue;
        recs.push({ en, ar, ing, man, strength, form, price: Number(price) || 0, key, arKey: normAr(ar) });
      }
      RECS = recs;
      return RECS;
    })().catch((e) => { loading = null; throw e; });
  }
  return loading;
}

const shape = (r) => ({
  name: r.en, ar: r.ar, ingredient: r.ing, manufacturer: r.man,
  strength: r.strength, form: r.form, price: r.price ? `${r.price} EGP` : '',
});

// ترتيب النتايج: الاسم بالظبط الأول، وبعده اللي بيبدأ بيه، والاسم الأقصر (من غير كلمات زيادة) الأول
async function ranked(q, arq, limit) {
  const words = q.split(' ').filter(Boolean).length;
  const scored = [];
  for (const r of await load()) {
    let score = 0;
    if (q && r.key === q) score = 1000;
    else if (q && r.key.startsWith(q)) score = 600 - Math.min(400, (r.key.length - q.length) * 6);
    else if (q && r.key.includes(q)) score = 200 - Math.min(150, (r.key.length - q.length) * 2);
    else if (arq.length >= 3 && r.arKey.includes(arq)) score = 400 - Math.min(300, (r.arKey.length - arq.length) * 6);
    if (!score) continue;
    score -= (r.key.split(' ').filter(Boolean).length - words) * 15;
    scored.push([score, r]);
  }
  scored.sort((a, b) => b[0] - a[0] || a[1].en.length - b[1].en.length);
  return scored.slice(0, limit).map((x) => x[1]);
}

// بحث بالاسم الإنجليزي أو العربي
export async function searchEgyptian(term, limit = 6) {
  const q = normKey(term);
  const arq = normAr(term);
  if (q.length < 3 && arq.length < 3) return [];
  try { return (await ranked(q, arq, limit)).map(shape); } catch { return []; }
}

// مطابقة واحدة للتأكد من علبة: بترجع الدواء المصري اللي اسمه أقرب للاسم اللي اتقرا
export async function matchEgyptian(name, strength = '', form = '') {
  const q = normKey(name);
  if (q.length < 3) return null;
  let top;
  try { top = await ranked(q, normAr(name), 8); } catch { return null; }
  if (!top.length) return null;
  // لو العلبة مكتوب عليها تركيز أو شكل، بنقدّم اللي بيتطابق معاهم
  const wantStrength = String(strength || '').toUpperCase().replace(/\s+/g, '');
  const wantForm = String(form || '').toLowerCase();
  const scoreOf = (r) => {
    let s = 0;
    if (wantStrength && r.strength && (wantStrength.includes(r.strength) || r.strength.includes(wantStrength.split('/')[0]))) s += 50;
    if (wantForm && r.form === wantForm) s += 30;
    if (r.strength) s += 2;
    return s;
  };
  top.sort((a, b) => scoreOf(b) - scoreOf(a) || a.en.length - b.en.length);
  return shape(top[0]);
}

export const drugCount = async () => (await load()).length;
