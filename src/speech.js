// الصوت من المتصفح نفسه (Web Speech API)، من غير مكتبات ولا مفاتيح
export const canRecord = !!(navigator.mediaDevices?.getUserMedia && window.MediaRecorder);
const synth = window.speechSynthesis;

export const stopSpeaking = () => synth?.cancel();

// لازم يتنادى من ضغطة زرار، عشان iPhone يسمح بالكلام بعد ما الرد يوصل
export const unlockSpeech = () => synth?.speak(new SpeechSynthesisUtterance(''));

export function speak(text) {
  if (!synth) return;
  synth.cancel();
  const arabic = (text.match(/[\u0600-\u06FF]/g) || []).length;
  const latin = (text.match(/[A-Za-z]/g) || []).length;
  const lang = arabic * 2 > latin ? 'ar-EG' : 'en-US';
  const voices = synth.getVoices();
  const norm = (v) => v.lang.replace('_', '-');
  const voice = voices.find((v) => norm(v) === lang) || voices.find((v) => norm(v).startsWith(lang.slice(0, 2)));
  // جملة جملة، لأن Chrome ساعات بيقطع الكلام الطويل
  for (const part of text.split(/(?<=[.!?؟\n])\s+/)) {
    const u = new SpeechSynthesisUtterance(part);
    u.lang = lang;
    if (voice) u.voice = voice;
    synth.speak(u);
  }
}

export const isSpeaking = () => !!(synth?.speaking || synth?.pending);

// طول ما المايك مفتوح: كل ما المستخدم يسكت شوية، الجملة اللي قالها تتبعت لوحدها
const LOUD = 0.02; // أقل مستوى صوت يتحسب كلام
const PAUSE = 1200; // سكوت (ms) معناه إن الجملة خلصت
const IDLE = 8000; // سكوت طويل: المايك يقفل لوحده

export async function startListening({ paused, onPhrase, onVoice, onBlocked, onIdle }) {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  const ctx = new (window.AudioContext || window.webkitAudioContext)();
  ctx.resume();
  const meter = ctx.createAnalyser();
  meter.fftSize = 2048;
  ctx.createMediaStreamSource(stream).connect(meter);
  const samples = new Float32Array(meter.fftSize);
  let part = null; // التسجيل الحالي

  const begin = () => {
    const rec = new MediaRecorder(stream);
    const p = { rec, chunks: [], start: Date.now(), loud: 0, last: 0, keep: false };
    rec.ondataavailable = (e) => p.chunks.push(e.data);
    rec.onstop = () => { if (p.keep) onPhrase(() => toWav(new Blob(p.chunks, { type: rec.mimeType }))); };
    rec.start();
    part = p;
  };
  const end = (keep) => {
    if (!part) return;
    part.keep = keep && part.loud >= 3; // صوت أقصر من 0.3 ثانية غالبًا خبطة مش كلام
    part.rec.stop();
    part = null;
    onVoice(false);
  };

  const started = Date.now();
  let heard = started;
  const timer = setInterval(() => {
    // iPhone ما بيشغلش الصوت من غير ضغطة
    if (ctx.state !== 'running') { if (Date.now() - started > 1000) onBlocked(); return; }
    if (paused()) { heard = Date.now(); return end(false); }
    if (!part) begin();
    meter.getFloatTimeDomainData(samples);
    const level = Math.sqrt(samples.reduce((sum, v) => sum + v * v, 0) / samples.length);
    const now = Date.now();
    if (level > LOUD) { part.loud++; part.last = now; if (part.loud === 3) onVoice(true); heard = now; }
    if (now - heard > IDLE) return onIdle();
    if (part.loud >= 3) {
      if (now - part.last > PAUSE || now - part.start > 25000) end(true);
    } else if (now - part.start > 5000) end(false); // سكوت بس: نبدأ من جديد
  }, 100);

  // flush: لو المستخدم قفل المايك في نص الجملة، ما تضيعش
  return {
    stop: (flush) => {
      clearInterval(timer);
      end(flush);
      stream.getTracks().forEach((t) => t.stop());
      ctx.close();
    },
  };
}

async function toWav(blob) {
  const ctx = new (window.AudioContext || window.webkitAudioContext)();
  const audio = await ctx.decodeAudioData(await blob.arrayBuffer());
  ctx.close();
  const off = new OfflineAudioContext(1, Math.ceil(audio.duration * 16000), 16000);
  const src = off.createBufferSource();
  src.buffer = audio;
  src.connect(off.destination);
  src.start();
  const pcm = (await off.startRendering()).getChannelData(0);
  const view = new DataView(new ArrayBuffer(44 + pcm.length * 2));
  const str = (at, s) => [...s].forEach((c, i) => view.setUint8(at + i, c.charCodeAt(0)));
  str(0, 'RIFF'); view.setUint32(4, 36 + pcm.length * 2, true); str(8, 'WAVEfmt ');
  view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true);
  view.setUint32(24, 16000, true); view.setUint32(28, 32000, true); view.setUint16(32, 2, true); view.setUint16(34, 16, true);
  str(36, 'data'); view.setUint32(40, pcm.length * 2, true);
  pcm.forEach((v, i) => view.setInt16(44 + i * 2, Math.max(-1, Math.min(1, v)) * 32767, true));
  const url = await new Promise((ok) => { const r = new FileReader(); r.onload = () => ok(r.result); r.readAsDataURL(new Blob([view], { type: 'audio/wav' })); });
  return { mediaType: 'audio/wav', data: url.split(',')[1] };
}
