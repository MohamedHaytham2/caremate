// الملف الصحي للعائلة: أكتر من فرد في نفس الحساب، ولكل فرد بياناته لوحده.
// بيانات الفرد الأول (صاحب الحساب) بتفضل زي ما هي في caremate2:<key>،
// وكل فرد تاني بياناته في caremate2:p<id>:<key>، فمفيش أي خلط بينهم.
const KEY = 'caremate2:profiles';
const ACTIVE = 'caremate2:activeProfile';

export const loadProfiles = () => {
  try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch { return []; }
};
export const saveProfiles = (list) => localStorage.setItem(KEY, JSON.stringify(list));
export const activeId = () => localStorage.getItem(ACTIVE) || 'me';
export const setActive = (id) => localStorage.setItem(ACTIVE, id);
export const prefixFor = (id = activeId()) => (id === 'me' ? 'caremate2:' : `caremate2:p${id}:`);
export const activeName = (ownerName) => {
  const id = activeId();
  if (id === 'me') return ownerName || '';
  return loadProfiles().find((p) => p.id === id)?.name || '';
};
export const activeProfile = () => loadProfiles().find((p) => p.id === activeId()) || null;

// عدد الحاجات المسجلة لفرد معين، عشان يبان إن كل ملف منفصل فعلاً
export function countsFor(id) {
  const pre = prefixFor(id);
  const num = (k) => {
    try { const v = JSON.parse(localStorage.getItem(pre + k) || '[]'); return Array.isArray(v) ? v.length : 0; } catch { return 0; }
  };
  return { meds: num('meds'), readings: num('bp') + num('sugar') + num('temp') + num('pulse') + num('oxygen') + num('resp'), symptoms: num('symptoms'), labs: num('labs'), plan: num('plan') };
}
