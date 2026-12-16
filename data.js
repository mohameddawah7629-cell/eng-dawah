'use strict';
const BRAND = '𝐸𝑁𝐺.. 𝐷𝐴𝑊𝐴𝐻';
const PLATFORM = 'مهندس ولكن';
const SUBJECTS = [
 ['programming','Structured Programming','البرمجة الهيكلية','code'],
 ['drawing','Engineering Drawing','الرسم الهندسي','ruler'],
 ['mathematics','Mathematics','الرياضيات','math'],
 ['mechanics','Mechanics','الميكانيكا','gear'],
 ['arabic-skills','Arabic Language Skills','المهارات اللغوية العربية','book'],
 ['arabic-literary','Arabic Literary','التذوق الأدبي','book'],
 ['english-a1','English (A1)','الإنجليزية (A1)','book'],
 ['english-a2','English (A2)','الإنجليزية (A2)','book'],
 ['english-b1','English (B1)','الإنجليزية (B1)','book'],
 ['english-b2','English (B2)','الإنجليزية (B2)','book']
].map(([id,en,ar,icon])=>({id,en,ar,icon,folder:en}));
const PDFS = {
 'arabic-skills':[
  [1,'lecture 1 Arabic skils 2026-2027.pdf'],
  [2,'lecture 2 Arabic Skills 2025 2026.pdf'],
  [3,'lecture 3.pdf'],
  [5,'lecture 5 Arabic Skills 2026.pdf'],
  [6,'lecture 6 Arabic Skills 2026.pdf'],
  [7,'lecture   7 arabic  skills 2026-2027.pdf'],
  [8,'lecture   8 arabic  skills 2026-2027.pdf'],
  [9,'lecture   9 arabic  skills 2026-2027.pdf'],
  [null,'أسئلة مساعدة للمراجعة.pdf']
 ],
 'arabic-literary':[
  [1,'المحاضرة الأولى التذوق  الأدبي.pdf'],
  [2,'التذوق الأدبي المحاضرة الثانية.pdf'],
  [3,'التذوق_الأدبي_المحاضرة_الثالثة_2026_2027.pdf'],
  [4,'التذوق_الادبى_المحاضره_الرابعه_2026.pdf'],
  [5,'التذوق_الأدبي_المحاضرة_الخامسة_القصة_القصيرة.pdf'],
  [6,'التذوق الادبى المحاضره السادسه.pdf'],
  [7,'التذوق الادبى المحاضرهالسابعه.pdf'],
  [8,'التذوق_الادبى_المحاضره_الثامنه_2026.pdf'],
  [null,'الموضوع_الرابع_مهارة_التحدث_للجمهور4.pdf'],
  [null,'تدريبات وأسئلة التذوق الأدبي 2026.pdf'],
  [null,'مراجعة.pdf']
 ]
};
const PLANS = [
 {id:'free',ar:'مجاني',en:'Free',price:0},
 {id:'standard',ar:'أساسية',en:'Standard',price:100},
 {id:'plus',ar:'بلس',en:'Plus',price:500}
];
const METHODS = [
 ['wallet','فودافون كاش','Vodafone Cash','phone'],['transfer','إنستا باي','InstaPay','transfer'],['card','بطاقة','Card','card']
];
const ICON = {
 book:'<path d="M12 6a6 6 0 0 0-5-2H3v15h4a6 6 0 0 1 5 2 6 6 0 0 1 5-2h4V4h-4a6 6 0 0 0-5 2v15"/>',
 calendar:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18M7 14h3m4 0h3M7 17h3"/>',
 spark:'<path d="M12 2c1 6 3 8 9 9-6 1-8 3-9 9-1-6-3-8-9-9 6-1 8-3 9-9zm7 13v6m-3-3h6"/>',
 chat:'<path d="M21 11a8 8 0 0 1-8 8H8l-5 2 1-5a8 8 0 1 1 17-5zM7 11h.01m5 0h.01m5 0h.01"/>',
 external:'<path d="M13 4h7v7m0-7-9 9m8 1v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1h5"/>',
 arrow:'<path d="M4 12h15m-6-6 6 6-6 6"/>', back:'<path d="M4 12h15m-6-6 6 6-6 6"/>',
 code:'<path d="m8 6-6 6 6 6m8-12 6 6-6 6m-3-15-2 18"/>',
 ruler:'<path d="M3 20h18L3 3zM7 16h5l-5-5zm10 4v-2m-4 2v-2"/>',
 math:'<path d="M4 5h6M7 2v6m8-3h6M4 15l6 6m0-6-6 6m11-5h6m-6 4h6"/>',
 gear:'<circle cx="12" cy="12" r="4"/><circle cx="12" cy="12" r="8"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1"/>',
 file:'<path d="M14 3H6a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8zm0 0v5h5M8 13h8m-8 4h6"/>',
 folder:'<path d="M3 7a2 2 0 0 1 2-2h4l2 3h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
 phone:'<rect x="7" y="2" width="10" height="20" rx="2"/><path d="M11 18h2"/>',
 transfer:'<path d="M4 7h16m-5-4 5 4-5 4m5 6H4m5-4-5 4 5 4"/>',
 card:'<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 10h18M7 15h4"/>',
 exit:'<path d="M10 4H4v16h6m4-13 5 5-5 5m-5-5h10"/>',
 upload:'<path d="M12 17V4M7 9l5-5 5 5M4 17v4h16v-4"/>',
 send:'<path d="m3 4 18 8-18 8 4-8-4-8zm4 8h14"/>'
};
const WELCOME = ['أهلاً أهلاً بيك في منصة مهندس ولكن.. هنا هتعرف كل حاجة انت عايز تعرفها عن المواد بتاعتك وجدولك ومزاكرتك، ولو عايز تسأل عن حاجة، موجود انت تطلب وتتمنى واحنا علينا تلبيت طلبك. ولو وجهتك اى مشكله او حاجة نزودها فى المنصه متترددش فى انك تبعتلنا على الواتس على 01025956890 … منتا دافع بقااا 🙄🙂', 'Welcome to مهندس ولكن! Here you’ll find your subjects, schedules and study materials. If you have a question, ask us. If you run into a problem or want something added to the platform, message us on WhatsApp at 01025956890 … you paid after all 🙄🙂'];
const FACTS = [
 [/نيوتن|newton|القوة والتسارع|force and acceleration/i,'القانون التاني لنيوتن: محصلة القوى = الكتلة × التسارع. لو قوة محصلة 10 نيوتن أثرت على جسم كتلته 2 كجم، تسارعه 5 م/ث² في اتجاه القوة.','Newton’s second law: net force equals mass times acceleration. A 10 N net force on a 2 kg object gives it an acceleration of 5 m/s² in the direction of the force.'],
 [/المشتق|التفاضل|derivative|differentiat/i,'المشتقة بتقيس معدل تغيّر الدالة عند نقطة. مثلًا مشتقة x² هي 2x، فعند x = 3 ميل المماس بيساوي 6.','A derivative gives the instantaneous rate of change of a function. The derivative of x² is 2x, so the tangent slope at x = 3 is 6.'],
 [/التكامل|integral/i,'التكامل المحدد بيدي المساحة الموقّعة بين منحنى الدالة ومحور السينات على فترة. مثلًا تكامل x من 0 إلى 2 يساوي 2.','A definite integral gives the signed area between a function and the x-axis over an interval. The integral of x from 0 to 2 is 2.'],
 [/فيثاغور|pythagor/i,'في المثلث القائم، مربع طول الوتر يساوي مجموع مربعي طولي الضلعين التانيين. لو الضلعين 3 و4، الوتر 5.','In a right triangle, the square of the hypotenuse equals the sum of the squares of the other two sides. Legs 3 and 4 give a hypotenuse of 5.'],
 [/لولب|الحلقات|التكرار|loops?|while|for loop/i,'حلقة التكرار بتعيد تنفيذ تعليمات. استخدم for لما عدد التكرارات معروف غالبًا، وwhile لما التكرار مرتبط بشرط. لازم الشرط يقدر يبقى خطأ عشان الحلقة تقف.','A loop repeats instructions. Use for when the number of repetitions is usually known, and while when repetition depends on a condition. The condition must be able to become false for the loop to stop.'],
 [/مصفوف|array/i,'المصفوفة مجموعة عناصر نقدر نوصل لها بفهرس. في لغة C أول فهرس هو 0، فالمصفوفة اللي فيها 5 عناصر آخر فهرس صالح فيها هو 4.','An array is an indexed collection of elements. In C the first index is 0, so an array of five elements has 4 as its last valid index.'],
 [/الكتلة والوزن|mass and weight|difference.*weight/i,'الكتلة كمية المادة وبتتقاس بالكيلوجرام. الوزن هو قوة الجاذبية على الجسم، وبيتقاس بالنيوتن. كتلتك ما بتتغيرش على القمر، لكن وزنك بيقل.','Mass is measured in kilograms. Weight is the force of gravity on an object, measured in newtons. On the Moon your mass stays the same, but your weight is lower.'],
 [/قانون أوم|قانون اوم|ohm/i,'قانون أوم: فرق الجهد = التيار × المقاومة. مثال: مقاومة 4 أوم بيمر فيها تيار 2 أمبير، فرق الجهد عليها 8 فولت.','Ohm’s law: voltage equals current times resistance. A 2 A current through a 4 Ω resistor produces an 8 V voltage drop.'],
 [/البناء الضوئي|التمثيل الضوئي|photosynth/i,'في البناء الضوئي، النباتات بتستخدم طاقة الضوء لصنع سكريات من ثاني أكسيد الكربون والماء، وبتطلق الأكسجين.','In photosynthesis, plants use light energy to make sugars from carbon dioxide and water, releasing oxygen.'],
 [/الذرة|atom\b/i,'الذرة بتتكوّن من نواة فيها بروتونات ونيوترونات في الغالب، وحواليها إلكترونات. عدد البروتونات هو اللي بيحدد العنصر.','An atom has a nucleus containing protons and usually neutrons, surrounded by electrons. The number of protons determines the element.'],
 [/السماء زرق|لون السما|sky blue|blue sky/i,'جزيئات الغلاف الجوي بتبعثر الضوء الأزرق أكتر من الضوء الأحمر. عشان كده الضوء اللي جاي لنا من اتجاهات مختلفة في السما بيبان أزرق.','Air molecules scatter blue light more strongly than red light. That makes light arriving from different directions in the sky look blue.'],
 [/الاحتكاك|friction/i,'الاحتكاك قوة بتقاوم الانزلاق النسبي بين سطحين. الاحتكاك الساكن يمنع بداية الانزلاق لحد أقصى، والاحتكاك الحركي بيقاوم الانزلاق بعد ما يبدأ.','Friction opposes relative sliding between surfaces. Static friction prevents sliding up to a limit, while kinetic friction opposes sliding after it starts.'],
 [/المسقط|مساقط|orthographic/i,'في الرسم الهندسي، المساقط بتعرض الجسم من اتجاهات مختلفة زي الأمامي والعلوي والجانبي. كل مسقط بيوضح بعدين، ومع بعض بيوضحوا شكل الجسم.','Orthographic drawing shows an object from several directions, such as front, top and side. Each view shows two dimensions; together they describe its shape.'],
 [/سرعة الضوء|speed of light/i,'سرعة الضوء في الفراغ بالضبط 299,792,458 متر في الثانية. في مواد زي الميه والزجاج، الضوء بينتشر أبطأ.','The speed of light in vacuum is exactly 299,792,458 metres per second. Light propagates more slowly in materials such as water and glass.'],
 [/الكسوف|solar eclipse/i,'كسوف الشمس بيحصل لما القمر يمر بين الأرض والشمس ويحجب جزء أو كل قرص الشمس من أماكن معينة على الأرض.','A solar eclipse occurs when the Moon passes between Earth and the Sun and blocks part or all of the Sun from places on Earth.']
];
