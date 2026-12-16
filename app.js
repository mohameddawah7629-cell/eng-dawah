'use strict';
const app = document.querySelector('#app');
const language = document.querySelector('#language');
const signout = document.querySelector('#signout');
const disk = 'dawah-v1/';
function read(key,fallback,session=false){try{return JSON.parse((session?sessionStorage:localStorage).getItem(disk+key))??fallback}catch{return fallback}}
function save(key,v,session=false){try{(session?sessionStorage:localStorage).setItem(disk+key,JSON.stringify(v));return true}catch{return false}}
let lang=read('lang','ar'), user=read('user',null), pending=null, verifyCode='', verified=false, planID='', methodID='', ownerOpen=false, ownerTab='lectures', ownerSubject='', ownerMsg='', askLog=[];
const txt=(ar,en)=>lang==='en'?en:ar;
const safe=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const digits=v=>String(v).replace(/[٠-٩]/g,c=>String(c.charCodeAt(0)-1632)).replace(/[۰-۹]/g,c=>String(c.charCodeAt(0)-1776));
const num=v=>new Intl.NumberFormat(lang==='ar'?'ar-EG':'en-GB').format(v);
const name=x=>x[lang];
const icon=(id,cl='')=>`<svg aria-hidden="true" class="${cl}" viewBox="0 0 24 24">${ICON[id]??ICON.book}</svg>`;
const glyph=id=>`<span class="glyph">${icon(id)}</span>`;
const watermark=`<span class="water identity" aria-hidden="true" dir="ltr">${BRAND}</span>`;
const art=cl=>`<svg class="${cl}" aria-hidden="true" viewBox="0 0 460 250"><g fill="none" stroke="currentColor" stroke-width="1"><path d="M8 208h444M237 19v216M59 208l179-170 177 170H59zm71-57h214m-173-40h133m-100-32h70M98 208l139-132 138 132m-221 0 83-79 84 79"/><path opacity=".44" stroke-dasharray="4 6" d="M62 34h353v174H62zM62 34l353 174m0-174L62 208M25 228h420M237 18h191v211"/><circle cx="237" cy="147" r="83" opacity=".52"/><circle cx="237" cy="147" r="47" opacity=".54"/><circle cx="237" cy="38" r="5"/><circle cx="59" cy="208" r="4"/><circle cx="415" cy="208" r="4"/></g></svg>`;
const tag=t=>`<span class="tag">${safe(t)}</span>`;
const kicker=t=>`<span class="kicker">${safe(t)}</span>`;
const notice=t=>`<p class="notice">${safe(t)}</p>`;
const primary=(text,extra='')=>`<button class="btn" ${extra}>${safe(text)}</button>`;
const back=(to,text)=>`<a class="back" href="#${to}">${icon('back')}${safe(text)}</a>`;
const trail=(to,text)=>`<nav class="page-trail" aria-label="${txt('مسار الصفحة','Page navigation')}">${back(to,text)}</nav>`;
const homeTrail=()=>trail('home',txt('الرئيسية','Home'));
const head=(k,h,p='',minor=false)=>`<header class="heading ${minor?'minor':''}">${kicker(k)}<h1>${safe(h)}</h1>${p?`<p class="lead">${safe(p)}</p>`:''}</header>`;
const page=(content,cls='',inner='')=>`<section class="page ${cls}">${cls.includes('entry')?`<span class="water ar" aria-hidden="true" lang="ar">${PLATFORM}</span>`:''}${watermark}<div class="content ${inner}">${content}</div></section>`;
const empty=(title,why,i='folder')=>`<div class="empty card">${glyph(i)}<h2>${safe(title)}</h2><p class="muted">${safe(why)}</p></div>`;
const field=(id,label,type='text',attr='',value='')=>`<div class="field"><label for="${id}">${safe(label)}</label><input id="${id}" name="${id}" type="${type}" ${attr} ${type==='file'?'':`value="${safe(value)}"`} aria-describedby="${id}-error"><span class="field-error" id="${id}-error" aria-live="polite"></span></div>`;
const pdfPicker=()=>`<div class="field"><label for="pdf-file">${txt('ملف المحاضرة','Lecture file')}</label><div class="file-select"><input id="pdf-file" name="pdf-file" type="file" accept="application/pdf,.pdf" aria-describedby="pdf-file-name pdf-file-error"><label class="file-pick" for="pdf-file">${icon('upload')}${txt('اختار ملف PDF','Choose a PDF file')}</label><bdi class="fine" id="pdf-file-name">${txt('مفيش ملف متحدد','No file selected')}</bdi></div><span class="field-error" id="pdf-file-error" aria-live="polite"></span></div>`;
const steps=at=>`<div class="steps">${[txt('التسجيل','Registration'),txt('تأكيد الإيميل','Verify email'),txt('الباقة','Plan')].map((s,i)=>`<span class="step ${i===at?'current':''}" ${i===at?'aria-current="step"':''}><b>${i+1}</b>${s}</span>`).join('')}</div>`;
const settings=()=>read('settings',{schedule:true,assistant:true,chat:true});
const subjects=()=>read('subjects',SUBJECTS);
const plans=()=>read('plans',PLANS);
const registrations=()=>read('members',[]);
const fileURL=(dir,file)=>`files/${encodeURIComponent(dir)}/${encodeURIComponent(file)}`;
const fileKey=(id,file)=>`${id}:${file}`;
function fileList(s){
 const removed=read('removed',[]);
 return [...(PDFS[s.id]??[]).map(([order,title])=>({order,title,key:fileKey(s.id,title),url:fileURL(s.folder,title)})),...read('uploads',[]).filter(x=>x.subject===s.id)]
  .filter(x=>!removed.includes(x.key)).sort((a,b)=>(a.order??Infinity)-(b.order??Infinity));
}
function pwHash(t){let h=5381;for(let i=0;i<t.length;i++)h=((h<<5)+h+t.charCodeAt(i))>>>0;return 'h'+h.toString(36)}
function newCode(){return String(100000+crypto.getRandomValues(new Uint32Array(1))[0]%900000)}
function nav(to){if(location.hash==='#'+to) render(true);else location.hash=to}
function displayRoute(){
 const h=location.hash.slice(1);
 if(h==='owner') return 'owner';
 if(!user){if(h==='verify'&&pending&&!verified)return h;if(h==='plans'&&pending&&verified)return h;if(h==='signin')return 'signin';return 'register'}
 if(h==='welcome'||h==='home'||h==='subjects'||h.startsWith('subject/')||['schedule','assistant','chat'].includes(h))return h;
 return user.welcomed?'home':'welcome';
}
function reg(){return page(`<div class="entry-text">${kicker(txt('منصة المحاضرات','Lecture platform'))}<h1 lang="ar">${PLATFORM}</h1><p class="lead">${txt('موادك ومحاضراتك في مكان واحد. سجّل وابدأ من الباقة المجانية، أو جرّب باقة تانية.','Your subjects and lectures in one place. Start on the free plan or try another one.')}</p>${art('entry-art')}</div><div class="form-card">${steps(0)}<h2>${txt('اعمل حساب','Create an account')}</h2><p class="fine">${txt('نسخة تجريبية. استخدم بيانات وباسورد للتجربة بس.','Demo only. Use sample details and a test password.')}</p><form class="form-grid" data-form="register" novalidate>${field('full-name',txt('الاسم','Name'),'text','autocomplete="off" maxlength="70"',pending?.fullName)}${field('email',txt('الإيميل','Email'),'email','dir="ltr" autocomplete="off" maxlength="150"',pending?.email)}${field('phone',txt('رقم التليفون','Phone number'),'tel','dir="ltr" autocomplete="off" maxlength="24"',pending?.phone)}${field('password',txt('الباسورد','Password'),'password','autocomplete="new-password" maxlength="128"')}${field('confirm',txt('تأكيد الباسورد','Confirm password'),'password','autocomplete="new-password" maxlength="128"')}${primary(txt('كمّل التسجيل','Continue registration'),'type="submit"')}</form><p class="fine" style="margin-top:10px">${txt('عندك حساب بالفعل؟','Already have an account?')} <a href="#signin">${txt('سجّل دخول','Sign in')}</a></p></div>`,'entry warm','entry-grid')}
function signin(){return page(`<div class="entry-text">${kicker(txt('منصة المحاضرات','Lecture platform'))}<h1 lang="ar">${PLATFORM}</h1><p class="lead">${txt('ادخل بحسابك اللي عملته قبل كده.','Sign in with the account you already made.')}</p></div><div class="form-card"><h2>${txt('تسجيل الدخول','Sign in')}</h2><form class="form-grid" data-form="signin" novalidate>${field('email',txt('الإيميل','Email'),'email','dir="ltr" autocomplete="username" maxlength="150"')}${field('password',txt('الباسورد','Password'),'password','autocomplete="current-password" maxlength="128"')}${primary(txt('ادخل','Sign in'),'type="submit"')}</form><p class="fine" style="margin-top:10px">${txt('لسه معندكش حساب؟','No account yet?')} <a href="#register">${txt('اعمل حساب','Create one')}</a></p></div>`,'entry warm signin','entry-grid')}
function verify(){return page(`${trail('register',txt('التسجيل','Registration'))}${steps(1)}${head(txt('خطوة ٢','Step 2'),txt('أكّد الإيميل','Verify your email'),'',true)}<div class="form-card"><p class="fine"><bdi>${safe(pending.email)}</bdi></p><form data-form="verify" class="form-grid" novalidate>${field('verify-code',txt('الكود من ٦ أرقام','Six-digit code'),'text','inputmode="numeric" dir="ltr" autocomplete="off" maxlength="6"')}${primary(txt('تأكيد الإيميل','Verify email'),'type="submit"')}</form><p class="notice">${txt('مفيش إيميل اتبعت. كود التجربة:','No email was sent. Demo code:')} <bdi class="code" id="demo-code">${verifyCode}</bdi></p><div class="form-actions"><button class="btn secondary" data-action="resend">${txt('طلّع كود جديد','Generate a new code')}</button></div></div>`,'warm','narrow')}
function pricing(){
 const active=plans().filter(p=>p.enabled!==false);
 const selected=active.find(p=>p.id===planID&&p.price>0);
 return page(`${steps(2)}${head(txt('خطوة ٣','Step 3'),txt('اختار باقتك','Choose your plan'),txt('المجاني بيدخّلك على طول. الدفع هنا تجربة ومش هيخصم أي فلوس.','Free takes you straight in. Paid plans are simulated and nothing will be charged.'))}<div class="grid plans">${active.map(p=>`<article class="plan card ${selected===p?'is-selected':''}">${tag(p.price===0?txt('بدون دفع','No payment'):txt('دفع تجريبي','Demo payment'))}<h2>${safe(name(p))}</h2><div class="price"><strong>${num(p.price)}</strong>${txt('جنيه','EGP')}</div>${primary(p.price===0?txt('ادخل مجانًا','Enter for free'):txt('اختار الباقة','Select plan'),`type="button" data-plan="${safe(p.id)}"`)}</article>`).join('')}</div>${active.length?'':empty(txt('مفيش باقات متاحة','No plans available'),txt('ارجع جرّب بعدين.','Try again later.'))}${selected?`<div class="form-card pay-panel" id="payment"><h2>${txt('طريقة الدفع','Payment method')}</h2><p class="fine">${safe(name(selected))} · ${num(selected.price)} ${txt('جنيه','EGP')}</p><form data-form="pay"><div class="methods">${METHODS.map(([id,ar,en,i])=>`<label class="method"><input type="radio" name="payment" value="${id}" ${methodID===id?'checked':''}>${icon(i)}${txt(ar,en)}</label>`).join('')}</div><p id="pay-error" class="error" role="alert"></p>${primary(txt('تأكيد الدفع التجريبي','Confirm demo payment'),'type="submit"')}</form>${notice(txt('ما تكتبش بيانات بطاقة ولا تعمل أي تحويل.','Do not enter card details or make a transfer.'))}</div>`:''}`,'warm');
}
function welcome(){const text=txt(...WELCOME).split('01025956890').map(safe).join('<a href="https://wa.me/201025956890" target="_blank" rel="noopener noreferrer" dir="ltr">01025956890</a>').replace('🙄🙂','<bdi dir="ltr" class="faces"><span class="face up">🙄</span><span class="face smile">🙂</span></bdi>');return page(`<article class="hero">${art('hero-drawing')}${watermark}${kicker(txt('أول زيارة','First visit'))}<h1 lang="ar">${PLATFORM}</h1><p>${text}</p>${primary(txt('ادخل على الرئيسية','Go to home'),'type="button" data-action="home"')}</article>`,'warm welcome')}
function dashboard(){
 const settingsNow=settings(), tiles=[['subjects','book',txt('المواد','Subjects'),txt('المحاضرات وملفات PDF','Lectures and PDF files')],['schedule','calendar',txt('المواعيد والجداول','Dates and schedules'),txt('مواعيد المحاضرات والدراسة','Lecture dates and study schedule')],['assistant','spark',txt('مساعد الأسئلة','Question assistant'),txt('اسأل أي حاجة','Ask anything')],['chat','chat',txt('دردشة الكورس','Course chat'),txt('مساحة نقاش تجريبية','Demo discussion space')],['lms','external','LMS',txt('يفتح في تاب جديد','Opens in a new tab')]].filter(([id])=>settingsNow[id]!==false);
 const external='href="https://lms.ksiu.edu.eg/my/" target="_blank" rel="noopener noreferrer"';
 return page(`<article class="hero">${art('hero-drawing')}${watermark}${kicker(txt('المنصة الدراسية','Study platform'))}<h1>${txt('أهلًا بيك','Welcome')}${user?.fullName?`، <bdi>${safe(user.fullName)}</bdi>`.replace('، ',txt('، ',', ')):''}</h1><p>${txt('اختار قسم وابدأ مذاكرتك.','Choose a section and start studying.')}</p></article><div class="section-title"><h2>${txt('أقسام المنصة','Platform sections')}</h2></div><div class="grid tiles">${tiles.map(([id,i,title,p])=>`<a class="tile card" ${id==='lms'?external:`href="#${id}"`}>${glyph(i)}<h3>${safe(title)}</h3><p>${safe(p)}</p>${icon(id==='lms'?'external':'arrow','tile-arrow')}</a>`).join('')}</div>`,'dashboard');
}
function subjectIndex(){
 const all=subjects().filter(s=>s.visible!==false);
 return page(`${homeTrail()}${head(txt('مكتبة المحاضرات','Lecture library'),txt('المواد','Subjects'),txt('اختار المادة عشان تفتح قائمة ملفاتها.','Choose a subject to see its files.'))}<div class="grid subjects">${all.map(s=>{const count=fileList(s).length;return `<a class="subject-row" href="#subject/${safe(s.id)}">${glyph(s.icon)}<span class="sub"><strong><bdi>${safe(name(s))}</bdi></strong>${lang==='ar'?`<small><bdi>${safe(s.en)}</bdi></small>`:''}<small>${count?`${num(count)} ${txt('ملف','files')}`:txt('مفيش ملفات لسه','No files yet')}</small></span>${icon('arrow','arrow')}</a>`}).join('')}</div>${all.length?'':empty(txt('مفيش مواد لسه','No subjects yet'),txt('المواد هتظهر هنا لما تتضاف.','Subjects will appear here when added.'))}`);
}
function subjectView(id){
 const s=subjects().find(x=>x.id===id&&x.visible!==false);
 if(!s)return page(`${trail('subjects',txt('المواد','Subjects'))}${empty(txt('المادة مش متاحة','Subject unavailable'),txt('ارجع لقائمة المواد.','Return to the subject list.'))}`);
 const files=fileList(s);
 return page(`${trail('subjects',txt('المواد','Subjects'))}${head(txt('ملفات المادة','Subject files'),name(s),lang==='ar'?s.en:'',true)}${files.length?`<p class="view-note fine">${txt('كل ملف بيفتح في تاب جديد.','Each file opens in a new tab.')}</p><div class="grid lectures">${files.map(x=>`<a class="subject-row lecture" href="${safe(x.url??'#')}" ${x.url?'target="_blank" rel="noopener noreferrer"':`data-pdf="${safe(x.key)}"`}>${glyph('file')}<span class="sub"><small>${x.order!==null?txt('محاضرة','Lecture')+' '+num(x.order):txt('مواد إضافية','Additional material')}</small><bdi>${safe(x.title)}</bdi></span><span class="file-ext">PDF</span>${icon('external','arrow')}</a>`).join('')}</div><p class="status" id="file-status" role="status"></p>`:empty(txt('مفيش ملفات لسه','No files yet'),txt('هتلاقي محاضرات المادة هنا لما تتضاف.','Lectures will appear here when added.'))}`);
}
function schedule(){return page(`${homeTrail()}${head(txt('رتّب مذاكرتك','Plan your study time'),txt('المواعيد والجداول','Dates and schedules'),'',true)}${empty(txt('مفيش مواعيد منشورة لسه','No dates published yet'),txt('مواعيد المحاضرات والجداول هتظهر هنا لما تتضاف.','Lecture dates and schedules will appear here when added.'),'calendar')}`)}
function drawMessages(log,assistant){return log.length?log.map(m=>`<article class="message ${m.mine?'you':''}"><small>${safe(m.mine?txt('أنت','You'):assistant?txt('المساعد','Assistant'):m.author)}</small><div dir="auto">${safe(m.text)}</div></article>`).join(''):`<p class="fine">${assistant?txt('اكتب سؤالك أو جرّب مثال.','Type a question or try an example.'):txt('مفيش رسائل لسه. ابدأ النقاش برسالة.','No messages yet. Start the discussion with a message.')}</p>`}
const examples=[['إيه قانون نيوتن التاني؟','What is Newton’s second law?'],['إيه معنى المشتقة؟','What is a derivative?'],['إزاي الحلقات بتشتغل؟','How do loops work?']];
function getChat(){return read('chat',[]).map(m=>({...m,mine:m.sender===user?.id}))}
function chatView(assistant){
 const title=assistant?txt('مساعد الأسئلة','Question assistant'):txt('دردشة الكورس','Course chat');
 const info=assistant?txt('مساعد المنصة: بيجاوب على أسئلة المواد والملفات والمواعيد والباقات والـ LMS. النسخة النهائية هتكون متوصلة بـ AI حقيقي.','Platform assistant: answers questions about subjects, files, dates, plans and the LMS. The final version will be connected to a real AI.'):txt('دردشة تجريبية. الرسائل بتظهر للحسابات التجريبية في نفس المتصفح بس.','Demo chat. Messages are visible to demo accounts in this browser only.');
 return page(`${homeTrail()}${head(txt('أداة تجريبية','Demo tool'),title,info,true)}<div class="chatbox card"><div class="chat-log" id="chat-log" role="log" aria-label="${safe(title)}">${drawMessages(assistant?askLog:getChat(),assistant)}</div>${assistant?`<div class="chips">${examples.map(([ar,en])=>`<button class="chip" type="button" data-example="${safe(txt(ar,en))}">${safe(txt(ar,en))}</button>`).join('')}</div>`:''}<form data-form="${assistant?'ask':'chat'}" class="chat-form">${field('message',assistant?txt('سؤالك','Your question'):txt('رسالتك','Your message'),'text','dir="auto" autocomplete="off" maxlength="500" required')}${primary(txt('إرسال','Send'),'type="submit"')}</form><p id="chat-error" class="error" role="alert"></p></div>`,'','narrow');
}
function answer(q){
 const s=digits(q).trim().toLowerCase();
 const ar=lang==='ar';
 const REFUSE=txt('مش هعرف أرد عليك غير لما تسألني على حاجة ليها علاقة بالمنصة أو المحاضرات.','I can only answer questions about the platform or the lectures.');
 const ALIAS={programming:['برمج','برمجة','c ','c\u200f','programming'],drawing:['رسم','drawing'],mathematics:['رياض','ماث','math'],mechanics:['ميكان','mechanics'],'arabic-literary':['تذوق','أدب','ادب','literary'],'arabic-skills':['عربي','عربى','لغو','مهارات','arabic'],'english-a1':['a1','انجل','إنجل','english'],'english-a2':['a2'],'english-b1':['b1'],'english-b2':['b2']};
 const subj=SUBJECTS.find(x=>{
   const arn=x.ar.toLowerCase(), en=x.en.toLowerCase();
   if(s.includes(arn)||s.includes(en))return true;
   const al=ALIAS[x.id]||[];
   return al.some(k=>s.includes(k));
 });
 if(/باق|اشتراك|سعر|دفع|فلوس|plan|price|pay|subscri/i.test(s)&&!subj){
   const lines=PLANS.map(p=>ar?`• ${p.ar}: ${p.price===0?'مجانًا':p.price+' جنيه'}`:`• ${p.en}: ${p.price===0?'Free':p.price+' EGP'}`);
   return txt('الباقات المتاحة:\n','Available plans:\n')+lines.join('\n')+txt('\n\nالمجانية بتدخّلك على طول من غير دفع.','\n\nThe free plan lets you in straight away.');
 }
 if(/lms|ksiu|منصة الجامعة|منصه الجامعه/i.test(s)){
   return txt('لينك الـ LMS بتاع الجامعة: https://lms.ksiu.edu.eg/my/','Your university LMS: https://lms.ksiu.edu.eg/my/');
 }
 if(/واتس|whatsapp|تواصل|مشكلة|مشكله|مشاكل|problem|contact/i.test(s)){
   return txt('لو عندك أي مشكلة أو عايز تضيف حاجة للمنصة، كلّمنا على الواتس: 01025956890','Any problem, or something you want added? Message us on WhatsApp: 01025956890');
 }
 if(/جدول|مواعيد|ميعاد|schedule|timetable|المحاضرة الجاية|المحاضره الجايه/i.test(s)){
   const up=(typeof UPCOMING!=='undefined'&&UPCOMING.length)?UPCOMING:[];
   if(!up.length)return txt('مفيش مواعيد مضافة في المنصة لحد دلوقتي.','No dates have been added to the platform yet.');
   return txt('المواعيد الجاية:\n','Upcoming:\n')+up.slice(0,5).map(u=>ar?`• ${u.title||u.course||''} — ${u.when||u.date||''}`:`• ${u.title||u.course||''} — ${u.when||u.date||''}`).join('\n');
 }
 if(subj){
   const list=(PDFS[subj.id]||[]);
   if(!list.length)return txt('مفيش ملفات مرفوعة لمادة '+subj.ar+' لحد دلوقتي.','No files uploaded for '+subj.en+' yet.');
   const rows=list.map(([n,name])=>`• ${name}`);
   return txt('ملفات مادة '+subj.ar+' ('+list.length+'):\n','Files in '+subj.en+' ('+list.length+'):\n')+rows.join('\n')+txt('\n\nتقدر تفتحها من تبويب المواد.','\n\nOpen them from the Subjects tab.');
 }
 if(/ملف|ملفات|محاضر|سكشن|pdf|file|lecture|مذكرة|مذكره/i.test(s)){
   const rows=SUBJECTS.map(x=>`• ${ar?x.ar:x.en}: ${(PDFS[x.id]||[]).length}`);
   return txt('الملفات متقسمة على المواد كده:\n','Files by subject:\n')+rows.join('\n')+txt('\n\nقول لي اسم المادة وأنا أوريك ملفاتها.','\n\nName a subject and I will list its files.');
 }
 if(/ازاي|إزاي|استخدم|اسجل|أسجل|اعمل ايه|اعمل إيه|how|register|sign ?up|use/i.test(s)){
   return txt('التسجيل بسيط: اكتب اسمك وإيميلك ورقم تليفونك والباسورد مرتين، أكّد الإيميل بالكود، اختار الباقة، وبعدها هتدخل على المنصة وتلاقي المواد والمواعيد ومساعد الأسئلة والدردشة.','Signing up is simple: your name, email, phone and password twice, confirm the email code, pick a plan, then you are in — subjects, dates, the assistant and the chat.');
 }
 return REFUSE;
}
const OWNER_PASS='DawahDemo-2026';
const ownerLabels=()=>({lectures:txt('المحاضرات','Lectures'),subjects:txt('إدارة المواد','Subjects'),plans:txt('إدارة الباقات','Plans'),members:txt('المسجّلين','Registrations'),settings:txt('التحكم في الموقع','Site controls')});
const showStatus=(text)=>{const out=document.querySelector('#owner-status');ownerMsg=text;if(out)out.textContent=text};
const switchField=(id,title,checked)=>`<label class="toggle-row"><input type="checkbox" name="${safe(id)}" ${checked?'checked':''}><span>${safe(title)}</span></label>`;
function owner(){
 const h=head(txt('إدارة المنصة','Platform management'),txt('لوحة تحكم المالك','Owner dashboard'),'',true);
 if(user)return page(`${h}${empty(txt('حسابك عضو فقط','This is a member account'),txt('لوحة المالك مش متاحة من جلسة الطالب.','The owner dashboard is unavailable in a student session.'))}`,'warm','narrow');
 if(!ownerOpen)return page(`${h}<div class="form-card"><h2>${txt('دخول المالك','Owner sign-in')}</h2><form class="form-grid" data-form="owner-login" novalidate>${field('owner-pass',txt('باسورد التجربة','Demo password'),'password','autocomplete="off" maxlength="128"')}${primary(txt('افتح لوحة التحكم','Open dashboard'),'type="submit"')}</form>${notice(txt('القفل ده للعرض بس، مش حماية حقيقية على موقع ثابت.','This demo lock is not real security on a static site.'))}</div>`,'warm','narrow');
 const sections=ownerLabels();
 return page(`${h}<p class="fine view-note">${txt('التغييرات محفوظة في المتصفح ده فقط.','Changes stay in this browser only.')}</p><div class="owner-tabs">${Object.entries(sections).map(([id,label])=>`<button class="btn secondary" type="button" data-owner-tab="${id}" aria-current="${id===ownerTab}">${safe(label)}</button>`).join('')}</div><section>${ownerBody()}</section><p class="status" id="owner-status" role="status">${safe(ownerMsg)}</p>`,'warm');
}
function ownerBody(){
 const all=subjects();
 if(ownerTab==='lectures'){
  const selected=all.find(s=>s.id===ownerSubject)??all[0]; if(!selected)return empty(txt('أضف مادة الأول','Add a subject first'),'');ownerSubject=selected.id;
  const files=fileList(selected), deleted=(PDFS[selected.id]??[]).filter(([,title])=>read('removed',[]).includes(fileKey(selected.id,title)));
  return `<div class="card owner-box"><h2>${txt('رفع محاضرة PDF','Upload a PDF lecture')}</h2><form data-form="upload" class="owner-fields" novalidate><div class="field"><label for="choose-sub">${txt('المادة','Subject')}</label><select id="choose-sub">${all.map(s=>`<option value="${safe(s.id)}" ${s===selected?'selected':''}>${safe(name(s))}</option>`).join('')}</select></div><div class="owner-fields cols">${pdfPicker()}${field('pdf-order',txt('رقم المحاضرة (اختياري)','Lecture number (optional)'),'number','min="1" max="999" inputmode="numeric"')}</div>${primary(txt('رفع في المتصفح','Upload to this browser'),'type="submit"')}</form><p class="fine">${txt('لحد ٢٥ ميجابايت للملف الواحد. الرفع مش بيعدّل ملفات الفولدر.','Up to 25 MB per file. Uploading does not change your site folder.')}</p></div><div class="card owner-box"><h2>${txt('ملفات المادة','Subject files')}</h2><div class="owner-list">${files.map(x=>`<div class="owner-item"><div><bdi>${safe(x.title)}</bdi></div><button class="btn danger" data-remove="${safe(x.key)}">${txt('حذف','Remove')}</button></div>`).join('')}${deleted.map(([,title])=>`<div class="owner-item"><div><bdi>${safe(title)}</bdi><div class="fine">${txt('مخفي','Hidden')}</div></div><button class="btn secondary" data-restore="${safe(fileKey(selected.id,title))}">${txt('استرجاع','Restore')}</button></div>`).join('')}${!files.length&&!deleted.length?`<p class="fine">${txt('مفيش ملفات لسه','No files yet')}</p>`:''}</div></div>`;
 }
 if(ownerTab==='subjects')return `<div class="card owner-box"><h2>${txt('إضافة مادة','Add a subject')}</h2><form data-form="add-subject" class="owner-fields" novalidate><div class="owner-fields cols">${field('subject-ar',txt('الاسم بالعربي','Arabic name'),'text','maxlength="80"')}${field('subject-en',txt('الاسم بالإنجليزي','English name'),'text','maxlength="80" dir="ltr"')}</div>${primary(txt('إضافة مادة','Add subject'),'type="submit"')}</form></div><div class="card owner-box"><h2>${txt('تعديل المواد','Edit subjects')}</h2><div class="owner-list">${all.map(s=>`<form class="owner-item" data-form="edit-subject" data-id="${safe(s.id)}"><div class="owner-fields cols">${field('ar-'+s.id,txt('الاسم بالعربي','Arabic name'),'text','maxlength="80" required',s.ar)}${field('en-'+s.id,txt('الاسم بالإنجليزي','English name'),'text','maxlength="80" required dir="ltr"',s.en)}${switchField('visible',txt('ظاهرة للطلبة','Visible to students'),s.visible!==false)}</div>${primary(txt('حفظ','Save'),'type="submit"')}</form>`).join('')}</div></div>`;
 if(ownerTab==='plans')return `<div class="grid plans">${plans().map(p=>`<form class="card owner-box owner-fields" data-form="edit-plan" data-id="${safe(p.id)}"><h2>${safe(name(p))}</h2>${field('plan-ar-'+p.id,txt('الاسم بالعربي','Arabic name'),'text','maxlength="55" required',p.ar)}${field('plan-en-'+p.id,txt('الاسم بالإنجليزي','English name'),'text','maxlength="55" required dir="ltr"',p.en)}${field('price-'+p.id,txt('السعر بالجنيه','Price in EGP'),'number',p.id==='free'?'readonly min="0"':'required min="1" max="999999" step="1"',p.price)}${switchField('enabled',txt('متاحة للتسجيل','Available for registration'),p.enabled!==false)}${primary(txt('حفظ الباقة','Save plan'),'type="submit"')}</form>`).join('')}</div>`;
 if(ownerTab==='members')return `<div class="card owner-box"><h2>${txt('قائمة المسجّلين','Registration list')}</h2>${field('member-search',txt('ابحث بالاسم أو الإيميل أو التليفون','Search by name, email or phone'),'search','autocomplete="off"')}<div id="member-list" class="owner-list" aria-live="polite">${memberList('')}</div></div>`;
 const s=settings();return `<div class="card owner-box"><h2>${txt('مفاتيح التحكم','Site controls')}</h2><form data-form="settings" class="owner-fields">${switchField('schedule',txt('المواعيد والجداول','Dates and schedules'),s.schedule)}${switchField('assistant',txt('مساعد الأسئلة','Question assistant'),s.assistant)}${switchField('chat',txt('دردشة الكورس','Course chat'),s.chat)}${primary(txt('حفظ الإعدادات','Save settings'),'type="submit"')}</form></div>`;
}
function memberList(search){const term=digits(search).trim().toLowerCase();const list=registrations().filter(m=>`${m.fullName} ${m.email} ${digits(m.phone)}`.toLowerCase().includes(term));return list.length?list.map(m=>`<div class="owner-item"><div><strong><bdi>${safe(m.fullName)}</bdi></strong><br><small><bdi>${safe(m.email)}</bdi> · <bdi>${safe(m.phone)}</bdi></small></div>${tag(name(plans().find(p=>p.id===m.plan)??{ar:'باقة غير متاحة',en:'Plan unavailable'}))}</div>`).join(''):`<p class="fine">${term?txt('مفيش نتائج','No results'):txt('مفيش حسابات مسجّلة لسه','No registrations yet')}</p>`}
let db;
function pdfDB(){return db??=new Promise((resolve,reject)=>{const req=indexedDB.open('dawah-pdfs',1);req.onupgradeneeded=()=>req.result.createObjectStore('pdfs');req.onsuccess=()=>resolve(req.result);req.onerror=()=>{db=null;reject(req.error)}})}
async function pdfOp(mode,handle){const d=await pdfDB();return new Promise((resolve,reject)=>{const t=d.transaction('pdfs',mode);const q=handle(t.objectStore('pdfs'));t.oncomplete=()=>resolve(q.result);t.onerror=t.onabort=()=>reject(t.error??q.error)})}
async function openLocalPDF(key){const t=window.open('about:blank','_blank');if(t)t.opener=null;const report=()=>{const el=document.querySelector('#file-status');if(el)el.textContent=t?txt('تعذّر فتح الملف من المتصفح.','Could not open the file from this browser.'):txt('اسمح بفتح التابات الجديدة وجرب تاني.','Allow new tabs and try again.')};if(!t)return report();try{const blob=await pdfOp('readonly',s=>s.get(key));if(!blob)throw Error();const url=URL.createObjectURL(blob);t.location.replace(url);setTimeout(()=>URL.revokeObjectURL(url),600000)}catch{t.close();report()}}
function render(focus=false,keep=false){
 const route=displayRoute();
 const carry=keep?[...app.querySelectorAll('input:not([type=file]),textarea')].filter(e=>e.id).map(e=>[e.id,e.type,e.value,e.checked]):[];
 document.documentElement.lang=lang;document.documentElement.dir=lang==='ar'?'rtl':'ltr';
 language.querySelectorAll('span').forEach(el=>el.classList.toggle('active',el.textContent.toLowerCase()===lang));
 language.setAttribute('aria-label',txt('تغيير اللغة إلى الإنجليزية','Switch language to Arabic'));
 signout.hidden=!user&&!(route==='owner'&&ownerOpen);
 const signoutText=route==='owner'&&ownerOpen&&!user?txt('قفل لوحة المالك','Lock owner dashboard'):txt('تسجيل الخروج','Sign out');
 signout.title=signoutText;signout.setAttribute('aria-label',signoutText);signout.innerHTML=icon('exit');
 if(route==='register')app.innerHTML=reg();
 else if(route==='signin')app.innerHTML=signin();
 else if(route==='verify')app.innerHTML=verify();
 else if(route==='plans')app.innerHTML=pricing();
 else if(route==='welcome')app.innerHTML=welcome();
 else if(route==='home')app.innerHTML=dashboard();
 else if(route==='subjects')app.innerHTML=subjectIndex();
 else if(route.startsWith('subject/'))app.innerHTML=subjectView(route.slice(8));
 else if(route==='owner')app.innerHTML=owner();
 else if(settings()[route]===false)app.innerHTML=page(`${homeTrail()}${empty(txt('القسم مش متاح دلوقتي','Section currently unavailable'),txt('ارجع للرئيسية عشان تفتح قسم تاني.','Return home to open another section.'))}`);
 else if(route==='schedule')app.innerHTML=schedule();
 else app.innerHTML=chatView(route==='assistant');
 carry.forEach(([id,type,val,checked])=>{const el=document.getElementById(id);if(el&&el.type===type){if(type==='radio'||type==='checkbox')el.checked=checked;else el.value=val}});
 const ms=document.getElementById('member-search');if(ms?.value)document.querySelector('#member-list').innerHTML=memberList(ms.value);
 if(focus){scrollTo(0,0);app.focus({preventScroll:true})}
 scrollChat();
}
function scrollChat(){const box=document.querySelector('#chat-log');if(box) box.scrollTop=box.scrollHeight}
function fieldError(id,text){const el=document.getElementById(id);if(el){el.setAttribute('aria-invalid','true');document.getElementById(id+'-error').textContent=text}return el}
function clearError(el){if(!el?.id)return;el.removeAttribute('aria-invalid');const node=document.getElementById(el.id+'-error');if(node)node.textContent=''}
function enter(p){
 const existing=registrations(), old=existing.find(x=>x.email===pending.email);
 user={...pending,id:old?.id??newCode()+newCode(),plan:p.id,welcomed:false};
 save('members',[...existing.filter(x=>x.email!==user.email),{...user}].slice(-400));save('user',user);
 pending=null;verified=false;verifyCode='';planID='';methodID='';ownerOpen=false;askLog=[]; nav('welcome');
}
language.addEventListener('click',()=>{lang=lang==='ar'?'en':'ar';save('lang',lang);ownerMsg='';render(false,true)});
signout.addEventListener('click',()=>{if(user){user=null;pending=null;verified=false;verifyCode='';planID='';methodID='';askLog=[];save('user',null);nav('register')}else{ownerOpen=false;ownerMsg='';render(true)}});
window.addEventListener('hashchange',()=>{if(displayRoute()!=='owner')ownerOpen=false;render(true)});
window.addEventListener('storage',e=>{if(e.key===disk+'chat'&&displayRoute()==='chat'&&settings().chat!==false){const box=document.querySelector('#chat-log');if(box){box.innerHTML=drawMessages(getChat(),false);scrollChat()}}else if([disk+'settings',disk+'subjects',disk+'removed',disk+'uploads',disk+'plans'].includes(e.key)&&user)render(false,true)});
app.addEventListener('input',e=>{clearError(e.target);if(e.target.id==='member-search')document.querySelector('#member-list').innerHTML=memberList(e.target.value)});
app.addEventListener('change',e=>{if(e.target.name==='payment')methodID=e.target.value;if(e.target.id==='pdf-file')document.querySelector('#pdf-file-name').textContent=e.target.files?.[0]?.name??txt('مفيش ملف متحدد','No file selected');if(e.target.id==='choose-sub'&&ownerOpen&&!user&&displayRoute()==='owner'){ownerSubject=e.target.value;ownerMsg='';render();document.getElementById('choose-sub')?.focus()}});
app.addEventListener('click',async e=>{
 const a=e.target.closest('button,[data-pdf]');if(!a)return;
 if(a.dataset.pdf){e.preventDefault();if(user&&displayRoute().startsWith('subject/'))await openLocalPDF(a.dataset.pdf);return}
 if(a.dataset.action==='resend'&&displayRoute()==='verify'){const old=verifyCode;do{verifyCode=newCode()}while(verifyCode===old);document.querySelector('#demo-code').textContent=verifyCode;const input=document.querySelector('#verify-code');input.value='';clearError(input);input.focus();return}
 if(a.dataset.action==='home'&&user){user.welcomed=true;save('user',user);nav('home');return}
 if(a.dataset.plan&&displayRoute()==='plans'){const p=plans().find(x=>x.id===a.dataset.plan&&x.enabled!==false);if(!p)return;if(p.price===0){enter(p);return}planID=p.id;methodID='';render();document.querySelector('#payment')?.scrollIntoView({block:'nearest'});document.querySelector('[name=payment]')?.focus({preventScroll:true});return}
 if(a.dataset.example&&displayRoute()==='assistant'&&settings().assistant!==false){document.querySelector('#message').value=a.dataset.example;document.querySelector('[data-form=ask]').requestSubmit();return}
 if(!ownerOpen||user||displayRoute()!=='owner')return;
 if(a.dataset.ownerTab&&ownerLabels()[a.dataset.ownerTab]){ownerTab=a.dataset.ownerTab;ownerMsg='';render();document.querySelector('[aria-current=true]')?.focus();return}
 if(a.dataset.restore){save('removed',read('removed',[]).filter(k=>k!==a.dataset.restore));ownerMsg=txt('الملف رجع للقائمة.','The file is back in the list.');render();return}
 if(a.dataset.remove){const key=a.dataset.remove;const local=read('uploads',[]);try{if(local.some(x=>x.key===key)){await pdfOp('readwrite',s=>s.delete(key));if(!save('uploads',local.filter(x=>x.key!==key)))throw Error()}else if(!save('removed',[...new Set([...read('removed',[]),key])]))throw Error();ownerMsg=txt('اتشال الملف من القائمة.','The file was removed from the list.');render()}catch{showStatus(txt('تعذّر حذف الملف.','Could not remove the file.'))}}
});
app.addEventListener('submit',async e=>{
 const f=e.target;const kind=f.dataset.form;if(!kind)return;e.preventDefault();
 const get=id=>String(f.elements.namedItem(id)?.value??'').trim();
 const errs=[];const check=(test,id,hint)=>{if(!test)errs.push(fieldError(id,hint))};
 const invalid=()=>{errs[0]?.focus();return errs.length>0};
 const route=displayRoute();
 if(kind==='register'&&route==='register'){
  const fullName=get('full-name'),email=get('email').toLowerCase(),phone=digits(get('phone')).replace(/[\s().-]/g,'');
  const pass=f.elements.password.value,confirm=f.elements.confirm.value;
  check(fullName.length>=2,'full-name',txt('اكتب اسم من حرفين على الأقل.','Enter at least two characters.'));
  check(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email),'email',txt('اكتب إيميل بصيغة زي name@example.com.','Enter an email in the format name@example.com.'));
  check(/^\+?\d{8,15}$/.test(phone),'phone',txt('اكتب رقم صحيح بين ٨ و١٥ رقم.','Enter a valid phone number with 8 to 15 digits.'));
  check(pass.trim().length>=8,'password',txt('اكتب ٨ حروف أو أكتر.','Use at least eight characters.'));
  check(Boolean(confirm)&&pass===confirm,'confirm',txt('تأكيد الباسورد لازم يطابق الباسورد.','The passwords must match.'));
  if(invalid())return;
  pending={fullName,email,phone,pw:pwHash(pass)};verified=false;verifyCode=newCode();f.elements.password.value='';f.elements.confirm.value='';nav('verify');return;
 }
 if(kind==='signin'&&route==='signin'){
  const email=get('email').toLowerCase(),pass=f.elements.password.value;
  check(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email),'email',txt('اكتب إيميلك.','Enter your email.'));
  check(Boolean(pass),'password',txt('اكتب الباسورد.','Enter your password.'));
  if(invalid())return;
  const found=registrations().find(x=>x.email===email&&x.pw===pwHash(pass));
  if(!found){fieldError('password',txt('الإيميل أو الباسورد مش صح.','Wrong email or password.'))?.focus();return}
  user={...found};save('user',user);pending=null;verified=false;askLog=[];nav(user.welcomed?'home':'welcome');return;
 }
 if(kind==='verify'&&route==='verify'){if(digits(get('verify-code'))!==verifyCode){fieldError('verify-code',txt('الكود مش صحيح. جرّب كود التجربة اللي ظاهر قدامك.','Incorrect code. Try the demo code shown on screen.'))?.focus();return}verified=true;nav('plans');return}
 if(kind==='pay'&&route==='plans'){
  const p=plans().find(x=>x.id===planID&&x.enabled!==false&&x.price>0);if(!p){render();return}
  if(!METHODS.some(([id])=>id===methodID)){document.querySelector('#pay-error').textContent=txt('اختار طريقة الدفع الأول.','Choose a payment method first.');f.querySelector('[name=payment]')?.focus();return}enter(p);return;
 }
 if((kind==='ask'&&route==='assistant'&&settings().assistant!==false)||(kind==='chat'&&route==='chat'&&settings().chat!==false)){
  const text=get('message');if(!text)return;const assistant=kind==='ask';let log;
  if(assistant){askLog=[...askLog,{mine:true,text},{mine:false,text:answer(text)}].slice(-80);log=askLog}
  else{const next=[...read('chat',[]),{text,sender:user.id,author:user.fullName}].slice(-100);if(!save('chat',next)){document.getElementById('chat-error').textContent=txt('تعذّر حفظ الرسالة في المتصفح.','Could not save the message in this browser.');return}log=getChat()}
  document.querySelector('#chat-log').innerHTML=drawMessages(log,assistant);scrollChat();f.reset();document.getElementById('message').focus();return;
 }
 if(route!=='owner'||user)return;
 if(kind==='owner-login'){
  if(get('owner-pass')!==OWNER_PASS){fieldError('owner-pass',txt('باسورد التجربة مش صحيح.','Incorrect demo password.'))?.focus();return}
  ownerOpen=true;ownerTab='lectures';ownerMsg='';render(true);return;
 }
 if(!ownerOpen)return;
 const updated=txt('اتحفظ في المتصفح.','Saved in this browser.'), storageError=txt('تعذّر الحفظ في المتصفح.','Could not save in this browser.');
 if(kind==='upload'){
  const s=subjects().find(s=>s.id===ownerSubject),entry=f.elements.namedItem('pdf-file'),file=entry.files?.[0];const raw=get('pdf-order'),order=raw?Number(raw):null;
  if(!s||!file||!file.name.toLowerCase().endsWith('.pdf')||file.size>25*1024*1024||!file.size){fieldError('pdf-file',txt('اختار ملف PDF حجمه لحد ٢٥ ميجابايت.','Choose a PDF no larger than 25 MB.'))?.focus();return}
  if(order!==null&&(!Number.isInteger(order)||order<1||order>999)){fieldError('pdf-order',txt('اكتب رقم من ١ إلى ٩٩٩.','Enter a number from 1 to 999.'))?.focus();return}
  const key=fileKey(s.id,file.name);if((PDFS[s.id]??[]).some(([,n])=>n===file.name)||read('uploads',[]).some(x=>x.key===key)){fieldError('pdf-file',txt('فيه ملف بنفس الاسم في المادة دي.','A file with that name already exists in this subject.'))?.focus();return}
  const btn=f.querySelector('[type=submit]');btn.disabled=true;
  try{if(await file.slice(0,5).text()!=='%PDF-'){fieldError('pdf-file',txt('الملف مش بصيغة PDF.','This file is not a PDF.'))?.focus();return}
   await pdfOp('readwrite',store=>store.put(new Blob([file],{type:'application/pdf'}),key));
   if(!save('uploads',[...read('uploads',[]),{title:file.name,key,order,subject:s.id}])){await pdfOp('readwrite',store=>store.delete(key));throw Error()}
   ownerMsg=txt('المحاضرة اتضافت في المتصفح.','Lecture added in this browser.');render();
  }catch{showStatus(storageError)}finally{btn.disabled=false}return;
 }
 if(kind==='add-subject'){
  const ar=get('subject-ar'),en=get('subject-en');check(ar.length>=2,'subject-ar',txt('اكتب اسم المادة.','Enter the subject name.'));check(en.length>=2,'subject-en',txt('اكتب اسم المادة.','Enter the subject name.'));
  if(invalid())return;const all=subjects();
  if(all.some(s=>s.ar===ar||s.en.toLowerCase()===en.toLowerCase())){fieldError('subject-en',txt('المادة دي موجودة بالفعل.','This subject already exists.'))?.focus();return}
  const folder=en.replace(/[\\/]/g,'-').replace(/^\.+$/,'Subject');
  const ok=save('subjects',[...all,{id:'s-'+newCode()+newCode(),ar,en,folder,icon:'book'}]);ownerMsg=ok?updated:storageError;render();return;
 }
 if(kind==='edit-subject'){
  const id=f.dataset.id,ar=get('ar-'+id),en=get('en-'+id);if(!ar||!en)return;
  const ok=save('subjects',subjects().map(s=>s.id===id?{...s,ar,en,visible:f.elements.visible.checked}:s));showStatus(ok?updated:storageError);return;
 }
 if(kind==='edit-plan'){
  const id=f.dataset.id,ar=get('plan-ar-'+id),en=get('plan-en-'+id),price=id==='free'?0:Number(get('price-'+id));if(!ar||!en||!Number.isInteger(price)||(id!=='free'&&(price<1||price>999999)))return;
  const ok=save('plans',plans().map(p=>p.id===id?{...p,ar,en,price,enabled:f.elements.enabled.checked}:p));ownerMsg=ok?updated:storageError;render();return;
 }
 if(kind==='settings'){const ok=save('settings',Object.fromEntries(['schedule','assistant','chat'].map(k=>[k,f.elements[k].checked])));showStatus(ok?updated:storageError)}
});
render();
