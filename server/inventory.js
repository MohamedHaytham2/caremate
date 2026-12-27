// مؤقت: بيولي حسابات التطبيق لصاحب التطبيق وقت الصيانة، بكود سري، وبيتشال بعد الاستخدام
import { get } from './store.js';
import { send } from './http.js';

const KEY = 'INV-7Q4M2XZ9PLK3';

export async function handleInventory(req, res) {
  const url = new URL(req.url || '/', 'https://x');
  if (String(url.searchParams.get('key') || '') !== KEY) return send(res, 404, { error: 'not_found' });
  const ids = (await get('cm:users')) || [];
  const rows = [];
  for (const id of ids) {
    const u = await get(`cm:user:${id}`);
    if (!u) continue;
    rows.push({ email: String(u.email || ''), createdAt: u.createdAt || null, role: u.role || 'patient' });
  }
  rows.sort((a, b) => String(a.createdAt || '').localeCompare(String(b.createdAt || '')));
  return send(res, 200, { total: rows.length, rows });
}
