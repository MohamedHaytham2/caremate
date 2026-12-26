# CareMate

تطبيق صحي: أدوية، مواعيد، وقياسات الضغط والسكر والحرارة والنبض، وزر طوارئ SOS. البيانات بتتحفظ على الجهاز (localStorage).

## التشغيل

```bash
npm install
npm run dev      # التطوير: http://localhost:5173
npm run build    # نسخة الإنتاج في فولدر dist
npm run preview  # تجربة نسخة الإنتاج
```

المطلوب: Node.js 18 أو أحدث.

## الملفات

- `src/App.jsx` — كل شاشات التطبيق
- `src/main.jsx` — نقطة الدخول
- `src/index.css` — Tailwind
- `tailwind.config.js`, `postcss.config.js`, `vite.config.js` — الإعدادات
- `src/History.jsx` — التاريخ المرضي والروشتات
- `src/Assistant.jsx` — المساعد الذكي
- `server/ai.js` و `server.js` — ربط الذكاء الاصطناعي وسيرفر الإنتاج

## تفعيل الذكاء الاصطناعي

1. اعمل مفتاح API مجاني من aistudio.google.com (Gemini). من غير ما تضيف بطاقة أو Billing، وبحدود يومية وفي الدقيقة.
   في الباقة المجانية Google ممكن تستخدم البيانات المبعوتة في تحسين منتجاتها، فمتحطش بيانات مرضى حقيقيين من غير موافقتهم.
2. انسخ `.env.example` باسم `.env` وحط المفتاح في `GEMINI_API_KEY`.
3. `npm run dev` للتطوير، أو `npm run build` ثم `npm start` للإنتاج.

Docker: `docker build -t caremate .` ثم `docker run -p 3000:3000 --env-file .env caremate`

## قبل ما تنشره للناس

- تسجيل الدخول الحالي شكلي (أي كلمة سر بتدخل). محتاج تسجيل حقيقي.
- مسار `/api/ai` مفيهوش تحقق من المستخدم، عليه بس حد 10 طلبات في الدقيقة لكل IP. أي حد يوصله ممكن يستهلك رصيدك.
- البيانات الطبية متخزنة في المتصفح من غير تشفير.

## تثبيت CareMate كتطبيق PWA
تم تجهيز المشروع ليُثبّت من Chrome على الكمبيوتر وAndroid. راجع `PWA-DEPLOY-AR.md` لخطوات النشر والتثبيت. يتطلب التثبيت على نطاق عام HTTPS، ويجب تشغيل `server.js` على استضافة Node.js حتى يظل مسار `/api/ai` متاحًا.
