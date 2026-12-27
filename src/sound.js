// صوت تنبيه الدوا: ملف واحد بيتبعت مع التطبيق (مش لينك خارجي)، وبيتشغل مرة واحدة
// بهدوء معقول. مش بيشتغل على أي زرار في الواجهة، بس مع تنبيه جرعة فعلي.
let el = null;
let last = 0;

export function playDoseChime() {
  const now = Date.now();
  if (now - last < 3000) return; // لو أكتر من جرعة في نفس اللحظة، الصوت مرة واحدة
  last = now;
  try {
    if (!el) {
      el = new Audio('/caremate-nt-ding.wav');
      el.preload = 'auto';
    }
    el.currentTime = 0;
    el.volume = 0.7;
    const p = el.play();
    if (p && p.catch) p.catch(() => {}); // المتصفح ممكن يمنع الصوت قبل أول لمسة
  } catch {}
}
