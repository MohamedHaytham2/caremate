// مخزن البيانات: Upstash Redis لو متغيرات البيئة موجودة، وإلا ملف JSON على القرص.
// الملف بيفضل شغال على سيرفر Node (زي Render) أو على الجهاز، والريديس هو اللي بيخلي
// الحسابات تشتغل على Vercel اللي ماعندهاش قرص ثابت.
import { readFileSync, writeFileSync, mkdirSync, renameSync } from 'node:fs';
import { dirname } from 'node:path';

// أسماء Upstash المباشرة، أو الأسماء اللي Vercel KV بيحطها لوحده
const REDIS_URL = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
const REDIS_TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
const FILE = process.env.DATA_FILE || 'data/caremate.json';

// على Vercel مفيش قرص ثابت، فلو مفيش ريديس مظبوط بنرفض الحفظ بدل ما نضيّع الحسابات
const SERVERLESS = !!(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME);
export const backend = REDIS_URL && REDIS_TOKEN ? 'redis' : SERVERLESS ? 'none' : 'file';

const noStore = () => Object.assign(new Error('no_store'), { code: 'no_store', status: 503 });

let cache = null;
const load = () => {
  if (cache) return cache;
  try { cache = JSON.parse(readFileSync(FILE, 'utf8')); } catch { cache = {}; }
  return cache;
};
const flush = () => {
  const dir = dirname(FILE);
  if (dir && dir !== '.') mkdirSync(dir, { recursive: true });
  const tmp = `${FILE}.${process.pid}.tmp`;
  writeFileSync(tmp, JSON.stringify(cache));
  renameSync(tmp, FILE);
};

async function redis(...args) {
  const res = await fetch(REDIS_URL, {
    method: 'POST',
    headers: { authorization: `Bearer ${REDIS_TOKEN}`, 'content-type': 'application/json' },
    body: JSON.stringify(args.map(String)),
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error(`store ${res.status}`);
  return (await res.json()).result;
}

export async function get(key) {
  if (backend === 'none') throw noStore();
  if (backend === 'redis') {
    const v = await redis('GET', key);
    return v == null ? null : JSON.parse(v);
  }
  const all = load();
  return Object.prototype.hasOwnProperty.call(all, key) ? all[key] : null;
}

export async function set(key, value) {
  if (backend === 'none') throw noStore();
  if (backend === 'redis') { await redis('SET', key, JSON.stringify(value)); return; }
  load()[key] = value;
  flush();
}

export async function del(key) {
  if (backend === 'none') throw noStore();
  if (backend === 'redis') { await redis('DEL', key); return; }
  delete load()[key];
  flush();
}
