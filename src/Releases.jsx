// إصدارات التطبيق: رقم الإصدار الحالي وقائمة بكل إصدار وتاريخه واللي اتضاف فيه
import { tr } from './i18n.js';
import React from 'react';
import { Tag, Check } from 'lucide-react';
import { Top } from './ui.jsx';

export const VERSION = '2.0';

export const RELEASES = [
  {
    v: '2.0',
    date: '2026-12-28',
    title: ['The big one: chats, the owner dashboard, and three new health tools', 'الإصدار الكبير: الشات، لوحة صاحب التطبيق، وتلات أدوات صحية جديدة'],
    items: [
      ['Chats are rebuilt: a chat row in the main list with the unread count, a list that looks like WhatsApp with the last message and its time, conversation threads with voice messages and groups, and a notification with a tone for every new message', 'الشات اتبنى من جديد: سطر «شات» في القائمة الرئيسية بعدد اللي ماتقراش، وليستة شبه واتساب فيها آخر رسالة ووقتها، ومحادثات فيها رسايل صوتية وجروبات، وإشعار ونغمة مع كل رسالة جديدة'],
      ['The owner dashboard: accounts with last sign-in, last activity and messages, one written rule for what counts as new, active or inactive, a conversation browser that never marks a message as read for the two people, and account suspend and restore', 'لوحة صاحب التطبيق: الحسابات بآخر دخول وآخر نشاط وعدد الرسايل، وقاعدة مكتوبة واحدة معناها جديد ولا نشط ولا مش نشط، ومتصفح محادثات مابيعلمش الرسايل مقروءة على الطرفين، وإيقاف حساب ورجوعه'],
      ['Medicine supply: the app knows how many units are left in the box, how many days that lasts, and warns you on the home screen before it runs out, with one tap to add a new box', 'علبة الدوا: التطبيق عارف كام وحدة باقية وكام يوم تكفي، وبيحذرك في الرئيسية قبل ما تخلص، وبضغطة واحدة تضيف علبة جديدة'],
      ['Weekly summary: one screen with your average pressure and sugar, how many doses you actually took, the symptoms you logged, a plain sentence on what to fix, and saving each week into your account so you can compare', 'ملخص الأسبوع: شاشة واحدة فيها متوسط الضغط والسكر، وكام جرعة خدتها فعلاً، والأعراض اللي سجلتها، وجملة واضحة بتقولك تظبط إيه، وتقدر تحفظ كل أسبوع في حسابك وتقارن'],
      ['Measurement reminders: set a time to measure your pressure, sugar or weight and it rings like a medicine reminder, even with the app closed', 'تذكيرات القياس: حدد وقت لقياس الضغط أو السكر أو الوزن، وهيرن زيه زي تذكير الدوا حتى والتطبيق مقفول'],
      ['Notifications register themselves: after you sign in, the device registers with no button. The first permission is one tap, in the app itself, and if you allow it later it registers on its own', 'الإشعارات بتسجل نفسها: بعد ما تدخل، الجهاز بيتسجل من غير أي زرار. أول إذن بس هو دوسة واحدة جوه التطبيق، ولو سمحت بعدين بيسجل لوحده'],
      ['Your doctor: invite a doctor and choose exactly what they see, they open their own account, every open shows in your change log, and you can stop it at any moment. The shared report also carries their instructions back to you', 'دكتورك: اعمل دعوة واختار بالظبط اللي يشوفه، بيفتح حساب خاص بيه، وكل مرة يفتح سجلك بتتسجل في سجل التغييرات، وتقدر توقفه في أي وقت. والتقرير المشترك بيرجعلك فيه تعليمات الدكتور'],
      ['Fixes all over: one-language error messages instead of English glued to Arabic, no duplicate medicine at the same time, no future dates on past events, the same date format everywhere, labs and reminders in Arabic, a confirmation after import, an add-medicine button where there was a dead end, and the footer on every screen', 'تصليحات في كل حتة: رسايل الخطأ بلغة واحدة بدل إنجليزي ملزوق في عربي، ومفيش دوا مكرر في نفس الميعاد، ومفيش تاريخ مستقبلي لقياس أو موعد فات، وشكل التاريخ واحد في كل الشاشات، والتحاليل والتذكيرات بالعربي، وتأكيد بعد الاستيراد، وزرار إضافة دوا مكان الطريق المسدود، والفوتر في كل شاشة'],
    ],
  },
  {
    v: '1.18',
    date: '2026-12-27',
    title: ['Messages in the main menu, and a notification for every message', 'الرسائل في القائمة الرئيسية، وإشعار على كل رسالة'],
    items: [
      ['The messages entry left Settings: it is now a row in the main list called "شات", right above Settings, with the number of unread messages beside it', 'الرسائل خرجت من الإعدادات: بقت سطر في القائمة الرئيسية اسمه «شات»، فوق الإعدادات على طول، وجنبه عدد الرسائل اللي ماتقرتش'],
      ['Every message raises a notification: the sender\'s name and what they wrote, in a direct chat or in a group, and tapping it opens that conversation', 'كل رسالة بيطلع عليها إشعار: اسم اللي بعت واللي كتبه، في المحادثة الفردية أو الجروب، والضغط عليه بيفتح المحادثة دي'],
      ['While the app is open the message tone plays once when a new message arrives, so you hear it even if you are on another screen', 'والتطبيق مفتوح، نغمة الرسائل بتشتغل مرة واحدة لما رسالة جديدة توصل، فتسمعها حتى لو انت في شاشة تانية'],
    ],
  },
  {
    v: '1.17',
    date: '2026-12-27',
    title: ['A messages system that reads like a chat app', 'نظام رسائل بيتقرا زي أي شات'],
    items: [
      ['The messages list now has a search field, tabs with counts (all, unread, groups), an avatar for each conversation, the last message with who sent it, the time, a green badge for what you have not read, and a tick on your own last message', 'قائمة الرسائل بقى فيها بحث، وتابات بعدّادات (الكل، غير المقروءة، المجموعات)، وصورة لكل محادثة، وآخر رسالة ومين بعتها، والوقت، وشارة خضراء للي ماتقراش، وعلامة على آخر رسالة انت بعتها'],
      ['Inside a conversation: day separators, one tick when your message is sent and two when the other side has read it, voice notes with a play button and their length, and the writing bar fixed at the bottom above the keyboard', 'جوه المحادثة: فاصل بين الأيام، وعلامة واحدة لما رسالتك تتبعت واتنين لما الطرف التاني يقراها، ورسائل صوتية بزرار تشغيل ومدتها، وشريط الكتابة ثابت تحت فوق الكيبورد'],
      ['In the owner dashboard, messages are one clear row that opens a full screen: a searchable list of every conversation and group with the last message, its sender and its time, and tapping one opens the whole conversation in order with the sender and time on every message', 'في لوحة صاحب التطبيق، الرسائل بقت سطر واحد واضح بيفتح شاشة كاملة: قائمة قابلة للبحث لكل محادثة وجروب مع آخر رسالة ومين بعتها ووقتها، والضغط على واحدة بيفتح المحادثة كلها بالترتيب مع اسم صاحب كل رسالة ووقتها'],
      ['The owner can read any conversation without a trace: it never marks the messages read for the two people, never clears their unread badge, and never shows them that he looked', 'صاحب التطبيق يقدر يقرا أي محادثة من غير أثر: مابيعلّمش الرسائل مقروءة عند الطرفين، ومابيمسحش شارة غير المقروء عندهم، ومابيوريهم إنه بص'],
      ['Deleting a message and suspending or restoring an account sit in the conversation header, and every one of those actions is written to the change log', 'مسح رسالة وإيقاف أو رجوع حساب بقوا في رأس المحادثة، وكل واحدة من الإجراءات دي بتتسجل في سجل التغييرات'],
    ],
  },
  {
    v: '1.16',
    date: '2026-12-27',
    title: ['Voice messages, a composer that stays at the bottom, and a real conversation browser for the owner', 'رسائل صوتية، وصندوق الكتابة بيفضل تحت، ومتصفح محادثات حقيقي لصاحب التطبيق'],
    items: [
      ['A mic button in the chat: tap to record, you see the seconds running and can cancel, then send; the message arrives as a voice note with a play button and its length, in direct chats and in groups', 'زرار مايك في المحادثة: دوس تسجل، وتشوف الثواني وهي ماشية وتقدر تلغي، وبعدها تبعت؛ والرسالة بتوصل صوتية بزرار تشغيل ومدتها، في المحادثات الفردية والجروبات'],
      ['Voice notes are stored on the server with the message, capped at two minutes, and only the people in that conversation can play them', 'الرسائل الصوتية بتتحفظ على السيرفر مع الرسالة، بحد أقصى دقيقتين، واللي في المحادثة بس هما اللي يقدروا يشغلوها'],
      ['The writing box is now a bar fixed at the bottom of the screen, with the messages scrolling above it, so it sits right above the keyboard instead of floating in the middle', 'صندوق الكتابة بقى شريط ثابت تحت الشاشة، والرسائل بتتحرك فوقه، فبيقعد فوق الكيبورد على طول بدل ما يطفو في النص'],
      ['In the owner dashboard, messages became a conversation browser: a searchable, filterable list of every conversation and group with the last message and who sent it, and opening one shows a clean chat thread', 'في لوحة صاحب التطبيق، الرسائل بقت متصفح محادثات: قائمة قابلة للبحث والتصفية لكل محادثة وجروب مع آخر رسالة ومين بعتها، ولما تفتح واحدة بتشوف محادثة مرتبة'],
      ['Suspend sits in the conversation header, deleting a message sits on the message itself, and a dot marks a conversation the owner has not opened yet', 'الإيقاف بقى في رأس المحادثة، ومسح الرسالة على الرسالة نفسها، ونقطة بتعلّم المحادثة اللي صاحب التطبيق مفتحهاش لسه'],
    ],
  },
  {
    v: '1.15',
    date: '2026-12-27',
    title: ['Group conversations, and Messages moves under Settings', 'محادثات جماعية، والرسائل بقت تحت الإعدادات'],
    items: [
      ['You can start a group: give it a name, pick two accounts or more, and everyone in it reads and writes in the same conversation', 'تقدر تعمل جروب: اكتب اسمه، واختار حسابين أو أكتر، وكل اللي فيه بيقرا ويكتب في نفس المحادثة'],
      ['Each group shows in your messages list with its name, the last message, who sent it and how many are new to you', 'كل جروب بيظهر في قائمة رسائلك باسمه، وآخر رسالة، ومين بعتها، وعدد الجديد عندك'],
      ['You can leave a group at any time; whoever created it can add or remove members, and the group keeps working for the rest', 'تقدر تخرج من الجروب في أي وقت؛ واللي عمله هو اللي يضيف أو يشيل أعضاء، والجروب بيفضل شغال للباقي'],
      ['Only the people in a group can open it: the server refuses anyone else, and the admin sees every group like every other conversation', 'اللي في الجروب بس هما اللي يقدروا يفتحوه: السيرفر بيرفض أي حد تاني، والمسؤول بيشوف كل الجروبات زي أي محادثة'],
      ['Messages moved under Settings: one row there opens your messages and groups with the unread number beside it', 'الرسائل انتقلت تحت الإعدادات: سطر واحد هناك بيفتح رسائلك ومجموعاتك ورقم غير المقروء جنبه'],
    ],
  },
  {
    v: '1.14',
    date: '2026-12-27',
    title: ['Messages from the app owner, inside the app', 'رسائل من صاحب التطبيق، جوه التطبيق'],
    items: [
      ['A messages section in the admin dashboard lists every account in the app, whatever its role, with its last message, the time and how many are new', 'قسم رسائل في لوحة المسؤول بيعرض كل حساب في التطبيق، أياً كان نوعه، مع آخر رسالة ووقتها وعدد الجديد'],
      ['Opening an account shows the whole conversation with it, and you can reply from there; the account gets it inside the app, never by email', 'لما تفتح حساب بتشوف المحادثة كلها معاه، وتقدر ترد من هناك؛ والحساب بيوصله جوه التطبيق، مش على الإيميل'],
      ['Every account has its own private thread with the app owner and can reply from the Messages screen in its profile; no account can read another one\'s thread', 'كل حساب ليه خيطه الخاص مع صاحب التطبيق ويقدر يرد من شاشة الرسائل في ملفه؛ ومفيش حساب يقدر يقرا خيط حساب تاني'],
      ['Messages are stored with their time and read state, and every message is recorded in the change log of the account it belongs to', 'الرسائل محفوظة بوقتها وحالة القراءة، وكل رسالة بتتسجل في سجل التغييرات بتاع الحساب اللي ليها'],
      ['A new message sends a phone notification to the account it is for, and a reply notifies the app owner, so nothing waits unseen', 'الرسالة الجديدة بتبعت إشعار على الموبايل للحساب اللي ليها، والرد بينبّه صاحب التطبيق، فمفيش حاجة بتستنى من غير ما حد يشوفها'],
    ],
  },
  {
    v: '1.13',
    date: '2026-12-27',
    title: ['Dose reminders that reach you, and a sound you picked', 'تنبيهات الجرعات بتوصلك، وصوت من اختيارك'],
    items: [
      ['The dose reminder now has its own chime, shipped with the app: it plays once when a dose reminder actually fires, at a fixed sensible volume, and never on ordinary buttons', 'تنبيه الجرعة بقى ليه صوت خاص بيه جوه التطبيق: بيشتغل مرة واحدة لما تنبيه جرعة يطلع فعلاً، بمستوى صوت ثابت ومعقول، ومابيشتغلش على أي زرار عادي'],
      ['The app checks your doses the moment you open it, so a dose that passed while the app was closed is not lost even if the scheduled check was late', 'التطبيق بيفحص جرعاتك أول ما تفتحه، فالجرعة اللي فاتت والتطبيق مقفول مابتضيعش حتى لو الفحص المجدول اتأخر'],
      ['Settings now tells you the truth about this device: whether the server actually has its reminder registration, not just whether the browser does', 'الإعدادات بقت تقولك الحقيقة عن الجهاز ده: هل السيرفر عنده تسجيل التنبيهات فعلاً، مش بس المتصفح'],
      ['The Android notification is a real one: own channel, vibration, not silent, and it stays on screen until you deal with it', 'الإشعار على أندرويد بقى إشعار حقيقي: قناته، واهتزاز، ومش ساكت، وبيقعد على الشاشة لحد ما تتعامل معاه'],
    ],
  },
  {
    v: '1.12',
    date: '2026-12-27',
    title: ['Change the email on your account, and stay signed in', 'غيّر إيميل حسابك، وتفضل داخل زي ما انت'],
    items: [
      ['From Settings you can change the email your account uses: type the new address and your password, and it is done', 'من الإعدادات تقدر تغيّر الإيميل اللي حسابك عليه: اكتب الإيميل الجديد والباسورد بتاعك وخلاص'],
      ['The old address stops working for signing in straight away, the new one works everywhere: signing in, the doctor view and the app reaching you', 'الإيميل القديم مابقاش ينفع للدخول فورًا، والجديد شغال في كل حاجة: الدخول، وعرض الدكتور، ووصول التطبيق ليك'],
      ['You stay signed in on this device after the change, so nothing closes under you in the middle of your work', 'بتفضل داخل على الجهاز ده بعد التغيير، فمفيش حاجة بتتقفل في نص شغلك'],
      ['An address already used by another account is refused, and so is your current address, so two accounts can never share one email', 'أي إيميل مستخدم في حساب تاني بيترفض، وكذلك إيميلك الحالي، فمستحيل حسابين يبقوا على نفس الإيميل'],
    ],
  },
  {
    v: '1.11',
    date: '2026-12-27',
    title: ['Delete your account yourself, from Settings', 'امسح حسابك بنفسك من الإعدادات'],
    items: [
      ['A "Delete my account" button in Settings: it asks for your password and one confirmation, then removes the account and everything in it - records, family profiles, doctor consents, reminders, sessions and the change log', 'زرار «امسح حسابي» في الإعدادات: بيطلب باسوردك وتأكيد واحد، وبعدها بيمسح الحساب وكل اللي فيه - السجلات وملفات العيلة وموافقات الدكاترة والتنبيهات والجلسات وسجل التغييرات'],
      ['Nothing of it stays on the phone either: the copy on the device is cleared and the app goes back to the sign-in screen', 'ومفيش حاجة بتفضل على الموبايل كمان: النسخة اللي على الجهاز بتتمسح والتطبيق بيرجع لشاشة الدخول'],
      ['A doctor account can delete itself the same way, and a deleted doctor account loses access to every patient record immediately', 'حساب الدكتور يقدر يمسح نفسه بنفس الطريقة، وحساب الدكتور الممسوح بيفقد الوصول لكل سجلات المرضى فورًا'],
    ],
  },
  {
    v: '1.10',
    date: '2026-12-27',
    title: ['The AI reads only for signed-in accounts, and the security paper is honest again', 'الذكاء الاصطناعي للحسابات اللي داخلة بس، وورقة الأمان اتصلحت'],
    items: [
      ['The assistant, the medicine reader and the interaction check now answer only for an account that is signed in: anyone who has the link without an account gets nothing back', 'المساعد وقارئ الدوا وفحص التداخل مابقوش يردّوا غير لحساب داخل: أي حد معاه اللينك من غير حساب مابياخدش أي حاجة'],
      ['The daily AI limit is counted on the account itself from the session, not on a value the browser sends, so nobody can spend another account\'s allowance', 'الحد اليومي للذكاء الاصطناعي بيتحسب على الحساب نفسه من الجلسة، مش على قيمة بتبعتها الواجهة، فمحدش يقدر يصرف رصيد حساب تاني'],
      ['The security paper in the repository said the medical data was stored unencrypted and that background reminders were not built; both shipped in 1.7, and the paper now says so', 'ورقة الأمان في المستودع كانت بتقول إن البيانات الطبية مش مشفرة وإن إشعارات الخلفية مش متعملة، والاتنين اتعملوا في 1.7، والورقة بقت مكتوبة صح'],
      ['Every stage-one to stage-three screen was checked again on the live site with a real account: twenty kinds of record written to the account and read back unchanged, with the change log recording the save', 'كل شاشات المرحلة الأولى والتانية والتالتة اتجربت تاني على الموقع الحي بحساب حقيقي: عشرين نوع بيانات اتكتبوا في الحساب واتقروا زي ما هما، وسجل التغييرات سجّل الحفظ'],
    ],
  },
  {
    v: '1.9',
    date: '2026-12-26',
    title: ['A health library in Arabic, with its source named', 'مكتبة صحة بالعربي، ومصدرها مكتوب'],
    items: [
      ['A health library inside the app: blood pressure, diabetes, weight, depression, asthma and anaemia, written in plain Arabic from the World Health Organization\'s own Arabic fact sheets', 'مكتبة صحة جوه التطبيق: الضغط والسكري والوزن والاكتئاب والربو وفقر الدم، مكتوبة بعربي بسيط من صفحات منظمة الصحة العالمية بالعربي'],
      ['Every topic says where it came from, links to the WHO page it was summarised from, and names the licence, and the whole library opens without internet', 'كل موضوع مكتوب فيه مصدره، وفيه لينك صفحة منظمة الصحة العالمية اللي اتلخّص منها، والرخصة مذكورة، والمكتبة كلها بتفتح من غير إنترنت'],
      ['Search by word (ضغط، سكر، وزن…) and a plain note on every topic that this is general information, not a diagnosis or a prescription', 'بحث بالكلمة (ضغط، سكر، وزن…) وتنبيه في كل موضوع إن دي معلومات عامة مش تشخيص ولا وصفة'],
    ],
  },
  {
    v: '1.8',
    date: '2026-12-26',
    title: ['Phase 3 finished: the owner dashboard, and every screen checked with real data', 'المرحلة الثالثة خلصت: لوحة صاحب التطبيق، وكل شاشة اتجربت ببيانات حقيقية'],
    items: [
      ['The owner dashboard: running numbers, accounts and doctor consents, with masked emails and no health record ever opened, switched on once by code or by the owner email on the server', 'لوحة صاحب التطبيق: أرقام التشغيل والحسابات وموافقات الدكاترة، بإيميلات متخفي جزء منها ومن غير ما تفتح أي سجل صحي، وتتفعّل مرة واحدة بكود أو بإيميل صاحب التطبيق على السيرفر'],
      ['The owner can delete a test account from the dashboard, with its data and its doctor consents, in two taps', 'صاحب التطبيق يقدر يمسح حساب تجربة من اللوحة بضغطتين، مع بياناته وموافقات الدكاترة بتاعته'],
      ['Family profiles, vaccines, lifestyle and the daily check-in were all re-checked on the live site and save to the account', 'ملفات أفراد العيلة والتطعيمات ونمط الحياة وتسجيل اليوم اتعادوا على الموقع الحي وكلهم بيتحفظوا في الحساب'],
      ['The daily check-in now saves to the account instead of the phone only, and two quick taps no longer overwrite each other', 'تسجيل اليوم بقى بيتحفظ في الحساب مش على الموبايل بس، ودوستين ورا بعض مابيمسحوش بعض'],
      ['The drug interaction check can no longer spin forever: it stops at a fixed limit and keeps the built-in rules when the AI service fails', 'فحص تداخل الأدوية مابقاش يلف من غير نهاية: بيقف عند حد ثابت وبيحتفظ بالقواعد المدمجة لو خدمة الذكاء الاصطناعي وقعت'],
    ],
  },
  {
    v: '1.7',
    date: '2026-12-26',
    title: ['Phase 4: alerts that arrive with the app closed, and encrypted storage', 'المرحلة الرابعة: تنبيهات بتوصل والتطبيق مقفول، وبيانات مشفرة'],
    items: [
      ['Real background push: the phone rings at the dose time and every 30 minutes after, with the app closed, from a check that runs every 5 minutes on the server', 'إشعارات حقيقية في الخلفية: الموبايل بيرن في ميعاد الجرعة وكل نص ساعة بعدها والتطبيق مقفول، من فحص بيشتغل كل ٥ دقايق على السيرفر'],
      ['A switch in Settings turns background reminders on for this device, and "I took it" on the notification opens the medicine', 'زرار في الإعدادات بيشغّل تنبيهات الخلفية للجهاز ده، و«خدتها» في الإشعار بيفتح الدوا'],
      ['Account data is encrypted on the server (AES-256-GCM) and this is on now: a copy of the database alone does not open any record', 'بيانات الحساب متشفرة على السيرفر (AES-256-GCM) والتشفير شغال خلاص: نسخة من قاعدة البيانات لوحدها مابتفتحش أي سجل'],
    ],
  },
  {
    v: '1.6',
    date: '2026-12-26',
    title: ['Phase 3: readings from your own device', 'المرحلة الثالثة: قراءات من جهازك'],
    items: [
      ['Import from a watch, a blood-pressure cuff or a health app: open the CSV or JSON export, or paste the rows, and see exactly what was read before anything is saved', 'استيراد من ساعة أو جهاز ضغط أو تطبيق صحي: افتح ملف CSV أو JSON، أو الزق السطور، وشوف اللي اتقرا بالظبط قبل أي حفظ'],
      ['It understands date + type + value, or date with systolic and diastolic, and sorts them into pressure, sugar, temperature, pulse, oxygen, breathing, weight and steps', 'بيفهم التاريخ والنوع والقيمة، أو التاريخ مع الانقباضي والانبساطي، وبيوزعهم على الضغط والسكر والحرارة والنبض والأكسجين والتنفس والوزن والخطوات'],
      ['Duplicates are skipped, and imported readings appear on the trends board with the rest', 'التكرار بيتخطى، والقراءات المستوردة بتظهر على لوحة التغيرات مع الباقي'],
    ],
  },
  {
    v: '1.5',
    date: '2026-12-26',
    title: ['Phase 3: the medicine reader knows Egyptian medicines', 'المرحلة الثالثة: قارئ الدوا بقى يعرف الأدوية المصرية'],
    items: [
      ['An Egyptian drug database inside the app: 25,000 medicines registered in Egypt with Arabic and English names, the active ingredient, the manufacturer, the form and the price', 'قاعدة أدوية مصرية جوه التطبيق: ٢٥ ألف دواء مسجل في مصر بأسمائه العربي والإنجليزي والمادة الفعالة والشركة والشكل والسعر'],
      ['The reader now matches the box against that database first, so Egyptian brands are recognised even when the AI service is down or its quota is spent', 'القارئ بقى يطابق العلبة على القاعدة دي الأول، فالأسماء المصرية بتتعرف حتى لو خدمة الذكاء الاصطناعي واقفة أو حدها خلص'],
      ['Name search works without any AI: type the name in Arabic or English and pick the medicine from the database, and the form fills itself', 'البحث بالاسم شغال من غير أي ذكاء اصطناعي: اكتب الاسم بالعربي أو الإنجليزي واختار الدوا من القاعدة، والبيانات بتتملى لوحدها'],
      ['The 20-a-day AI cap is gone: no daily limit inside the app any more', 'حد الـ ٢٠ طلب في اليوم اتشال: مفيش حد يومي جوه التطبيق خلاص'],
    ],
  },
  {
    v: '1.4',
    date: '2026-12-26',
    title: ['Phase 3: your password and getting back in', 'المرحلة الثالثة: باسوردك والرجوع لحسابك'],
    items: [
      ['Change your password from inside the account, and every other device signed in to it is signed out', 'غيّر باسوردك من جوه الحساب، وأي جهاز تاني داخل عليه بيتسجل خروجه'],
      ['8 recovery codes made with the account and shown once: if you forget the password, one code sets a new one without waiting for anyone', '٨ كودات استرجاع بتتعمل مع الحساب وبتظهر مرة واحدة: لو نسيت الباسورد، كود واحد بيعمل واحد جديد من غير ما تستنى حد'],
      ['Each code works once and only its hash is stored, and you can make a fresh set from Settings with your current password', 'كل كود بيشتغل مرة واحدة وبيتخزن هاشه بس، وتقدر تعمل مجموعة جديدة من الإعدادات بباسوردك الحالي'],
      ['Overdue doses: a red card on the home screen lists every dose that passed its time and was not taken, with one tap to mark it taken', 'الجرعات المتأخرة: كارت أحمر في الرئيسية بيعرض كل جرعة فات ميعادها وماخدتهاش، وبضغطة واحدة تعلّمها اتاخدت'],
      ['Device notifications: one at the dose time, then an overdue reminder every 30 minutes until you mark it taken, with a "I took it" button on the notification itself', 'إشعارات على الجهاز: واحد في ميعاد الجرعة، وبعده تنبيه متأخر كل نص ساعة لحد ما تعلّمها اتاخدت، ومعاه زرار «خدتها» في الإشعار نفسه'],
    ],
  },
  {
    v: '1.3',
    date: '2026-12-26',
    title: ['Phase 3: doctor accounts, the owner dashboard and the change log', 'المرحلة الثالثة: حسابات الدكاترة ولوحة صاحب التطبيق وسجل التغييرات'],
    items: [
      ['Doctor accounts by your invitation: you write the doctor\'s email, tick exactly what they may see, choose how long, and they create their own account from a one-time link', 'حسابات دكاترة بدعوتك: تكتب إيميل الدكتور، وتعلّم بالظبط اللي يشوفه، وتحدد المدة، وهو بيعمل حسابه من رابط مرة واحدة'],
      ['A doctor dashboard that reads only what each patient allowed, cut on the server so nothing else ever reaches the doctor, with a note the patient sees in the app', 'داشبورد للدكتور بيقرا اللي كل مريض سمح بيه بس، ومقطوع على السيرفر فمفيش حاجة تانية بتوصل للدكتور، ومعاه ملاحظة المريض بيشوفها في التطبيق'],
      ['Every consent is revocable in one tap, and the patient can change what the doctor sees or the period at any moment', 'كل موافقة بتتلغي بضغطة، والمريض يقدر يغيّر اللي الدكتور بيشوفه أو المدة في أي وقت'],
      ['A change log on the account: sign-ins, saves, doctor invitations, every time a doctor opens the record, and every time access is granted or stopped', 'سجل تغييرات على الحساب: الدخول والحفظ ودعوات الدكاترة، وكل مرة دكتور يفتح السجل، وكل مرة وصول بيتعمله منح أو إيقاف'],
      ['An owner dashboard for the app account only, switched on with a one-time code: running numbers, accounts and consents, and it never opens a health record', 'لوحة لصاحب التطبيق بس، بتتفعّل بكود مرة واحدة: أرقام التشغيل والحسابات والموافقات، ومابتفتحش أي سجل صحي'],
    ],
  },
  {
    v: '1.2',
    date: '2026-12-26',
    title: ['Phase 2: assistant, scanning, interactions and your doctor', 'المرحلة الثانية: المساعد والمسح والتفاعلات والدكتور'],
    items: [
      ['AI assistant inside the app: ask about your own record in Egyptian Arabic, with a daily limit and an emergency route to 123', 'مساعد ذكي جوه التطبيق: اسأل عن سجلك بالمصري، بحد يومي وتحويل للطوارئ ١٢٣ في الحالات الخطرة'],
      ['Medicine scanner: photograph the box and it reads the name, active ingredient, strength, form, manufacturer and barcode, and nothing is saved until you confirm or correct it', 'مسح علبة الدوا: صوّر العلبة وهي بتقرا الاسم والمادة الفعالة والتركيز والشكل والشركة والباركود، ومفيش حاجة بتتحفظ غير لما تأكد أو تصحح'],
      ['Drug interaction checker: compares your medicines with each other, shows severity with the source, warns on the medicines screen when a dangerous pair exists, and points you to the doctor or pharmacist', 'فحص تفاعل الأدوية: بيقارن أدويتك ببعض، وبيوضح الخطورة والمصدر، وبيحذرك على شاشة الأدوية لو فيه تفاعل خطر، وبيوجهك للدكتور أو الصيدلي'],
      ['Doctor communication: a private link with a read-only copy of your report and medicines, your doctor opens it without an account and writes instructions that come back to you, with a log of every share and a stop button', 'التواصل مع الدكتور: رابط خاص فيه نسخة للقراءة بس من تقريرك وأدويتك، الدكتور يفتحه من غير حساب ويكتب تعليمات ترجع لك، مع سجل بكل مشاركة وزرار إيقاف'],
      ['Daily health journey: your day in order (doses, plan, readings, symptoms, appointments), a daily check-in for mood, energy and sleep, a streak and the last 7 days', 'الرحلة اليومية: يومك بالترتيب (جرعات وخطة وقياسات وأعراض ومواعيد)، وتسجيل يومي للمزاج والطاقة والنوم، وسلسلة أيام وآخر ٧ أيام'],
    ],
  },
  {
    v: '1.1',
    date: '2026-12-26',
    title: ['Phase 1: your record, reports and medicines', 'المرحلة الأولى: سجلك وتقاريرك وأدويتك'],
    items: [
      ['Daily symptoms: severity 0-10, where it hurts on a body map, start time, duration, notes, a photo and a voice note, with a 14-day chart', 'الأعراض اليومية: الشدة من ٠ لـ ١٠، ومكان الألم على رسم الجسم، ووقت البداية والمدة والملاحظات وصورة وتسجيل صوتي، مع رسم لآخر ١٤ يوم'],
      ['Health report: one report across the whole record, last 7/30/90 days or a custom period, saved as PDF for the doctor', 'التقرير الصحي: تقرير واحد من كل السجل، آخر ٧ أو ٣٠ أو ٩٠ يوم أو فترة محددة، ويتحفظ PDF للدكتور'],
      ['Labs and imaging: results with the lab reference range, out-of-range flags, comparison with the previous result, a trend line, and the result photo or PDF', 'التحاليل والأشعة: النتائج بالمعدل المرجعي، وتمييز اللي خارج المعدل، ومقارنة بالنتيجة السابقة، ورسم للتطور، وصورة أو PDF للنتيجة'],
      ['Medication adherence: taken, snoozed or skipped with the real time, skip reasons, missed doses, weekly and monthly percentages and a warning when doses keep getting missed', 'الالتزام بالأدوية: اتاخد أو اتأجل أو ماخدتهاش بالوقت الحقيقي، وأسباب الفوات، والجرعات الفايتة، ونسبة أسبوعية وشهرية، وتنبيه لما الجرعات تتفوت'],
      ['Personal care plan: measurements, lab tests, medicines, follow-up visits and health goals with a due date and repeat, marked done or pending, shown on the daily view and in the health report', 'خطة الرعاية الشخصية: قياسات وتحاليل وأدوية وزيارات متابعة وأهداف صحية بتاريخ استحقاق وتكرار، بتتعلم اتعملت أو فاضلة، وبتظهر في نظرة اليوم وفي التقرير الصحي'],
    ],
  },
  {
    v: '1.0',
    date: '2026-12-26',
    title: ['Accounts', 'الحسابات'],
    items: [
      ['Real sign up and login with a hashed password and a 30-day session', 'تسجيل حساب ودخول حقيقي بكلمة سر مشفرة وجلسة ٣٠ يوم'],
      ['Records saved in the account, so they come back on any phone or browser', 'البيانات محفوظة في الحساب، فبترجع على أي موبايل أو متصفح'],
      ['Records already on a device are moved into the new account', 'بيانات الجهاز القديمة بتتنقل للحساب الجديد'],
    ],
  },
];

