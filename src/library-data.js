// مكتبة الصحة: مواضيع مكتوبة بالعربي من صفحات منظمة الصحة العالمية (WHO fact sheets).
// المحتوى ملخّص بكلماتنا من الصفحة العربية الرسمية، وكل موضوع فيه لينك المصدر وتاريخ آخر تحديث.
// المصدر: منظمة الصحة العالمية، رخصة المشاع الإبداعي نسب المصنف - غير تجاري - الترخيص بالمثل 3.0 IGO.
export const LIBRARY_SOURCE = {
  name: ['World Health Organization', 'منظمة الصحة العالمية'],
  license: ['CC BY-NC-SA 3.0 IGO', 'رخصة المشاع الإبداعي: النسب - غير تجاري - الترخيص بالمثل'],
  home: 'https://www.who.int/ar/news-room/fact-sheets',
};

export const TOPICS = [
  {
    id: 'bp',
    icon: 'heart',
    title: ['High blood pressure', 'ارتفاع ضغط الدم'],
    lead: [
      'About one in three adults aged 30-79 lives with high blood pressure, and most of them do not feel it.',
      'حوالي واحد من كل تلاتة بين ٣٠ و٧٩ سنة عنده ضغط عالي، وأغلبهم مابيحسّوش بيه.',
    ],
    facts: [
      ['WHO estimates about 1.4 billion adults aged 30-79 had high blood pressure in 2024, a third of that age group.', 'منظمة الصحة العالمية تقدّر إن حوالي ١٫٤ مليار شخص بين ٣٠ و٧٩ سنة كان عندهم ضغط عالي في ٢٠٢٤، يعني تلت الفئة دي.'],
      ['About 600 million of them do not know they have it, and only about a fifth have it under control.', 'حوالي ٦٠٠ مليون منهم مايعرفوش إنهم مصابين، ونسبة صغيرة بس (حوالي الخُمس) حالتهم متحكم فيها.'],
      ['High blood pressure is one of the leading causes of early death in the world.', 'الضغط العالي من أهم أسباب الوفاة المبكرة في العالم.'],
    ],
    tips: [
      ['Measure it at home, at the same time each day, and log the reading in CareMate.', 'اقيسه في البيت في نفس الوقت كل يوم، وسجّل القراءة في CareMate.'],
      ['Cut salt, move 30 minutes most days, and stop smoking.', 'قلّل الملح، اتحرك ٣٠ دقيقة أغلب الأيام، وبطّل التدخين.'],
      ['Take the medicine every day even when you feel fine, and do not stop it on your own.', 'خد الدوا كل يوم حتى لو حاسس إنك كويس، وماتوقّفهوش لوحدك.'],
    ],
    source: 'https://www.who.int/ar/news-room/fact-sheets/detail/hypertension',
    updated: '2023-03-16',
  },
  {
    id: 'diabetes',
    icon: 'droplet',
    title: ['Diabetes', 'داء السكري'],
    lead: [
      'Diabetes is common, quiet for years, and its complications are the part that hurts.',
      'السكري منتشر، وبيفضل ساكت سنين، ومشاكله هي الخطيرة.',
    ],
    facts: [
      ['The number of people living with diabetes rose from about 200 million in 1990 to 830 million in 2022.', 'عدد المصابين بالسكري زاد من حوالي ٢٠٠ مليون في ١٩٩٠ لـ ٨٣٠ مليون في ٢٠٢٢.'],
      ['In 2022 more than half of the people with diabetes were not taking any medicine for it.', 'في ٢٠٢٢ أكتر من نص المصابين ماكانوش بياخدوا أي دوا للسكري.'],
      ['Diabetes can cause blindness, kidney failure, heart attacks, strokes and foot amputation.', 'السكري ممكن يسبب العمى والفشل الكلوي والذبحة والجلطة وبتر القدم.'],
    ],
    tips: [
      ['Log your sugar readings and your medicines, so a doctor can see the pattern, not one number.', 'سجّل قراءات السكر وأدويتك، عشان الدكتور يشوف النمط مش رقم واحد.'],
      ['Healthy food, regular walking and a normal weight are the prevention and the treatment together.', 'الأكل الصحي والمشي المنتظم والوزن الطبيعي هما الوقاية والعلاج مع بعض.'],
      ['Check your feet and your eyes regularly.', 'اتابع رجليك وعينيك بشكل منتظم.'],
    ],
    source: 'https://www.who.int/ar/news-room/fact-sheets/detail/diabetes',
    updated: '2026-11-11',
  },
  {
    id: 'weight',
    icon: 'scale',
    title: ['Obesity and overweight', 'السمنة وزيادة الوزن'],
    lead: [
      'Obesity is a chronic disease, not a matter of willpower.',
      'السمنة مرض مزمن، مش مسألة عزيمة.',
    ],
    facts: [
      ['In 2024 about one in eight people in the world (1.1 billion) were living with obesity.', 'في ٢٠٢٤ حوالي واحد من كل ٨ أشخاص في العالم (١٫١ مليار) كان عنده سمنة.'],
      ['Adult obesity rates have more than doubled since 1990.', 'معدلات السمنة بين البالغين اتضاعفت أكتر من مرتين من ١٩٩٠.'],
      ['In 2024, 2.6 billion adults were overweight, 940 million of them with obesity.', 'في ٢٠٢٤ كان ٢٫٦ مليار بالغ عندهم زيادة وزن، منهم ٩٤٠ مليون سمنة.'],
    ],
    tips: [
      ['Weigh yourself once a week at the same time, and let CareMate draw the line.', 'اتوزن مرة في الأسبوع في نفس الوقت، وسيب CareMate يرسم الخط.'],
      ['Small steady change beats a strict week: fewer sweet drinks, more walking.', 'التغيير الصغير المستمر أحسن من أسبوع قاسي: مشروبات سكرية أقل ومشي أكتر.'],
      ['If the weight is affecting your health, ask a doctor about treatment, not just diet.', 'لو الوزن بيأثر على صحتك، اسأل الدكتور عن علاج، مش دايت بس.'],
    ],
    source: 'https://www.who.int/ar/news-room/fact-sheets/detail/obesity-and-overweight',
    updated: '2026-10-07',
  },
  {
    id: 'depression',
    icon: 'brain',
    title: ['Depression', 'الاكتئاب'],
    lead: [
      'Depression is different from a bad mood, and it can be treated.',
      'الاكتئاب حاجة تانية غير المزاج الوحش، وليه علاج.',
    ],
    facts: [
      ['About 5.2% of adults in the world live with depression.', 'حوالي ٥٫٢٪ من البالغين في العالم عندهم اكتئاب.'],
      ['It is more common in women than in men.', 'بيصيب الستات أكتر من الرجالة.'],
      ['Depression can lead to suicide, and there are effective treatments for mild, moderate and severe cases.', 'الاكتئاب ممكن يوصل للانتحار، وفيه علاجات فعّالة للحالات الخفيفة والمتوسطة والشديدة.'],
    ],
    tips: [
      ['A low mood that lasts more than two weeks, most days, is a reason to talk to someone.', 'مزاج وحش مستمر أكتر من أسبوعين في أغلب الأيام سبب إنك تتكلم مع حد.'],
      ['Log your mood in the daily check-in, so you can see whether it is getting better.', 'سجّل مزاجك في تسجيل اليوم، عشان تشوف بيتحسن ولا لأ.'],
      ['Talking therapy and medicine both work; a doctor can help you choose.', 'العلاج بالكلام والدوا الاتنين بيشتغلوا، والدكتور يساعدك تختار.'],
    ],
    source: 'https://www.who.int/ar/news-room/fact-sheets/detail/depression',
    updated: '2026-09-11',
  },
  {
    id: 'asthma',
    icon: 'wind',
    title: ['Asthma', 'الربو'],
    lead: [
      'Asthma is the most common long-term disease in children, and it can be controlled.',
      'الربو أشهر مرض مزمن عند الأطفال، وممكن يبقى متحكم فيه.',
    ],
    facts: [
      ['Asthma affected about 363 million people in 2023 and caused 442,000 deaths.', 'الربو أصاب حوالي ٣٦٣ مليون شخص في ٢٠٢٣ وتسبب في ٤٤٢ ألف وفاة.'],
      ['It comes from inflammation and narrowing of the small airways, and shows as cough, wheeze, breathlessness or chest tightness.', 'سببه التهاب وضيق في الشعب الصغيرة، وبيبان في كحة وصفير ونهجان وضيق في الصدر.'],
      ['Inhaled medicines control the symptoms and let people live a normal, active life.', 'بخّاخات الربو بتتحكم في الأعراض وبتخلي الشخص يعيش حياة طبيعية.'],
    ],
    tips: [
      ['Know your triggers, and write them down so you can avoid them.', 'اعرف اللي بينزّل عليك الأعراض واكتبه عشان تتجنبه.'],
      ['Keep the reliever inhaler with you, and take the preventer every day as prescribed.', 'خلي بخاخ الإنقاذ معاك دايمًا، وخد بخاخ الوقاية كل يوم زي ما الدكتور قال.'],
      ['If the attacks are getting more frequent, tell a doctor before the next one.', 'لو النوبات بقت أكتر، كلم الدكتور قبل النوبة الجاية.'],
    ],
    source: 'https://www.who.int/ar/news-room/fact-sheets/detail/asthma',
    updated: '2026-04-28',
  },
  {
    id: 'anaemia',
    icon: 'blood',
    title: ['Anaemia', 'فقر الدم'],
    lead: [
      'Anaemia means the blood carries less oxygen than the body needs; iron is the usual reason.',
      'فقر الدم معناه إن الدم بيوصّل أكسجين أقل من اللي الجسم محتاجه، والحديد هو السبب الغالب.',
    ],
    facts: [
      ['WHO estimates 40% of children aged 6-59 months, 37% of pregnant women and 30% of women aged 15-49 have anaemia.', 'منظمة الصحة العالمية تقدّر إن ٤٠٪ من الأطفال من ٦ لـ ٥٩ شهر، و٣٧٪ من الحوامل، و٣٠٪ من الستات بين ١٥ و٤٩ سنة عندهم فقر دم.'],
      ['It hits hardest in low and lower-middle income countries and in rural areas.', 'بيضرب أكتر في البلاد ذات الدخل المنخفض والمتوسط وفي الريف.'],
      ['Iron deficiency is the most common cause, and it is treatable.', 'نقص الحديد أشهر سبب، وعلاجه متاح.'],
    ],
    tips: [
      ['Tiredness, breathlessness on stairs and pale skin are reasons to get a blood test.', 'التعب والنهجان على السلم وشحوب الوش أسباب تعمل تحليل دم.'],
      ['Iron tablets work better with vitamin C and away from tea.', 'أقراص الحديد بتشتغل أحسن مع فيتامين سي وبعيد عن الشاي.'],
      ['Do not take iron for months without a test; too much is also harmful.', 'ماتاخدش حديد شهور من غير تحليل، والزيادة ليها ضرر برضه.'],
    ],
    source: 'https://www.who.int/ar/news-room/fact-sheets/detail/anaemia',
    updated: '2023-05-01',
  },
];
