// تفاعلات معروفة وموثقة بين الأدوية الشائعة. الجدول ده محلي (مش من الذكاء الاصطناعي)
// عشان أخطر التفاعلات تظهر دايمًا، ومكتوب مصدرها.
// severity: high = خطر (اتكلم مع دكتور قبل ما تاخدهم مع بعض) / moderate = متوسط / low = بسيط

export const SEVERITY = {
  high: { ar: 'خطر', en: 'High', cls: 'bg-red-50 text-red-700 ring-red-200', dot: 'bg-red-500' },
  moderate: { ar: 'متوسط', en: 'Moderate', cls: 'bg-amber-50 text-amber-700 ring-amber-200', dot: 'bg-amber-500' },
  low: { ar: 'بسيط', en: 'Low', cls: 'bg-sky-50 text-sky-700 ring-sky-200', dot: 'bg-sky-500' },
};

// الأسماء التجارية والمرادفات → المادة الفعالة
export const SYNONYMS = {
  paracetamol: ['paracetamol', 'acetaminophen', 'panadol', 'adol', 'paramol', 'tylenol', 'باراسيتامول', 'بنادول', 'أدول'],
  aspirin: ['aspirin', 'acetylsalicylic', 'aspocid', 'disprin', 'أسبرين', 'أسبرو'],
  ibuprofen: ['ibuprofen', 'brufen', 'advil', 'nurofen', 'ايبوبروفين', 'بروفين'],
  diclofenac: ['diclofenac', 'cataflam', 'voltaren', 'declophen', 'ديكلوفيناك', 'كتافلام'],
  naproxen: ['naproxen', 'naprosyn', 'نابروكسين'],
  warfarin: ['warfarin', 'marevan', 'coumadin', 'وارفارين', 'ماريفان'],
  clopidogrel: ['clopidogrel', 'plavix', 'كلوبيدوجريل', 'بلافيكس'],
  metformin: ['metformin', 'glucophage', 'metformin hcl', 'ميتفورمين', 'جلوكوفاج'],
  enalapril: ['enalapril', 'renitec', 'اينالابريل'],
  lisinopril: ['lisinopril', 'zestril', 'ليزينوبريل'],
  captopril: ['captopril', 'كابتوبريل'],
  ramipril: ['ramipril', 'tritace', 'راميبريل'],
  spironolactone: ['spironolactone', 'aldactone', 'spirono', 'سبيرونولاكتون', 'الدكتون'],
  furosemide: ['furosemide', 'lasix', 'frusemide', 'فيوروسيميد', 'لازيكس'],
  atenolol: ['atenolol', 'ateno', 'اتينولول'],
  metoprolol: ['metoprolol', 'betaloc', 'ميتوبرولول'],
  bisoprolol: ['bisoprolol', 'concor', 'بيسوبرولول', 'كونكور'],
  verapamil: ['verapamil', 'isoptin', 'فيراباميل'],
  diltiazem: ['diltiazem', 'ديلتيازيم'],
  digoxin: ['digoxin', 'lanoxin', 'ديكوكسين', 'لانوكسين'],
  amiodarone: ['amiodarone', 'cordarone', 'أميودارون', 'كوردارون'],
  simvastatin: ['simvastatin', 'zocor', 'سيمفاستاتين'],
  atorvastatin: ['atorvastatin', 'lipitor', 'ator', 'أتورفاستاتين', 'ليبيتور'],
  clarithromycin: ['clarithromycin', 'klacid', 'كلاريثرومايسين', 'كلاسيد'],
  erythromycin: ['erythromycin', 'إريثرومايسين'],
  ciprofloxacin: ['ciprofloxacin', 'ciprobay', 'سيبروفلوكساسين', 'سيبروباي'],
  levofloxacin: ['levofloxacin', 'tavanic', 'ليفوفلوكساسين'],
  tizanidine: ['tizanidine', 'sirdalud', 'تيزانيدين'],
  omeprazole: ['omeprazole', 'losec', 'أوميبرازول', 'لوزيك'],
  fluoxetine: ['fluoxetine', 'prozac', 'فلوكسيتين', 'بروزاك'],
  sertraline: ['sertraline', 'zoloft', 'سيرترالين', 'زولوفت'],
  escitalopram: ['escitalopram', 'cipralex', 'إسيتالوبرام', 'سيبراليكس'],
  citalopram: ['citalopram', 'سيتالوبرام'],
  paroxetine: ['paroxetine', 'seroxat', 'باروكستين'],
  tramadol: ['tramadol', 'tramal', 'ترامادول', 'ترامال'],
  phenelzine: ['phenelzine', 'نارديل'],
  tranylcypromine: ['tranylcypromine', 'بارنات'],
  lithium: ['lithium', 'lithonate', 'ليثيوم'],
  methotrexate: ['methotrexate', 'methotrexate sodium', 'ميثوتريكسات'],
  allopurinol: ['allopurinol', 'zyloric', 'ألوبيورينول', 'زيلوريك'],
  azathioprine: ['azathioprine', 'imuran', 'أزاثيوبرين'],
  sildenafil: ['sildenafil', 'viagra', 'sildenafil citrate', 'سيلدينافيل', 'فياجرا'],
  tadalafil: ['tadalafil', 'cialis', 'تادالافيل', 'سياليس'],
  isosorbide: ['isosorbide', 'isosorbide mononitrate', 'isosorbide dinitrate', 'إيزوسوربايد'],
  nitroglycerin: ['nitroglycerin', 'gtn', 'nitrostat', 'نيتروجليسرين'],
  prednisolone: ['prednisolone', 'prednisolone acetate', 'بريدنيزولون'],
  prednisone: ['prednisone', 'بريدنيزون'],
  potassium: ['potassium chloride', 'potassium', 'slow k', 'بوتاسيوم'],
  glimepiride: ['glimepiride', 'amaryl', 'جليميبيريد', 'أماريل'],
  gliclazide: ['gliclazide', 'diamicron', 'جليكلازيد'],
  insulin: ['insulin', 'lantus', 'novorapid', 'mixtard', 'أنسولين'],
  ketoconazole: ['ketoconazole', 'نيزورال'],
  doxycycline: ['doxycycline', 'vibramycin', 'دوكسيسيكلين'],
  tetracycline: ['tetracycline', 'تتراسيكلين'],
  levothyroxine: ['levothyroxine', 'eltroxin', 'ليفوثيروكسين', 'إلتروكسين'],
  calcium: ['calcium carbonate', 'calcium', 'caltrate', 'كالسيوم'],
  iron: ['ferrous sulfate', 'ferrous fumarate', 'iron', 'حديد'],
};

