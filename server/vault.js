// تشفير بيانات الحساب على السيرفر (at rest): AES-256-GCM بمفتاح من DATA_KEY.
// من غير DATA_KEY البيانات بتتحفظ زي ما هي، والتطبيق بيقول ده بصراحة في الـ README.
import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';
import { get, set } from './store.js';

const KEY = process.env.DATA_KEY ? createHash('sha256').update(String(process.env.DATA_KEY)).digest() : null;
export const encryptionOn = () => !!KEY;

export async function readData(userId) {
  const doc = await get(`cm:data:${userId}`);
  if (!doc) return { data: null, updatedAt: 0 };
  if (!doc.enc) return { data: doc.data || null, updatedAt: doc.updatedAt || 0 };
  // البيانات متشفرة: من غير المفتاح مفيش طريقة نقراها، وده مقصود
  if (!KEY) return { data: null, updatedAt: doc.updatedAt || 0, locked: true };
  try {
    const buf = Buffer.from(doc.enc, 'base64');
    const iv = buf.subarray(0, 12);
    const tag = buf.subarray(12, 28);
    const body = buf.subarray(28);
    const d = createDecipheriv('aes-256-gcm', KEY, iv);
    d.setAuthTag(tag);
    const plain = Buffer.concat([d.update(body), d.final()]).toString('utf8');
    return { data: JSON.parse(plain), updatedAt: doc.updatedAt || 0 };
  } catch {
    return { data: null, updatedAt: doc.updatedAt || 0, locked: true };
  }
}

export async function writeData(userId, data) {
  const updatedAt = Date.now();
  if (!KEY) { await set(`cm:data:${userId}`, { data, updatedAt }); return updatedAt; }
  const iv = randomBytes(12);
  const c = createCipheriv('aes-256-gcm', KEY, iv);
  const body = Buffer.concat([c.update(JSON.stringify(data), 'utf8'), c.final()]);
  await set(`cm:data:${userId}`, { enc: Buffer.concat([iv, c.getAuthTag(), body]).toString('base64'), updatedAt, v: 1 });
  return updatedAt;
}
