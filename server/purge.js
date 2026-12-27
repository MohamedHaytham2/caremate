// مسح حساب بالكامل: بياناته، موافقاته (كمريض أو كدكتور)، جلساته، سجل تغييراته،
// وإشعاراته. بيستخدمه صاحب التطبيق من لوحة الإدارة، وصاحب الحساب نفسه من الإعدادات.
import { get, set, del } from './store.js';

const ALL_INV = 'cm:docall';
const ADMINS = 'cm:admins';

export async function purgeAccount(id) {
  const invIds = [...new Set([...((await get(`cm:docinvs:${id}`)) || []), ...((await get(`cm:docof:${id}`)) || [])])];
  for (const invId of invIds) await del(`cm:docinv:${invId}`);
  await set(ALL_INV, ((await get(ALL_INV)) || []).filter((x) => !invIds.includes(x)));
  await del(`cm:docinvs:${id}`);
  await del(`cm:docof:${id}`);
  const user = await get(`cm:user:${id}`);
  if (user && user.email) await del(`cm:email:${String(user.email).toLowerCase()}`);
  for (const k of ['cm:data', 'cm:recovery', 'cm:audit', 'cm:push', 'cm:verify', 'cm:reset']) await del(`${k}:${id}`);
  await set('cm:pushall', ((await get('cm:pushall')) || []).filter((x) => x !== id));
  await del(`cm:user:${id}`);
  await set('cm:users', ((await get('cm:users')) || []).filter((x) => x !== id));
  await set(ADMINS, ((await get(ADMINS)) || []).filter((x) => x !== id));
  return user;
}
