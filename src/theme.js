// الوضع: فاتح أو داكن أو تلقائي (حسب إعدادات الجهاز)
const media = window.matchMedia('(prefers-color-scheme: dark)');

export const getTheme = () => {
  const saved = localStorage.getItem('caremate2:theme');
  return saved === 'light' || saved === 'dark' ? saved : 'auto';
};

const apply = () => {
  const dark = getTheme() === 'dark' || (getTheme() === 'auto' && media.matches);
  document.documentElement.classList.toggle('dark', dark);
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#0f172a' : '#0d9488');
};

export const setTheme = (theme) => {
  localStorage.setItem('caremate2:theme', theme);
  apply();
};

media.addEventListener?.('change', apply);
apply();