export default function Releases({ onBack }) {
  return (
    <div className="pb-10">
      <Top title="What's new" onBack={onBack} />
      <div className="px-5 space-y-3">
        <div className="rounded-2xl bg-gradient-to-br from-teal-600 to-blue-800 p-5 text-white shadow-sm">
          <p className="flex items-center gap-2 text-sm opacity-90"><Tag className="w-4 h-4" /> {tr('Current version', 'الإصدار الحالي')}</p>
          <p className="mt-1 text-3xl font-bold">{VERSION}</p>
          <p className="mt-1 text-xs opacity-90">{tr('CareMate grows in versions. Every release is listed below with its date and what it added.', 'CareMate بيكبر بإصدارات. كل إصدار متسجل تحت بتاريخه واللي اتضاف فيه.')}</p>
        </div>
        {RELEASES.map((r) => (
          <div key={r.v} className="rounded-2xl bg-white p-4 shadow-sm">
            <div className="flex items-center justify-between">
              <p className="font-semibold text-slate-800">{tr(...r.title)}</p>
              <span className="rounded-full bg-teal-50 px-2 py-0.5 text-xs font-bold text-teal-700">{r.v}</span>
            </div>
            <p className="text-xs text-slate-500">{r.date}</p>
            <ul className="mt-2 space-y-1">
              {r.items.map((it, i) => (
                <li key={i} className="flex gap-2 text-sm text-slate-700"><Check className="mt-0.5 w-3.5 h-3.5 shrink-0 text-teal-600" /> <span dir="auto">{tr(...it)}</span></li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
}