const P = (a, b, severity, effectAr, effectEn, adviceAr, adviceEn, source) => ({ a, b, severity, effectAr, effectEn, adviceAr, adviceEn, source });

export const KNOWN = [
  P('warfarin', 'aspirin', 'high', 'خطر نزيف أكبر بكتير، لأن الاتنين بيمنعوا التجلط.', 'Much higher bleeding risk; both thin the blood.', 'ماتاخدهمش مع بعض غير لو الدكتور قال، ومحتاج متابعة تحاليل (INR).', 'Do not take them together unless your doctor says so, with INR monitoring.', 'FDA Drug Safety / BNF'),
  P('warfarin', 'ibuprofen', 'high', 'مضادات الالتهاب بتزود تأثير الوارفارين وتجرح المعدة، فخطر النزيف عالي.', 'NSAIDs raise warfarin effect and irritate the stomach: high bleeding risk.', 'اسأل الدكتور بديل للوجع زي الباراسيتامول.', 'Ask your doctor for a safer painkiller such as paracetamol.', 'FDA label / BNF'),
  P('warfarin', 'diclofenac', 'high', 'نفس المشكلة: نزيف من المعدة.', 'Same problem: stomach bleeding.', 'اسأل الدكتور قبل ما تاخدهم مع بعض.', 'Ask your doctor before taking them together.', 'FDA label / BNF'),
  P('warfarin', 'naproxen', 'high', 'نزيف من المعدة.', 'Stomach bleeding.', 'اسأل الدكتور قبل ما تاخدهم مع بعض.', 'Ask your doctor before taking them together.', 'FDA label / BNF'),
  P('warfarin', 'paracetamol', 'moderate', 'الباراسيتامول بجرعات منتظمة كل يوم بيرفع تحليل التجلط (INR).', 'Daily paracetamol can raise the INR.', 'خليه بجرعة صغيرة ومش كل يوم، وقول للدكتور.', 'Keep the dose low and not every day, and tell your doctor.', 'BNF'),
  P('warfarin', 'amiodarone', 'high', 'الأميودارون بيرفع الوارفارين في الدم بشكل كبير.', 'Amiodarone strongly raises warfarin levels.', 'محتاج تخفيض الجرعة ومتابعة تحاليل مع الدكتور.', 'Needs a dose reduction and INR monitoring with your doctor.', 'FDA label'),
  P('aspirin', 'ibuprofen', 'moderate', 'الإيبوبروفين بيقلل فايدة الأسبرين للقلب وبيزود خطر قرحة المعدة.', 'Ibuprofen blunts aspirin heart protection and raises ulcer risk.', 'لو بتاخد أسبرين للقلب، خد الإيبوبروفين بعد الأسبرين بساعتين على الأقل أو اسأل الصيدلي.', 'If aspirin is for your heart, take ibuprofen at least 2 hours after it or ask the pharmacist.', 'FDA Consumer Update'),
  P('clopidogrel', 'omeprazole', 'moderate', 'الأوميبرازول بيقلل مفعول الكلوبيدوجريل في منع الجلطات.', 'Omeprazole reduces clopidogrel\'s anti-clotting effect.', 'اسأل الدكتور عن حامي معدة تاني زي البانتوبرازول.', 'Ask your doctor about a different stomach protector such as pantoprazole.', 'FDA Drug Safety Communication'),
  P('simvastatin', 'clarithromycin', 'high', 'ممكن يحصل تكسير في العضلات (rhabdomyolysis) وألم شديد.', 'Risk of muscle breakdown (rhabdomyolysis).', 'الدكتور بيوقف الستاتين مدة المضاد الحيوي أو يغيّر الدوا.', 'Your doctor usually pauses the statin during the antibiotic or changes it.', 'FDA label'),
  P('atorvastatin', 'clarithromycin', 'high', 'خطر تكسير العضلات وألم شديد.', 'Risk of muscle breakdown.', 'اسأل الدكتور قبل ما تاخدهم مع بعض.', 'Ask your doctor before taking them together.', 'FDA label'),
  P('simvastatin', 'erythromycin', 'high', 'خطر تكسير العضلات.', 'Muscle breakdown risk.', 'اسأل الدكتور قبل ما تاخدهم مع بعض.', 'Ask your doctor before taking them together.', 'FDA label'),
  P('enalapril', 'spironolactone', 'high', 'الاتنين بيرفعوا البوتاسيوم، وده خطر على القلب.', 'Both raise potassium, which is dangerous for the heart.', 'محتاج تحليل بوتاسيوم ومتابعة مع الدكتور.', 'Needs a potassium blood test and follow-up with your doctor.', 'BNF / FDA label'),
  P('lisinopril', 'spironolactone', 'high', 'الاتنين بيرفعوا البوتاسيوم.', 'Both raise potassium.', 'محتاج تحليل بوتاسيوم ومتابعة مع الدكتور.', 'Needs a potassium blood test and follow-up.', 'BNF'),
  P('ramipril', 'spironolactone', 'high', 'الاتنين بيرفعوا البوتاسيوم.', 'Both raise potassium.', 'محتاج تحليل بوتاسيوم ومتابعة مع الدكتور.', 'Needs a potassium blood test and follow-up.', 'BNF'),
  P('enalapril', 'potassium', 'high', 'مكمل البوتاسيوم مع دوا الضغط ممكن يرفع البوتاسيوم لدرجة خطيرة.', 'Potassium supplements with an ACE inhibitor can push potassium dangerously high.', 'ماتاخدش مكمل بوتاسيوم غير بمتابعة الدكتور.', 'Do not take potassium supplements without your doctor following it.', 'BNF'),
  P('lisinopril', 'ibuprofen', 'moderate', 'مضادات الالتهاب بتقلل مفعول دوا الضغط وممكن تأذي الكلى.', 'NSAIDs reduce the blood pressure effect and can harm the kidneys.', 'استخدم الباراسيتامول للوجع واسأل الدكتور.', 'Use paracetamol for pain and ask your doctor.', 'BNF'),
  P('metformin', 'insulin', 'moderate', 'ممكن يحصل هبوط في السكر، خصوصًا مع المجهود أو الأكل القليل.', 'Low blood sugar is possible, especially with activity or little food.', 'تابع السكر بجهاز القياس واعرف علامات الهبوط (رعشة، عرق، دوخة).', 'Check your sugar and know the signs of a hypo (shaking, sweating, dizziness).', 'BNF'),
  P('metformin', 'gliclazide', 'moderate', 'هبوط السكر وارد أكتر مع الاتنين.', 'Low blood sugar is more likely with both.', 'تابع السكر بانتظام.', 'Check your sugar regularly.', 'BNF'),
  P('metformin', 'glimepiride', 'moderate', 'هبوط السكر وارد أكتر مع الاتنين.', 'Low blood sugar is more likely with both.', 'تابع السكر بانتظام.', 'Check your sugar regularly.', 'BNF'),
  P('digoxin', 'amiodarone', 'high', 'الأميودارون بيرفع الديجوكسين في الدم، وممكن يحصل اضطراب في ضربات القلب.', 'Amiodarone raises digoxin levels and can cause rhythm problems.', 'محتاج تخفيض جرعة الديجوكسين ومتابعة مع الدكتور.', 'Needs a lower digoxin dose and follow-up.', 'FDA label'),
  P('digoxin', 'verapamil', 'high', 'ممكن يحصل بطء شديد في ضربات القلب.', 'Can cause a very slow heart rate.', 'اسأل الدكتور قبل ما تاخدهم مع بعض.', 'Ask your doctor before taking them together.', 'FDA label'),
  P('sildenafil', 'isosorbide', 'high', 'هبوط حاد في الضغط ممكن يحصل، وده خطر على الحياة.', 'Severe, life-threatening drop in blood pressure.', 'ممنوع تاخدهم مع بعض خالص.', 'Never take them together.', 'FDA label (contraindicated)'),
  P('sildenafil', 'nitroglycerin', 'high', 'هبوط حاد في الضغط ممكن يحصل.', 'Severe drop in blood pressure.', 'ممنوع تاخدهم مع بعض خالص، حتى لو النيتروجليسرين للحظة.', 'Never take them together, even a single nitroglycerin dose.', 'FDA label (contraindicated)'),
  P('tadalafil', 'isosorbide', 'high', 'هبوط حاد في الضغط.', 'Severe drop in blood pressure.', 'ممنوع تاخدهم مع بعض خالص.', 'Never take them together.', 'FDA label (contraindicated)'),
  P('fluoxetine', 'tramadol', 'high', 'خطر متلازمة السيروتونين ونوبات تشنج.', 'Risk of serotonin syndrome and seizures.', 'اسأل الدكتور عن مسكن تاني.', 'Ask your doctor for a different painkiller.', 'FDA label'),
  P('sertraline', 'tramadol', 'high', 'خطر متلازمة السيروتونين.', 'Serotonin syndrome risk.', 'اسأل الدكتور عن مسكن تاني.', 'Ask your doctor for a different painkiller.', 'FDA label'),
  P('escitalopram', 'tramadol', 'high', 'خطر متلازمة السيروتونين.', 'Serotonin syndrome risk.', 'اسأل الدكتور عن مسكن تاني.', 'Ask your doctor for a different painkiller.', 'FDA label'),
  P('citalopram', 'tramadol', 'high', 'خطر متلازمة السيروتونين.', 'Serotonin syndrome risk.', 'اسأل الدكتور عن مسكن تاني.', 'Ask your doctor for a different painkiller.', 'FDA label'),
  P('paroxetine', 'tramadol', 'high', 'خطر متلازمة السيروتونين.', 'Serotonin syndrome risk.', 'اسأل الدكتور عن مسكن تاني.', 'Ask your doctor for a different painkiller.', 'FDA label'),
  P('phenelzine', 'fluoxetine', 'high', 'تفاعل خطير بين مضادات الاكتئاب (MAOI و SSRI) ممكن يرفع الحرارة والضغط.', 'Dangerous MAOI + SSRI reaction: high fever and blood pressure.', 'ممنوع تاخدهم مع بعض، ومحتاج فترة فاصلة بينهم.', 'Never together; a washout period is needed.', 'FDA label'),
  P('lithium', 'ibuprofen', 'high', 'مضادات الالتهاب بترفع الليثيوم في الدم لدرجة سامة.', 'NSAIDs raise lithium to toxic levels.', 'اسأل الدكتور قبل أي مسكن.', 'Ask your doctor before any painkiller.', 'BNF'),
  P('lithium', 'diclofenac', 'high', 'الليثيوم ممكن يوصل لمستوى سام.', 'Lithium can reach toxic levels.', 'اسأل الدكتور قبل أي مسكن.', 'Ask your doctor before any painkiller.', 'BNF'),
  P('methotrexate', 'aspirin', 'high', 'الأسبرين بيقلل خروج الميثوتريكسات، فتزيد السمية.', 'Aspirin slows methotrexate clearance, raising toxicity.', 'ماتاخدهمش مع بعض غير بمتابعة الدكتور.', 'Not together without your doctor following it.', 'BNF'),
  P('methotrexate', 'ibuprofen', 'high', 'سمية أعلى على الكبد والدم.', 'Higher liver and blood toxicity.', 'ماتاخدهمش مع بعض غير بمتابعة الدكتور.', 'Not together without your doctor following it.', 'BNF'),
  P('allopurinol', 'azathioprine', 'high', 'الألوبيورينول بيرفع مستوى الأزاثيوبرين لدرجة سامة على النخاع.', 'Allopurinol raises azathioprine to marrow-toxic levels.', 'محتاج تخفيض جرعة كبير ومتابعة تحاليل.', 'Needs a big dose reduction and blood tests.', 'FDA label'),
  P('ciprofloxacin', 'tizanidine', 'high', 'السيبروفلوكساسين بيرفع التيزانيدين، وممكن يحصل هبوط ضغط ونعاس شديد.', 'Ciprofloxacin raises tizanidine: severe drowsiness and low blood pressure.', 'ممنوع تاخدهم مع بعض.', 'Do not take them together.', 'FDA label (contraindicated)'),
  P('ciprofloxacin', 'calcium', 'moderate', 'الكالسيوم بيقلل امتصاص المضاد الحيوي، فممكن ما يشتغلش.', 'Calcium blocks absorption of the antibiotic.', 'خد المضاد قبل الكالسيوم بساعتين أو بعدهم بـ6 ساعات.', 'Take the antibiotic 2 hours before or 6 hours after calcium.', 'FDA label'),
  P('ciprofloxacin', 'iron', 'moderate', 'الحديد بيقلل امتصاص المضاد الحيوي.', 'Iron blocks absorption of the antibiotic.', 'خد المضاد قبل الحديد بساعتين أو بعدهم بـ6 ساعات.', 'Take the antibiotic 2 hours before or 6 hours after iron.', 'FDA label'),
  P('doxycycline', 'calcium', 'moderate', 'الكالسيوم بيقلل امتصاص الدوكسيسيكلين.', 'Calcium reduces doxycycline absorption.', 'افصل بينهم ساعتين على الأقل.', 'Separate them by at least 2 hours.', 'FDA label'),
  P('tetracycline', 'iron', 'moderate', 'الحديد بيقلل امتصاص التتراسيكلين.', 'Iron reduces tetracycline absorption.', 'افصل بينهم ساعتين على الأقل.', 'Separate them by at least 2 hours.', 'FDA label'),
  P('levothyroxine', 'calcium', 'moderate', 'الكالسيوم بيقلل امتصاص دوا الغدة، والتحليل بيتحسنش.', 'Calcium reduces levothyroxine absorption.', 'خد دوا الغدة على الريق، وبعديه 4 ساعات على الأقل قبل الكالسيوم.', 'Take thyroid medicine on an empty stomach and wait 4 hours before calcium.', 'FDA label'),
  P('levothyroxine', 'iron', 'moderate', 'الحديد بيقلل امتصاص دوا الغدة.', 'Iron reduces levothyroxine absorption.', 'افصل بينهم 4 ساعات على الأقل.', 'Separate them by at least 4 hours.', 'FDA label'),
  P('bisoprolol', 'verapamil', 'high', 'الاتنين بيبطّوا القلب، وممكن يحصل بطء شديد أو انسداد في القلب.', 'Both slow the heart: severe bradycardia or heart block.', 'اسأل الدكتور قبل ما تاخدهم مع بعض.', 'Ask your doctor before taking them together.', 'BNF'),
  P('atenolol', 'verapamil', 'high', 'بطء شديد في ضربات القلب.', 'Severe slow heart rate.', 'اسأل الدكتور قبل ما تاخدهم مع بعض.', 'Ask your doctor before taking them together.', 'BNF'),
  P('metoprolol', 'diltiazem', 'high', 'بطء شديد في القلب وممكن هبوط في الضغط.', 'Severe bradycardia and low blood pressure.', 'اسأل الدكتور قبل ما تاخدهم مع بعض.', 'Ask your doctor before taking them together.', 'BNF'),
  P('prednisolone', 'ibuprofen', 'moderate', 'خطر قرحة ونزيف في المعدة أعلى.', 'Higher risk of stomach ulcer and bleeding.', 'خد حامي معدة لو الدكتور قال، وقول له لو حصل وجع في المعدة.', 'Ask about a stomach protector and report stomach pain.', 'BNF'),
  P('prednisone', 'diclofenac', 'moderate', 'خطر قرحة المعدة أعلى.', 'Higher ulcer risk.', 'اسأل الدكتور عن حامي معدة.', 'Ask your doctor about a stomach protector.', 'BNF'),
];

// اسم الدوا أو مادته الفعالة → المفتاح في الجدول
export function keyFor(...names) {
  const text = names.filter(Boolean).join(' ').toLowerCase();
  if (!text) return null;
  for (const [key, list] of Object.entries(SYNONYMS)) {
    if (list.some((n) => text.includes(n.toLowerCase()))) return key;
  }
  return null;
}

// يقارن الأدوية المسجلة ببعضها من الجدول المحلي
export function localCheck(meds = []) {
  const items = meds.map((m) => ({
    name: m.name,
    key: keyFor(m.name, m.note, m.scanned?.activeIngredient, m.dosage),
  }));
  const out = [];
  for (let i = 0; i < items.length; i += 1) {
    for (let j = i + 1; j < items.length; j++) {
      const a = items[i], b = items[j];
      if (!a.key || !b.key || a.key === b.key) continue;
      const hit = KNOWN.find((p) => (p.a === a.key && p.b === b.key) || (p.a === b.key && p.b === a.key));
      if (hit) out.push({ ...hit, nameA: a.name, nameB: b.name, from: 'local' });
    }
  }
  return out;
}
