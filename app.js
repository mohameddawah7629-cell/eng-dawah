'use strict';
/* =========================================================
   مهندس ولكن | 𝐸𝑁𝐺.. 𝐷𝐴𝑊𝐴𝐻
   نسخة Supabase: حسابات حقيقية، قاعدة بيانات، وملفات محمية.
   ========================================================= */

const CFG = window.DAWAH_CONFIG || {};
const CONFIGURED = Boolean(
  CFG.supabaseUrl && CFG.supabaseAnonKey &&
  !/YOUR-PROJECT-REF|YOUR-ANON-PUBLIC-KEY/.test(CFG.supabaseUrl + CFG.supabaseAnonKey)
);
const BUCKET = CFG.bucket || 'lectures';
const LINK_SECONDS = Number(CFG.signedUrlSeconds) || 300;
const MAX_MB = Number(CFG.maxUploadMB) || 25;

const app = document.querySelector('#app');
const language = document.querySelector('#language');
const signout = document.querySelector('#signout');
const accountBtn = document.querySelector('#account');
const bell = document.querySelector('#bell');

const sb = CONFIGURED
  ? window.supabase.createClient(CFG.supabaseUrl, CFG.supabaseAnonKey, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
    })
  : null;

const LS = 'dawah-v2/';
let lang = readLS('lang', 'ar');
let session = null;
let profile = null;
let plans = [];
let subjects = [];
let files = [];
let schedule = [];
let settings = { schedule_on: true, assistant_on: true, chat_on: true, payment_note: '' };
let messages = [];
let chatChannel = null;
let askLog = [];
let progress = new Map();
let favorites = new Set();
let notifSeen = readLS('notifSeen', 0);
let viewerId = null;
let viewerBlobUrl = null;
let searchQuery = '';
let toastTimer = null;
let calendarMonth = new Date();
let fileChannel = null;
let booted = false;
let bootError = '';
let adminTab = 'lectures';
let adminSubject = '';
let authNotice = '';
let urlError = '';

/* ---------- صغيّرات ---------- */
function readLS(key, fallback) {
  try { return JSON.parse(localStorage.getItem(LS + key)) ?? fallback; } catch { return fallback; }
}
function saveLS(key, value) {
  try { localStorage.setItem(LS + key, JSON.stringify(value)); return true; } catch { return false; }
}
const t = (ar, en) => (lang === 'en' ? en : ar);
const safe = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const digits = v => String(v).replace(/[٠-٩]/g, c => String(c.charCodeAt(0) - 1632)).replace(/[۰-۹]/g, c => String(c.charCodeAt(0) - 1776));
const num = v => new Intl.NumberFormat(lang === 'ar' ? 'ar-EG' : 'en-GB').format(v);
const planName = p => (p ? (lang === 'ar' ? p.name_ar : p.name_en) : t('بدون باقة', 'No plan'));
const subjectName = s => (s ? (lang === 'ar' ? s.name_ar : s.name_en) : '');
const isAdmin = () => profile?.role === 'admin';
const isActive = () => profile?.status === 'active';
const myPlan = () => plans.find(p => p.id === profile?.plan_id) || null;
const fmtDate = v => {
  try { return new Intl.DateTimeFormat(lang === 'ar' ? 'ar-EG' : 'en-GB', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(v)); }
  catch { return String(v ?? ''); }
};

/* ---------- أيقونات وواجهة ---------- */
const icon = (id, cl = '') => `<svg aria-hidden="true" class="${cl}" viewBox="0 0 24 24">${ICON[id] ?? ICON.book}</svg>`;
const glyph = id => `<span class="glyph">${icon(id)}</span>`;
const watermark = `<span class="water identity" aria-hidden="true" dir="ltr">${BRAND}</span>`;
const art = cl => `<svg class="${cl}" aria-hidden="true" viewBox="0 0 460 250"><g fill="none" stroke="currentColor" stroke-width="1"><path d="M8 208h444M237 19v216M59 208l179-170 177 170H59zm71-57h214m-173-40h133m-100-32h70M98 208l139-132 138 132m-221 0 83-79 84 79"/><path opacity=".44" stroke-dasharray="4 6" d="M62 34h353v174H62zM62 34l353 174m0-174L62 208M25 228h420M237 18h191v211"/><circle cx="237" cy="147" r="83" opacity=".52"/><circle cx="237" cy="147" r="47" opacity=".54"/><circle cx="237" cy="38" r="5"/><circle cx="59" cy="208" r="4"/><circle cx="415" cy="208" r="4"/></g></svg>`;
const tag = v => `<span class="tag">${safe(v)}</span>`;
const kicker = v => `<span class="kicker">${safe(v)}</span>`;
const notice = v => `<p class="notice">${safe(v)}</p>`;
const primary = (text, extra = '') => `<button class="btn" ${extra}>${safe(text)}</button>`;
const back = (to, text) => `<a class="back" href="#${to}">${icon('back')}${safe(text)}</a>`;
const trail = (to, text) => `<nav class="page-trail" aria-label="${t('مسار الصفحة', 'Page navigation')}">${back(to, text)}</nav>`;
const homeTrail = () => trail('home', t('الرئيسية', 'Home'));
const head = (k, h, p = '', minor = false) => `<header class="heading ${minor ? 'minor' : ''}">${kicker(k)}<h1>${safe(h)}</h1>${p ? `<p class="lead">${safe(p)}</p>` : ''}</header>`;
const page = (content, cls = '', inner = '') => `<section class="page ${cls}">${cls.includes('entry') ? `<span class="water ar" aria-hidden="true" lang="ar">${PLATFORM}</span>` : ''}${watermark}<div class="content ${inner}">${content}</div></section>`;
const empty = (title, why, i = 'folder') => `<div class="empty card">${glyph(i)}<h2>${safe(title)}</h2><p class="muted">${safe(why)}</p></div>`;
const field = (id, label, type = 'text', attr = '', value = '') => `<div class="field"><label for="${id}">${safe(label)}</label><input id="${id}" name="${id}" type="${type}" ${attr} ${type === 'file' ? '' : `value="${safe(value)}"`} aria-describedby="${id}-error"><span class="field-error" id="${id}-error" aria-live="polite"></span></div>`;
const selectField = (id, label, options, current = '') => `<div class="field"><label for="${id}">${safe(label)}</label><select id="${id}" name="${id}">${options.map(([v, l]) => `<option value="${safe(v)}" ${String(v) === String(current) ? 'selected' : ''}>${safe(l)}</option>`).join('')}</select><span class="field-error" id="${id}-error" aria-live="polite"></span></div>`;
const banner = (text, kind = '') => `<p class="banner ${kind}">${safe(text)}</p>`;
const statusBadge = st => {
  const map = {
    active: [t('مفعّل', 'Active'), 'ok'],
    pending: [t('مستني تفعيل', 'Pending'), 'wait'],
    expired: [t('منتهي', 'Expired'), 'off'],
    blocked: [t('موقوف', 'Blocked'), 'off']
  };
  const [label, cls] = map[st] || [t('غير معروف', 'Unknown'), ''];
  return `<span class="badge ${cls}">${safe(label)}</span>`;
};

function nav(to) {
  if (location.hash === '#' + to) render(true);
  else location.hash = to;
}

function currentRoute() {
  const raw = location.hash.slice(1);
  if (!raw) return '';
  if (raw.startsWith('subject/')) return raw;
  return raw.split('?')[0];
}

/* ---------- شاشات التحميل والإعداد ---------- */
function bootView() {
  if (bootError) {
    return page(`${head(t('خطأ', 'Error'), t('مش قادر أوصل للسيرفر', 'Cannot reach the server'), '', true)}
      <div class="form-card">${banner(bootError, 'error')}${primary(t('جرّب تاني', 'Try again'), 'type="button" data-action="retry"')}</div>`, 'warm', 'narrow');
  }
  return page(`<div class="boot"><span class="spinner" aria-hidden="true"></span><p class="fine">${t('بنفتح المنصة…', 'Opening the platform…')}</p></div>`, 'warm', 'narrow');
}

function setupView() {
  return page(`${head(t('إعداد مطلوب', 'Setup needed'), t('اربط مشروع Supabase', 'Connect your Supabase project'), '', true)}
    <div class="form-card">
      <p class="lead">${t('افتح ملف config.js وحطّ فيه Project URL ومفتاح anon public من صفحة Settings ← API في Supabase. بعد كده اتبع دليل SETUP.md.', 'Open config.js and paste your Project URL and anon public key from Settings → API in Supabase. Then follow SETUP.md.')}</p>
      ${notice(t('المفتاح اللي بيتحط هنا هو المفتاح العام (anon) بس. مفتاح service_role ميتحطّش في المتصفح أبدًا.', 'Only the public anon key goes here. The service_role key must never be in the browser.'))}
    </div>`, 'warm', 'narrow');
}

function profileMissing() {
  return page(`${head(t('الحساب مش جاهز', 'Account not ready'), t('ملف المستخدم مش موجود', 'Profile row is missing'), '', true)}
    <div class="form-card"><p class="lead">${t('الإيميل اتأكد، بس مفيش صف ليك في جدول profiles. شغّل ملف schema.sql تاني في Supabase، وبعدها جرّب.', 'The email is confirmed but there is no row in profiles. Re-run schema.sql in Supabase and try again.')}</p>
    <div class="form-actions">${primary(t('جرّب تاني', 'Retry'), 'type="button" data-action="retry"')}<button class="btn secondary" type="button" data-action="signout">${t('خروج', 'Sign out')}</button></div></div>`, 'warm', 'narrow');
}

/* ---------- الدخول والتسجيل ---------- */
const steps = at => `<div class="steps">${[t('التسجيل', 'Registration'), t('تأكيد الإيميل', 'Verify email'), t('الباقة', 'Plan')].map((s, i) => `<span class="step ${i === at ? 'current' : ''}" ${i === at ? 'aria-current="step"' : ''}><b>${i + 1}</b>${s}</span>`).join('')}</div>`;

function planOptions() {
  return plans.filter(p => p.enabled !== false).map(p => [p.id, `${planName(p)} — ${p.price === 0 ? t('مجانًا', 'Free') : num(p.price) + ' ' + t('جنيه', 'EGP')}`]);
}

function reg() {
  return page(`<div class="entry-text">${kicker(t('منصة المحاضرات', 'Lecture platform'))}<h1 lang="ar">${PLATFORM}</h1><p class="lead">${t('موادك ومحاضراتك في مكان واحد. اعمل حساب بإيميلك، أكّده، واختار باقتك.', 'Your subjects and lectures in one place. Create an account, confirm your email, then pick your plan.')}</p>${art('entry-art')}</div>
  <div class="form-card">${steps(0)}<h2>${t('اعمل حساب', 'Create an account')}</h2><p class="fine">${t('هيبعتلك Supabase إيميل تأكيد. لازم تفتحه قبل ما تدخل.', 'Supabase will email you a confirmation link. Open it before signing in.')}</p>
  ${authNotice ? banner(authNotice) : ''}
  <form class="form-grid" data-form="register" novalidate>
    ${field('full-name', t('الاسم', 'Name'), 'text', 'autocomplete="name" maxlength="70"')}
    ${field('email', t('الإيميل', 'Email'), 'email', 'dir="ltr" autocomplete="email" maxlength="150"')}
    ${field('phone', t('رقم التليفون', 'Phone number'), 'tel', 'dir="ltr" autocomplete="tel" maxlength="24"')}
    ${field('password', t('الباسورد', 'Password'), 'password', 'autocomplete="new-password" maxlength="128"')}
    ${field('confirm', t('تأكيد الباسورد', 'Confirm password'), 'password', 'autocomplete="new-password" maxlength="128"')}
    ${planOptions().length ? selectField('plan', t('الباقة', 'Plan'), planOptions(), 'free') : ''}
    ${primary(t('كمّل التسجيل', 'Continue registration'), 'type="submit"')}
  </form>
  <p class="fine" style="margin-top:10px">${t('عندك حساب بالفعل؟', 'Already have an account?')} <a href="#signin">${t('سجّل دخول', 'Sign in')}</a></p>
  ${plans.some(p => p.price > 0) ? notice(t('الباقات المدفوعة بتتفعّل يدويًا بعد تأكيد الدفع مع الأدمن.', 'Paid plans are activated manually after the admin confirms your payment.')) : ''}
  </div>`, 'entry warm', 'entry-grid');
}

function signin() {
  return page(`<div class="entry-text">${kicker(t('منصة المحاضرات', 'Lecture platform'))}<h1 lang="ar">${PLATFORM}</h1><p class="lead">${t('ادخل بإيميلك والباسورد. الجلسة بتفضل محفوظة على الجهاز.', 'Sign in with your email and password. Your session stays saved on this device.')}</p></div>
  <div class="form-card"><h2>${t('تسجيل الدخول', 'Sign in')}</h2>
  ${authNotice ? banner(authNotice) : ''}
  <form class="form-grid" data-form="signin" novalidate>
    ${field('email', t('الإيميل', 'Email'), 'email', 'dir="ltr" autocomplete="email" maxlength="150"')}
    ${field('password', t('الباسورد', 'Password'), 'password', 'autocomplete="current-password" maxlength="128"')}
    ${primary(t('ادخل', 'Sign in'), 'type="submit"')}
  </form>
  <p class="fine" style="margin-top:10px">${t('لسه معندكش حساب؟', 'No account yet?')} <a href="#register">${t('اعمل حساب', 'Create one')}</a></p>
  <p class="fine">${t('نسيت الباسورد؟', 'Forgot your password?')} <button class="back" type="button" data-action="reset-password">${t('ابعتلي رابط تغيير الباسورد', 'Send me a reset link')}</button></p>
  </div>`, 'entry warm signin', 'entry-grid');
}

function verify() {
  const email = session?.user?.email || readLS('pendingEmail', '');
  return page(`${trail('signin', t('تسجيل الدخول', 'Sign in'))}${steps(1)}${head(t('خطوة ٢', 'Step 2'), t('أكّد الإيميل', 'Verify your email'), '', true)}
  <div class="form-card">
    <p class="fine"><bdi>${safe(email)}</bdi></p>
    <p class="lead" style="margin-top:8px">${t('بعتنا رابط تأكيد على الإيميل ده. افتحه من أي جهاز، وبعدها ارجع هنا وادخل بإيميلك والباسورد.', 'We sent a confirmation link to that address. Open it on any device, then come back and sign in with your email and password.')}</p>
    ${authNotice ? banner(authNotice) : ''}
    <div class="form-actions">
      <button class="btn secondary" type="button" data-action="resend">${t('ابعت الرابط تاني', 'Resend the link')}</button>
      <a class="btn" href="#signin">${t('أنا أكّدت، ادخل', 'I confirmed, sign in')}</a>
    </div>
    ${notice(t('لو مفيش إيميل وصل: بص في السبام، وتأكد إن Email Confirmation مفعّل في Supabase. لسهولة التجربة ممكن تقفله من Authentication ← Providers ← Email.', 'If nothing arrives: check spam, and make sure Email Confirmation is enabled in Supabase. For quick testing you can turn it off under Authentication → Providers → Email.'))}
  </div>`, 'warm', 'narrow');
}

function pricing() {
  const active = plans.filter(p => p.enabled !== false);
  const current = myPlan();
  const pendingPlan = session && profile && !isActive() ? current : null;
  return page(`${session ? trail('home', t('الرئيسية', 'Home')) : ''}${steps(2)}${head(t('خطوة ٣', 'Step 3'), t('الباقات', 'Plans'), t('الدفع يدوي: كلّم الأدمن، وهو بيفعّل حسابك من اللوحة.', 'Payment is manual: contact the admin and they activate your account from the dashboard.'))}
  <div class="grid plans">${active.map(p => `<article class="plan card ${current?.id === p.id ? 'is-selected' : ''}">${tag(p.price === 0 ? t('بدون دفع', 'No payment') : t('دفع يدوي', 'Manual payment'))}<h2>${safe(planName(p))}</h2><div class="price"><strong>${num(p.price)}</strong>${t('جنيه', 'EGP')}</div>${session ? (profile?.plan_id === p.id ? `<span class="badge ${isActive() ? 'ok' : 'wait'}">${isActive() ? t('باقتك الحالية', 'Your current plan') : t('طلبك مستني التفعيل', 'Awaiting activation')}</span>` : `<span class="fine">${t('التغيير عن طريق الأدمن', 'Changed by the admin')}</span>`) : `<a class="btn" href="#register">${p.price === 0 ? t('ادخل مجانًا', 'Start free') : t('اعمل حساب', 'Create an account')}</a>`}</article>`).join('')}</div>
  ${active.length ? '' : empty(t('مفيش باقات متاحة', 'No plans available'), t('ارجع جرّب بعدين.', 'Try again later.'))}
  ${pendingPlan ? `<div class="form-card pay-panel"><h2>${t('طلبك مستني تفعيل', 'Your request is pending')}</h2><p class="lead">${t('باقتك', 'Plan')}: ${safe(planName(pendingPlan))} · ${num(pendingPlan.price)} ${t('جنيه', 'EGP')}</p>
    ${settings.payment_note ? `<p class="fine" style="margin-top:8px;white-space:pre-wrap">${safe(settings.payment_note)}</p>` : `<p class="fine" style="margin-top:8px">${t('كلّم الأدمن على الواتس عشان تأكيد الدفع.', 'Message the admin on WhatsApp to confirm the payment.')}</p>`}
    <div class="form-actions"><a class="btn" href="https://wa.me/201025956890" target="_blank" rel="noopener noreferrer">${t('كلّم الأدمن على الواتس', 'Message the admin on WhatsApp')}</a><button class="btn secondary" type="button" data-action="refresh">${t('حدّث الحالة', 'Refresh status')}</button></div>
    ${notice(t('الحساب بيتفعّل لما الأدمن يأكد الدفع. بعدها الملفات بتفتح على طول.', 'The account is activated when the admin confirms payment. After that the files open normally.'))}
  </div>` : ''}
  `, 'warm');
}

/* ---------- صفحات الأعضاء ---------- */
function dashboard() {
  const tiles = [
    ['subjects', 'book', t('المواد', 'Subjects'), t('المحاضرات وملفات PDF', 'Lectures and PDF files')],
    ['favorites', 'star', t('مفضلتي', 'Favorites'), t('الملفات اللي علّمتها', 'Files you starred')],
    ['schedule', 'calendar', t('المواعيد والجداول', 'Dates and schedules'), t('المحاضرات والامتحانات', 'Lectures and exams')],
    ['assistant', 'spark', t('مساعد الأسئلة', 'Question assistant'), t('اسأل عن أي حاجة في المنصة', 'Ask anything about the platform')],
    ['chat', 'chat', t('دردشة الكورس', 'Course chat'), t('مساحة نقاش للطلبة', 'Discussion space for students')],
    ['lms', 'external', 'LMS', t('يفتح في تاب جديد', 'Opens in a new tab')]
  ].filter(([id]) => id === 'subjects' || id === 'favorites' || id === 'lms' || settings[`${id}_on`] !== false);
  if (isAdmin()) tiles.push(['admin', 'gear', t('لوحة الأدمن', 'Admin dashboard'), t('الرفع والتفعيل والإدارة', 'Uploads, activation and management')]);
  const external = 'href="https://lms.ksiu.edu.eg/my/" target="_blank" rel="noopener noreferrer"';
  const totalFiles = files.length;
  const totalDone = files.filter(f => progress.get(f.id) === 'done').length;
  const fresh = newFiles().length;
  return page(`<article class="hero">${art('hero-drawing')}${watermark}${kicker(t('المنصة الدراسية', 'Study platform'))}<h1>${t('أهلًا بيك', 'Welcome')}${profile?.full_name ? `${lang === 'ar' ? '، ' : ', '}<bdi>${safe(profile.full_name)}</bdi>` : ''}</h1><p>${t('اختار قسم وابدأ مذاكرتك.', 'Choose a section and start studying.')}</p></article>
  ${!isActive() ? `<div class="gate" style="margin-top:14px"><h2>${t('حسابك مستني تفعيل', 'Your account is pending')}</h2><p class="fine">${t('الباقة', 'Plan')}: ${safe(planName(myPlan()))} · ${statusBadge(profile?.status)}</p><p class="lead">${t('تقدر تتفرج على أسماء المحاضرات، بس الملفات بتفتح بعد تفعيل الاشتراك.', 'You can browse lecture titles, but files open after your subscription is activated.')}</p><a class="btn" href="#plans">${t('شوف الباقات وطرق الدفع', 'See plans and payment')}</a></div>` : ''}
  <div class="stats">
    <div class="stat"><b>${num(totalFiles)}</b><span>${t('ملف متاح', 'files available')}</span></div>
    <div class="stat"><b>${num(totalDone)}</b><span>${t('محاضرة خلصتها', 'lectures done')}</span></div>
    <div class="stat"><b>${num(fresh)}</b><span>${t('جديد من آخر زيارة', 'new since last visit')}</span></div>
  </div>
  <div class="section-title"><h2>${t('أقسام المنصة', 'Platform sections')}</h2></div>
  <div class="grid tiles">${tiles.map(([id, i, title, p]) => `<a class="tile card" ${id === 'lms' ? external : `href="#${id}"`}>${glyph(i)}<h3>${safe(title)}</h3><p>${safe(p)}</p>${icon(id === 'lms' ? 'external' : 'arrow', 'tile-arrow')}</a>`).join('')}</div>`, 'dashboard');
}

const filesFor = subjectId => files.filter(f => f.subject_id === subjectId)
  .sort((a, b) => (a.lecture_no ?? 1e9) - (b.lecture_no ?? 1e9) || String(a.title).localeCompare(String(b.title), 'ar'));

/* ---------- تقدّم الطالب، المفضلة، الإشعارات ---------- */
const doneCount = subjectId => filesFor(subjectId).filter(f => progress.get(f.id) === 'done').length;
const seenCount = subjectId => filesFor(subjectId).filter(f => progress.has(f.id)).length;
function pctDone(subjectId) {
  const total = filesFor(subjectId).length;
  return total ? Math.round(doneCount(subjectId) / total * 100) : 0;
}
function missingLectures(subjectId) {
  const nums = filesFor(subjectId).map(f => f.lecture_no).filter(n => Number.isInteger(n));
  if (!nums.length) return 0;
  return Math.max(...nums) - new Set(nums).size;
}
function newFiles() {
  const since = notifSeen || 0;
  return files.filter(f => new Date(f.created_at || 0).getTime() > since)
    .sort((a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0));
}
const favFiles = () => files.filter(f => favorites.has(f.id));
function toast(text, bad = false) {
  let el = document.querySelector('#toast');
  if (!el) { el = document.createElement('div'); el.id = 'toast'; el.setAttribute('role', 'status'); document.body.appendChild(el); }
  el.textContent = text;
  el.className = 'toast show' + (bad ? ' bad' : '');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.className = 'toast'; }, 3600);
}
const progressBar = p => `<div class="progress" role="progressbar" aria-valuenow="${p}" aria-valuemin="0" aria-valuemax="100"><span style="width:${p}%"></span></div>`;
const subjectOf = id => subjects.find(s => s.id === id);

function subjectCard(s) {
  const total = filesFor(s.id).length;
  const done = doneCount(s.id);
  const p = pctDone(s.id);
  const miss = missingLectures(s.id);
  return `<a class="subject-row" href="#subject/${safe(s.id)}">${glyph(s.icon || 'book')}<span class="sub"><strong><bdi>${safe(subjectName(s))}</bdi></strong>${lang === 'ar' ? `<small><bdi>${safe(s.name_en)}</bdi></small>` : ''}<small>${total ? `${t('خلصت', 'Done')} ${num(done)} ${t('من', 'of')} ${num(total)}${miss ? ' · ' + t('ناقص ' + num(miss), num(miss) + ' missing') : ''}` : t('مفيش ملفات لسه', 'No files yet')}</small>${total ? `<div class="progress-wrap" style="margin-top:7px"><div class="progress-top"><span>${t('التقدّم', 'Progress')}</span><b dir="ltr">${num(p)}%</b></div>${progressBar(p)}</div>` : ''}</span>${icon('arrow', 'arrow')}</a>`;
}

function fileRow(f, locked) {
  const st = progress.get(f.id);
  const fav = favorites.has(f.id);
  return `<div class="subject-row lecture ${st === 'done' ? 'is-done' : ''} ${locked ? 'locked-row' : ''}" data-row="${safe(f.id)}">
    <button class="star ${fav ? 'on' : ''}" type="button" data-fav="${safe(f.id)}" aria-pressed="${fav}" aria-label="${t('مفضلة', 'Favorite')}" title="${t('ضيف للمفضلة', 'Add to favorites')}">${icon('star')}</button>
    ${glyph('file')}
    <button class="sub file-open" type="button" data-file="${safe(f.id)}"><small>${f.lecture_no ? t('محاضرة', 'Lecture') + ' ' + num(f.lecture_no) : t('مواد إضافية', 'Additional material')}${st === 'done' ? ' · ' + t('خلصتها', 'done') : st === 'seen' ? ' · ' + t('فتحتها', 'opened') : ''}</small><bdi>${safe(f.title)}</bdi></button>
    <span class="file-ext">PDF</span>
    ${locked ? `<span class="lock" title="${t('بعد التفعيل', 'After activation')}">${icon('lock')}</span>` : `<button class="mini" type="button" data-done="${safe(f.id)}" aria-pressed="${st === 'done'}" aria-label="${t('علّم كمذاكرة', 'Mark as done')}" title="${t('علّم كمذاكرة', 'Mark as done')}">${icon('check')}</button>`}
  </div>`;
}

function subjectRows(q) {
  const term = String(q || '').trim().toLowerCase();
  if (!term) return subjects.map(subjectCard).join('');
  const out = [];
  subjects.forEach(s => {
    const nameHit = `${s.name_ar} ${s.name_en}`.toLowerCase().includes(term);
    const hits = filesFor(s.id).filter(f => f.title.toLowerCase().includes(term));
    if (nameHit) out.push(subjectCard(s));
    else if (hits.length) {
      out.push(`<div class="search-group"><h3>${safe(subjectName(s))} · ${num(hits.length)}</h3>${hits.map(f => fileRow(f, !isActive())).join('')}</div>`);
    }
  });
  return out.length ? out.join('') : empty(t('مفيش نتايج', 'No results'), t('جرّب كلمة تانية من اسم المادة أو المحاضرة.', 'Try another word from a subject or lecture name.'), 'search');
}

function subjectIndex() {
  return page(`${homeTrail()}${head(t('مكتبة المحاضرات', 'Lecture library'), t('المواد', 'Subjects'), t('دوّر في كل المحاضرات، وتابع تقدّمك في كل مادة.', 'Search every lecture and track your progress in each subject.'))}
  <div class="searchbar">${icon('search')}<input id="subject-search" type="search" placeholder="${t('دوّر على محاضرة أو مادة…', 'Search a lecture or subject…')}" aria-label="${t('بحث', 'Search')}" value="${safe(searchQuery)}" autocomplete="off"></div>
  <div class="grid subjects" id="subject-list">${subjectRows(searchQuery)}</div>
  ${subjects.length ? '' : empty(t('مفيش مواد لسه', 'No subjects yet'), t('المواد هتظهر هنا لما تتضاف.', 'Subjects will appear here when added.'))}`);
}

function subjectView(id) {
  const s = subjects.find(x => x.id === id);
  if (!s) return page(`${trail('subjects', t('المواد', 'Subjects'))}${empty(t('المادة مش متاحة', 'Subject unavailable'), t('ارجع لقائمة المواد.', 'Return to the subject list.'))}`);
  const list = filesFor(s.id);
  const locked = !isActive();
  const total = list.length;
  const done = doneCount(s.id);
  const p = pctDone(s.id);
  const miss = missingLectures(s.id);
  const fresh = list.filter(f => new Date(f.created_at || 0).getTime() > (notifSeen || 0)).length;
  return page(`${trail('subjects', t('المواد', 'Subjects'))}${head(t('ملفات المادة', 'Subject files'), subjectName(s), lang === 'ar' ? s.name_en : '', true)}
  ${total ? `<div class="card" style="padding:14px;margin-bottom:12px"><div class="progress-top" style="margin-bottom:7px"><span>${t('خلصت', 'Done')} ${num(done)} ${t('من', 'of')} ${num(total)}</span><b data-subpct="${safe(s.id)}" dir="ltr">${num(p)}%</b></div><div class="progress" role="progressbar" aria-valuenow="${p}" aria-valuemin="0" aria-valuemax="100"><span data-subbar="${safe(s.id)}" style="width:${p}%"></span></div>
    <div class="form-actions" style="margin-top:10px">${miss ? `<span class="badge wait">${t('ناقص ' + num(miss) + ' محاضرة', num(miss) + ' lectures missing')}</span>` : `<span class="badge ok">${t('كل المحاضرات موجودة', 'All lectures uploaded')}</span>`}${fresh ? `<span class="badge">${t('فيهم ' + num(fresh) + ' جديد', num(fresh) + ' new')}</span>` : ''}</div></div>` : ''}
  ${locked ? `<div class="gate" style="margin-bottom:14px"><h2>${t('الملفات مقفولة', 'Files are locked')}</h2><p class="lead">${t('حسابك لسه مش مفعّل. الأسماء ظاهرة، والتحميل بيتفتح بعد التفعيل.', 'Your account is not active yet. Titles are visible; downloads open after activation.')}</p><a class="btn" href="#plans">${t('شوف الباقات', 'See plans')}</a></div>` : ''}
  ${list.length ? `<div class="grid lectures">${list.map(f => fileRow(f, locked)).join('')}</div><p class="status" id="file-status" role="status"></p>` : empty(t('مفيش ملفات لسه', 'No files yet'), t('هتلاقي محاضرات المادة هنا لما تتضاف.', 'Lectures will appear here when added.'))}`);
}

function kindLabel(k) {
  return k === 'exam' ? t('امتحان', 'Exam') : k === 'study' ? t('مذاكرة', 'Study') : t('محاضرة', 'Lecture');
}

function calendarHtml() {
  const y = calendarMonth.getFullYear();
  const m = calendarMonth.getMonth();
  const startDow = new Date(y, m, 1).getDay();
  const days = new Date(y, m + 1, 0).getDate();
  const today = new Date();
  const dows = lang === 'ar' ? ['أحد', 'اثن', 'ثلا', 'أرب', 'خمي', 'جمع', 'سبت'] : ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const cells = [];
  for (let i = 0; i < startDow; i++) cells.push('<div class="cal-day blank"></div>');
  for (let d = 1; d <= days; d++) {
    const evs = schedule.filter(r => { const dt = new Date(r.starts_at); return dt.getFullYear() === y && dt.getMonth() === m && dt.getDate() === d; });
    const isToday = today.getFullYear() === y && today.getMonth() === m && today.getDate() === d;
    cells.push(`<div class="cal-day ${isToday ? 'today' : ''}"><span class="n">${num(d)}</span>${evs.slice(0, 2).map(e => `<span class="cal-ev ${safe(e.kind || 'lecture')}" title="${safe(e.title)}">${safe(e.title)}</span>`).join('')}${evs.length > 2 ? `<span class="cal-ev">+${num(evs.length - 2)}</span>` : ''}</div>`);
  }
  const title = new Intl.DateTimeFormat(lang === 'ar' ? 'ar-EG' : 'en-GB', { month: 'long', year: 'numeric' }).format(calendarMonth);
  return `<div class="cal card" style="padding:14px"><div class="cal-head"><button class="icon-btn" type="button" data-cal="-1" aria-label="${t('الشهر السابق', 'Previous month')}">${icon('chevron')}</button><h2>${safe(title)}</h2><button class="icon-btn" type="button" data-cal="1" aria-label="${t('الشهر التالي', 'Next month')}"><span style="display:inline-flex;transform:scaleX(-1)">${icon('chevron')}</span></button></div><div class="cal-grid">${dows.map(d => `<div class="cal-dow">${d}</div>`).join('')}${cells.join('')}</div></div>`;
}

function scheduleView() {
  const now = Date.now();
  const rows = schedule.slice().sort((a, b) => new Date(a.starts_at) - new Date(b.starts_at));
  const upcoming = rows.filter(r => new Date(r.starts_at).getTime() >= now - 3600e3);
  const row = r => `<div class="subject-row lecture">${glyph('calendar')}<span class="sub"><small>${safe(fmtDate(r.starts_at))}${r.subject_id ? ' · ' + safe(subjectName(subjects.find(s => s.id === r.subject_id))) : ''}</small><bdi>${safe(r.title)}</bdi>${r.note ? `<small>${safe(r.note)}</small>` : ''}</span><span class="badge ${r.kind === 'exam' ? 'off' : r.kind === 'study' ? 'ok' : ''}">${safe(kindLabel(r.kind))}</span></div>`;
  return page(`${homeTrail()}${head(t('رتّب مذاكرتك', 'Plan your study time'), t('المواعيد والجداول', 'Dates and schedules'), '', true)}
  ${calendarHtml()}
  ${rows.length ? `<div class="section-title"><h2>${t('الجاي', 'Upcoming')}</h2></div><div class="grid lectures">${upcoming.length ? upcoming.map(row).join('') : `<p class="fine">${t('مفيش مواعيد جاية.', 'Nothing upcoming.')}</p>`}</div>` : `<p class="fine" style="margin-top:14px">${t('مفيش مواعيد منشورة لسه.', 'No dates published yet.')}</p>`}
  ${isAdmin() ? `<div class="form-actions" style="margin-top:16px"><a class="btn secondary" href="#admin">${t('إدارة المواعيد', 'Manage dates')}</a></div>` : ''}`);
}

function favoritesView() {
  const list = favFiles();
  return page(`${homeTrail()}${head(t('اللي علّمته', 'Starred'), t('مفضلتي', 'Favorites'), t('ملفاتك المهمة في مكان واحد.', 'Your important files in one place.'), true)}
  ${list.length ? `<div class="grid lectures">${list.map(f => `<div class="search-group"><h3>${safe(subjectName(subjectOf(f.subject_id)))}</h3>${fileRow(f, !isActive())}</div>`).join('')}</div>` : empty(t('مفيش ملفات في المفضلة', 'No favorites yet'), t('دوس على النجمة جنب أي محاضرة.', 'Tap the star next to any lecture.'), 'star')}`);
}

function notificationsView() {
  const list = newFiles();
  return page(`${homeTrail()}${head(t('جديد المنصة', 'What’s new'), t('الإشعارات', 'Notifications'), '', true)}
  ${list.length ? `<div class="grid" style="gap:8px">${list.map(f => `<div class="notif">${glyph('file')}<div class="body"><bdi>${safe(f.title)}</bdi><small>${safe(subjectName(subjectOf(f.subject_id)))} · ${safe(fmtDate(f.created_at))}</small></div><button class="mini" type="button" data-file="${safe(f.id)}" aria-label="${t('افتح', 'Open')}">${icon('play')}</button></div>`).join('')}</div><div class="form-actions" style="margin-top:12px"><button class="btn secondary" type="button" data-action="mark-read">${t('علّم الكل كمقروء', 'Mark all as read')}</button></div>` : empty(t('مفيش جديد', 'Nothing new'), t('أي محاضرة جديدة تنزل هتلاقيها هنا.', 'Any new lecture will show up here.'), 'bell')}`);
}

/* ---------- عارض PDF ---------- */
async function openViewer(id) {
  const row = files.find(f => f.id === id);
  if (!row) return;
  if (!isActive()) { toast(t('الملفات بتفتح بعد تفعيل الاشتراك.', 'Files open after activation.'), true); return; }
  const { data, error } = await sb.storage.from(BUCKET).createSignedUrl(row.storage_path, LINK_SECONDS);
  if (error || !data?.signedUrl) { toast(arabicError(error), true); return; }
  closeViewer();
  viewerId = id;
  const st = progress.get(id);
  // بعض المتصفحات بتمنع عرض PDF جوه iframe من دومين تاني، فبنجيبه blob ونعرضه من نفس الأصل
  let frameUrl = data.signedUrl;
  try {
    const res = await fetch(data.signedUrl);
    if (res.ok) {
      const buf = await res.arrayBuffer();
      frameUrl = URL.createObjectURL(new Blob([buf], { type: 'application/pdf' }));
      viewerBlobUrl = frameUrl;
    }
  } catch (e) {}
  document.body.insertAdjacentHTML('beforeend', `<div class="viewer" id="viewer" role="dialog" aria-modal="true" aria-label="${safe(row.title)}"><div class="viewer-bar"><div class="vtitle"><bdi>${safe(row.title)}</bdi><small>${safe(subjectName(subjectOf(row.subject_id)))}</small></div><button class="btn secondary" type="button" data-done="${safe(id)}" aria-pressed="${st === 'done'}">${icon('check')}${t('خلصتها', 'Mark done')}</button><a class="btn secondary" href="${safe(data.signedUrl)}" target="_blank" rel="noopener noreferrer">${icon('external')}${t('تاب جديد', 'New tab')}</a><button class="icon-btn" type="button" data-close-viewer="1" id="viewer-close" aria-label="${t('إغلاق', 'Close')}">${icon('close')}</button></div><iframe src="${safe(frameUrl)}#toolbar=0&view=FitH" title="${safe(row.title)}"></iframe></div>`);
  document.body.style.overflow = 'hidden';
  document.querySelector('#viewer-close')?.focus();
  if (st !== 'done') setProgress(id, 'seen');
}

function closeViewer() {
  const el = document.querySelector('#viewer');
  if (el) el.remove();
  document.body.style.overflow = '';
  viewerId = null;
  if (viewerBlobUrl) { try { URL.revokeObjectURL(viewerBlobUrl); } catch (e) {} viewerBlobUrl = null; }
}

async function setProgress(fileId, status) {
  try {
    const { error } = await sb.from('progress').upsert(
      { user_id: session.user.id, file_id: fileId, status, updated_at: new Date().toISOString() },
      { onConflict: 'user_id,file_id' }
    );
    if (error) throw error;
    progress.set(fileId, status);
    paintProgress(fileId, status);
  } catch (e) {
    toast(arabicError(e), true);
  }
}

function paintProgress(fileId, status) {
  const row = document.querySelector(`[data-row="${fileId}"]`);
  if (row) row.classList.toggle('is-done', status === 'done');
  document.querySelectorAll(`[data-done="${fileId}"]`).forEach(b => b.setAttribute('aria-pressed', String(status === 'done')));
  const s = files.find(f => f.id === fileId);
  if (!s) return;
  const p = pctDone(s.subject_id);
  const label = document.querySelector(`[data-subpct="${s.subject_id}"]`);
  if (label) label.textContent = p + '%';
  const fill = document.querySelector(`[data-subbar="${s.subject_id}"]`);
  if (fill) fill.style.width = p + '%';
}

async function toggleFavorite(fileId) {
  const on = favorites.has(fileId);
  try {
    if (on) {
      const { error } = await sb.from('favorites').delete().eq('user_id', session.user.id).eq('file_id', fileId);
      if (error) throw error;
      favorites.delete(fileId);
    } else {
      const { error } = await sb.from('favorites').insert({ user_id: session.user.id, file_id: fileId });
      if (error) throw error;
      favorites.add(fileId);
    }
    document.querySelectorAll(`[data-fav="${fileId}"]`).forEach(b => { b.classList.toggle('on', !on); b.setAttribute('aria-pressed', String(!on)); });
    toast(on ? t('اتشالت من المفضلة.', 'Removed from favorites.') : t('اتضافت للمفضلة.', 'Added to favorites.'));
  } catch (e) {
    toast(arabicError(e), true);
  }
}


function drawMessages(log) {
  if (!log.length) return `<p class="fine">${t('مفيش رسائل لسه. ابدأ النقاش برسالة.', 'No messages yet. Start the discussion with a message.')}</p>`;
  return log.map(m => `<article class="message ${m.author_id === session?.user?.id ? 'you' : ''}"><small>${safe(m.author_id === session?.user?.id ? t('أنت', 'You') : (m.author_name || t('طالب', 'Student')))}</small><div dir="auto">${safe(m.body)}</div></article>`).join('');
}

function chatView(assistant) {
  const title = assistant ? t('مساعد الأسئلة', 'Question assistant') : t('دردشة الكورس', 'Course chat');
  const info = assistant
    ? t('مساعد المنصة: بيجاوب على أسئلة المواد والملفات والمواعيد والباقات والـ LMS من بيانات المنصة.', 'Platform assistant: answers questions about subjects, files, dates, plans and the LMS using the platform data.')
    : t('دردشة حقيقية بين الطلبة المسجّلين. الرسائل بتتحفظ في قاعدة البيانات.', 'A real chat between registered students. Messages are stored in the database.');
  const log = assistant ? askLog.map(m => ({ body: m.text, author_id: m.mine ? session?.user?.id : 'assistant', author_name: t('المساعد', 'Assistant') })) : messages;
  const examples = [t('إيه قانون نيوتن التاني؟', 'What is Newton’s second law?'), t('إيه المواد المتاحة؟', 'Which subjects are there?'), t('إزاي أفعّل اشتراكي؟', 'How do I activate my subscription?')];
  return page(`${homeTrail()}${head(kicker(assistant ? t('أداة المنصة', 'Platform tool') : t('نقاش', 'Discussion')), title, info, true)}
  <div class="chatbox card"><div class="chat-log" id="chat-log" role="log" aria-label="${safe(title)}">${drawMessages(log)}</div>
  ${assistant ? `<div class="chips">${examples.map(x => `<button class="chip" type="button" data-example="${safe(x)}">${safe(x)}</button>`).join('')}</div>` : ''}
  <form data-form="${assistant ? 'ask' : 'chat'}" class="chat-form">${field('message', assistant ? t('سؤالك', 'Your question') : t('رسالتك', 'Your message'), 'text', 'dir="auto" autocomplete="off" maxlength="500" required')}${primary(t('إرسال', 'Send'), 'type="submit"')}</form>
  <p id="chat-error" class="error" role="alert"></p></div>`, '', 'narrow');
}

function answer(q) {
  const s = digits(q).trim().toLowerCase();
  const ar = lang === 'ar';
  const REFUSE = t('مش هعرف أرد عليك غير لما تسألني على حاجة ليها علاقة بالمنصة أو المحاضرات.', 'I can only answer questions about the platform or the lectures.');
  const found = subjects.find(x => s.includes(x.name_ar.toLowerCase()) || s.includes(x.name_en.toLowerCase()));
  if (/باق|اشتراك|سعر|دفع|فلوس|تفعيل|plan|price|pay|subscri/i.test(s) && !found) {
    const lines = plans.filter(p => p.enabled !== false).map(p => ar ? `• ${p.name_ar}: ${p.price === 0 ? 'مجانًا' : p.price + ' جنيه'}` : `• ${p.name_en}: ${p.price === 0 ? 'Free' : p.price + ' EGP'}`);
    return t('الباقات المتاحة:\n', 'Available plans:\n') + lines.join('\n') + t('\n\nالدفع يدوي: كلّم الأدمن وهو بيفعّل حسابك من اللوحة.', '\n\nPayment is manual: contact the admin and they activate your account.');
  }
  if (/lms|ksiu|منصة الجامعة|منصه الجامعه/i.test(s)) return t('لينك الـ LMS بتاع الجامعة: https://lms.ksiu.edu.eg/my/', 'Your university LMS: https://lms.ksiu.edu.eg/my/');
  if (/واتس|whatsapp|تواصل|مشكلة|مشكله|problem|contact/i.test(s)) return t('لو عندك أي مشكلة أو عايز تضيف حاجة للمنصة، كلّمنا على الواتس: 01025956890', 'Any problem, or something you want added? Message us on WhatsApp: 01025956890');
  if (/جدول|مواعيد|ميعاد|schedule|timetable/i.test(s)) {
    const up = schedule.slice().sort((a, b) => new Date(a.starts_at) - new Date(b.starts_at)).filter(r => new Date(r.starts_at) >= new Date(Date.now() - 3600e3));
    if (!up.length) return t('مفيش مواعيد مضافة في المنصة لحد دلوقتي.', 'No dates have been added to the platform yet.');
    return t('المواعيد الجاية:\n', 'Upcoming:\n') + up.slice(0, 5).map(u => `• ${u.title} — ${fmtDate(u.starts_at)}`).join('\n');
  }
  if (found) {
    const list = filesFor(found.id);
    if (!list.length) return t('مفيش ملفات مرفوعة لمادة ' + found.name_ar + ' لحد دلوقتي.', 'No files uploaded for ' + found.name_en + ' yet.');
    return t('ملفات مادة ' + found.name_ar + ' (' + list.length + '):\n', 'Files in ' + found.name_en + ' (' + list.length + '):\n') + list.map(f => '• ' + f.title).join('\n') + t('\n\nتقدر تفتحها من تبويب المواد.', '\n\nOpen them from the Subjects tab.');
  }
  if (/ملف|ملفات|محاضر|سكشن|pdf|file|lecture|مذكرة|مذكره/i.test(s)) {
    return t('الملفات متقسمة على المواد كده:\n', 'Files by subject:\n') + subjects.map(x => `• ${ar ? x.name_ar : x.name_en}: ${filesFor(x.id).length}`).join('\n') + t('\n\nقول لي اسم المادة وأنا أوريك ملفاتها.', '\n\nName a subject and I will list its files.');
  }
  if (/ازاي|إزاي|استخدم|اسجل|أسجل|اعمل ايه|اعمل إيه|how|register|sign ?up|use/i.test(s)) {
    return t('التسجيل: اكتب اسمك وإيميلك وتليفونك والباسورد، افتح رابط التأكيد من إيميلك، ادخل، وبعدها الأدمن بيفعّل باقتك. بعد التفعيل كل ملفات المواد بتفتح.', 'Sign up with your name, email, phone and password, open the confirmation link from your email, sign in, and the admin activates your plan. After activation every lecture file opens.');
  }
  if (/نيوتن|newton|مشتق|derivative|تكامل|integral|حلقة|loop|مصفوف|array|فيثاغور|pythagor|اوم|ohm|احتكاك|friction|مسقط|orthographic|ذرة|atom|سماء|sky|ضوء|light|كسوف|eclipse|photosynth|بناء الضوئي|كتلة|mass|weight|وزن/i.test(s)) {
    const hit = FACTS.find(([re]) => re.test(s));
    if (hit) return ar ? hit[1] : hit[2];
  }
  return REFUSE;
}

function accountView() {
  return page(`${homeTrail()}${head(t('بياناتك', 'Your details'), t('حسابي', 'My account'), '', true)}
  <div class="form-card">
    <div class="account-line"><b>${t('الاسم', 'Name')}</b><span><bdi>${safe(profile?.full_name || '—')}</bdi></span></div>
    <div class="account-line"><b>${t('الإيميل', 'Email')}</b><span dir="ltr"><bdi>${safe(session?.user?.email || '')}</bdi></span></div>
    <div class="account-line"><b>${t('التليفون', 'Phone')}</b><span dir="ltr"><bdi>${safe(profile?.phone || '—')}</bdi></span></div>
    <div class="account-line"><b>${t('الباقة', 'Plan')}</b><span>${safe(planName(myPlan()))} · ${num(myPlan()?.price ?? 0)} ${t('جنيه', 'EGP')}</span></div>
    <div class="account-line"><b>${t('حالة الاشتراك', 'Subscription')}</b><span>${statusBadge(profile?.status)}</span></div>
    <div class="form-actions">${isAdmin() ? `<a class="btn secondary" href="#admin">${t('لوحة الأدمن', 'Admin dashboard')}</a>` : ''}<button class="btn secondary" type="button" data-action="signout">${t('تسجيل الخروج', 'Sign out')}</button></div>
  </div>
  <div class="form-card" style="margin-top:12px"><h2>${t('تعديل بياناتك', 'Edit your details')}</h2><p class="fine">${t('الاسم والتليفون بس. الباقة والحالة بيتغيروا من الأدمن.', 'Name and phone only. Plan and status are changed by the admin.')}</p>
  <form class="form-grid" data-form="profile" novalidate>${field('full-name', t('الاسم', 'Name'), 'text', 'autocomplete="name" maxlength="70"', profile?.full_name)}${field('phone', t('رقم التليفون', 'Phone number'), 'tel', 'dir="ltr" autocomplete="tel" maxlength="24"', profile?.phone)}${primary(t('حفظ', 'Save'), 'type="submit"')}</form><p class="status" id="profile-status" role="status"></p></div>`, 'warm');
}

/* ---------- لوحة الأدمن ---------- */
const adminLabels = () => ({
  lectures: t('المحاضرات', 'Lectures'),
  subjects: t('المواد', 'Subjects'),
  plans: t('الباقات', 'Plans'),
  members: t('الطلبة', 'Students'),
  schedule: t('المواعيد', 'Dates'),
  settings: t('التحكم', 'Controls')
});

function adminView() {
  if (!isAdmin()) return page(`${head(t('إدارة المنصة', 'Platform management'), t('لوحة الأدمن', 'Admin dashboard'), '', true)}${empty(t('الصفحة دي للأدمن بس', 'Admins only'), t('سجّل دخول بحساب عليه دور admin.', 'Sign in with an account that has the admin role.'), 'gear')}`, 'warm', 'narrow');
  const sections = adminLabels();
  return page(`${head(t('إدارة المنصة', 'Platform management'), t('لوحة الأدمن', 'Admin dashboard'), '', true)}
  <p class="fine view-note">${t('كل تغيير هنا بيتحفظ في قاعدة البيانات وبيوصل لكل الطلبة.', 'Every change here is saved in the database and reaches every student.')}</p>
  <div class="owner-tabs">${Object.entries(sections).map(([id, label]) => `<button class="btn secondary" type="button" data-admin-tab="${id}" aria-current="${id === adminTab}">${safe(label)}</button>`).join('')}</div>
  <section>${adminBody()}</section>
  <p class="status" id="admin-status" role="status"></p>`, 'warm');
}

function adminBody() {
  if (!subjects.length && adminTab === 'lectures') return empty(t('ضيف مادة الأول', 'Add a subject first'), t('الرفع محتاج مادة.', 'Uploading needs a subject.'), 'folder');
  if (adminTab === 'lectures') {
    const selected = subjects.find(s => s.id === adminSubject) || subjects[0];
    if (selected) adminSubject = selected.id;
    const list = selected ? filesFor(selected.id) : [];
    return `<div class="card owner-box"><h2>${t('رفع محاضرة PDF', 'Upload a PDF lecture')}</h2>
      <form data-form="upload" class="owner-fields" novalidate>
        ${selectField('choose-sub', t('المادة', 'Subject'), subjects.map(s => [s.id, subjectName(s)]), selected?.id)}
        <div class="field"><label for="pdf-file">${t('ملف المحاضرة', 'Lecture file')}</label><div class="file-select"><input id="pdf-file" name="pdf-file" type="file" accept="application/pdf,.pdf" aria-describedby="pdf-file-name pdf-file-error"><label class="file-pick" for="pdf-file">${icon('upload')}${t('اختار ملف PDF', 'Choose a PDF file')}</label><bdi class="fine" id="pdf-file-name">${t('مفيش ملف متحدد', 'No file selected')}</bdi></div><span class="field-error" id="pdf-file-error" aria-live="polite"></span></div>
        <div class="owner-fields cols">${field('pdf-order', t('رقم المحاضرة (اختياري)', 'Lecture number (optional)'), 'number', 'min="1" max="999" inputmode="numeric"')}${field('pdf-title', t('اسم يظهر للطلبة (اختياري)', 'Title shown to students (optional)'), 'text', 'maxlength="120"')}</div>
        ${primary(t('رفع', 'Upload'), 'type="submit"')}
      </form>
      <p class="fine">${t('لحد ' + num(MAX_MB) + ' ميجابايت، PDF بس. الملف بيروح على Supabase Storage والصف على قاعدة البيانات.', 'Up to ' + MAX_MB + ' MB, PDF only. The file goes to Supabase Storage and the row to the database.')}</p>
    </div>
    <div class="card owner-box"><h2>${t('ملفات المادة', 'Subject files')}</h2>
      <div class="owner-list">${list.map(f => `<div class="owner-item"><div><bdi>${safe(f.title)}</bdi><div class="fine">${f.lecture_no ? t('محاضرة', 'Lecture') + ' ' + num(f.lecture_no) : t('مواد إضافية', 'Additional')}${f.size_bytes ? ' · ' + (Math.round(f.size_bytes / 1048576 * 10) / 10) + ' MB' : ''}</div></div><button class="btn danger" type="button" data-delete-file="${safe(f.id)}">${t('حذف', 'Delete')}</button></div>`).join('')}${list.length ? '' : `<p class="fine">${t('مفيش ملفات في المادة دي.', 'No files in this subject.')}</p>`}</div>
    </div>`;
  }
  if (adminTab === 'subjects') {
    return `<div class="card owner-box"><h2>${t('إضافة مادة', 'Add a subject')}</h2><form data-form="add-subject" class="owner-fields" novalidate><div class="owner-fields cols">${field('subject-ar', t('الاسم بالعربي', 'Arabic name'), 'text', 'maxlength="80"')}${field('subject-en', t('الاسم بالإنجليزي', 'English name'), 'text', 'maxlength="80" dir="ltr"')}</div>${primary(t('إضافة', 'Add'), 'type="submit"')}</form></div>
    <div class="card owner-box"><h2>${t('المواد الحالية', 'Current subjects')}</h2><div class="owner-list">${subjects.map(s => `<form class="owner-item" data-form="edit-subject" data-id="${safe(s.id)}"><div class="owner-fields cols">${field('ar-' + s.id, t('بالعربي', 'Arabic'), 'text', 'maxlength="80" required', s.name_ar)}${field('en-' + s.id, t('بالإنجليزي', 'English'), 'text', 'maxlength="80" required dir="ltr"', s.name_en)}<label class="toggle-row"><input type="checkbox" name="visible" ${s.visible ? 'checked' : ''}><span>${t('ظاهرة للطلبة', 'Visible to students')}</span></label></div>${primary(t('حفظ', 'Save'), 'type="submit"')}</form>`).join('')}</div></div>`;
  }
  if (adminTab === 'plans') {
    return `<div class="grid plans">${plans.map(p => `<form class="card owner-box owner-fields" data-form="edit-plan" data-id="${safe(p.id)}"><h2>${safe(planName(p))}</h2>${field('plan-ar-' + p.id, t('الاسم بالعربي', 'Arabic name'), 'text', 'maxlength="55" required', p.name_ar)}${field('plan-en-' + p.id, t('الاسم بالإنجليزي', 'English name'), 'text', 'maxlength="55" required dir="ltr"', p.name_en)}${field('price-' + p.id, t('السعر بالجنيه', 'Price in EGP'), 'number', p.id === 'free' ? 'readonly min="0"' : 'required min="1" max="999999" step="1"', p.price)}<label class="toggle-row"><input type="checkbox" name="enabled" ${p.enabled ? 'checked' : ''}><span>${t('متاحة للتسجيل', 'Available for registration')}</span></label>${primary(t('حفظ الباقة', 'Save plan'), 'type="submit"')}</form>`).join('')}</div>
    ${notice(t('تغيير السعر مش بيغيّر باقة حد اتعمل قبل كده. التفعيل لسه يدوي من تبويب الطلبة.', 'Changing a price does not change anyone’s existing plan. Activation is still manual from the Students tab.'))}`;
  }
  if (adminTab === 'members') {
    return `<div class="card owner-box"><h2>${t('الطلبة', 'Students')}</h2>${field('member-search', t('ابحث بالاسم أو الإيميل أو التليفون', 'Search by name, email or phone'), 'search', 'autocomplete="off"')}<div id="member-list" class="member-grid" aria-live="polite">${memberList('')}</div></div>
    ${notice(t('«فعّل» بيفتح الملفات للطالب. «مستني» بيرجّعه لقائمة الانتظار. التغيير بيوصل على طول.', '“Activate” unlocks the files for that student. “Pending” puts them back in the queue. Changes apply immediately.'))}`;
  }
  if (adminTab === 'schedule') {
    return `<div class="card owner-box"><h2>${t('إضافة موعد', 'Add a date')}</h2><form data-form="add-schedule" class="owner-fields" novalidate>${field('schedule-title', t('العنوان', 'Title'), 'text', 'maxlength="120" required')}<div class="owner-fields cols">${selectField('schedule-subject', t('المادة (اختياري)', 'Subject (optional)'), [['', t('بدون مادة', 'No subject')]].concat(subjects.map(s => [s.id, subjectName(s)])), '')}${selectField('schedule-kind', t('النوع', 'Type'), [['lecture', t('محاضرة', 'Lecture')], ['exam', t('امتحان', 'Exam')], ['study', t('مذاكرة', 'Study')]], 'lecture')}${field('schedule-when', t('التاريخ والوقت', 'Date and time'), 'datetime-local', 'required dir="ltr"')}</div>${field('schedule-note', t('ملاحظة (اختياري)', 'Note (optional)'), 'text', 'maxlength="160"')}${primary(t('إضافة', 'Add'), 'type="submit"')}</form></div>
    <div class="card owner-box"><h2>${t('المواعيد', 'Dates')}</h2><div class="owner-list">${schedule.slice().sort((a, b) => new Date(a.starts_at) - new Date(b.starts_at)).map(r => `<div class="owner-item"><div><bdi>${safe(r.title)}</bdi><div class="fine">${safe(fmtDate(r.starts_at))}${r.subject_id ? ' · ' + safe(subjectName(subjects.find(s => s.id === r.subject_id))) : ''}</div></div><button class="btn danger" type="button" data-delete-schedule="${safe(r.id)}">${t('حذف', 'Delete')}</button></div>`).join('')}${schedule.length ? '' : `<p class="fine">${t('مفيش مواعيد.', 'No dates.')}</p>`}</div></div>`;
  }
  return `<div class="card owner-box"><h2>${t('مفاتيح التحكم', 'Site controls')}</h2><form data-form="settings" class="owner-fields">
    <label class="toggle-row"><input type="checkbox" name="schedule_on" ${settings.schedule_on !== false ? 'checked' : ''}><span>${t('المواعيد والجداول', 'Dates and schedules')}</span></label>
    <label class="toggle-row"><input type="checkbox" name="assistant_on" ${settings.assistant_on !== false ? 'checked' : ''}><span>${t('مساعد الأسئلة', 'Question assistant')}</span></label>
    <label class="toggle-row"><input type="checkbox" name="chat_on" ${settings.chat_on !== false ? 'checked' : ''}><span>${t('دردشة الكورس', 'Course chat')}</span></label>
    <div class="field"><label for="payment_note">${t('رسالة الدفع اللي تظهر للطالب المستني', 'Payment note shown to pending students')}</label><textarea id="payment_note" name="payment_note" rows="3" maxlength="500" style="background:#151b22;border:1px solid #45515d;border-radius:9px;padding:8px 10px;font-size:15px;min-height:88px">${safe(settings.payment_note || '')}</textarea><span class="field-error" id="payment_note-error"></span></div>
    ${primary(t('حفظ الإعدادات', 'Save settings'), 'type="submit"')}</form></div>`;
}

function memberList(search) {
  const term = digits(search).trim().toLowerCase();
  const rows = memberRows.filter(m => `${m.full_name} ${m.email || ''} ${digits(m.phone || '')}`.toLowerCase().includes(term));
  if (!rows.length) return `<p class="fine">${term ? t('مفيش نتائج', 'No results') : t('مفيش طلبة مسجّلين لسه', 'No students yet')}</p>`;
  return rows.map(m => `<div class="member-card"><div class="who"><strong><bdi>${safe(m.full_name || t('بدون اسم', 'No name'))}</bdi></strong><small dir="ltr"><bdi>${safe(m.email || '')}</bdi></small><small dir="ltr"><bdi>${safe(m.phone || '')}</bdi></small></div>
    <div class="row">${statusBadge(m.status)}<span class="fine">${safe(planName(plans.find(p => p.id === m.plan_id)))}</span>${m.role === 'admin' ? `<span class="badge">${t('أدمن', 'Admin')}</span>` : ''}</div>
    <div class="row"><select data-member-plan="${safe(m.id)}">${plans.map(p => `<option value="${safe(p.id)}" ${p.id === m.plan_id ? 'selected' : ''}>${safe(planName(p))}</option>`).join('')}</select>
    <button class="btn" type="button" data-member-status="active" data-id="${safe(m.id)}">${t('فعّل', 'Activate')}</button>
    <button class="btn secondary" type="button" data-member-status="pending" data-id="${safe(m.id)}">${t('مستني', 'Pending')}</button>
    <button class="btn danger" type="button" data-member-status="blocked" data-id="${safe(m.id)}">${t('وقف', 'Block')}</button></div></div>`).join('');
}

/* ---------- تحميل البيانات ---------- */
let memberRows = [];
let recoveryMode = false;

async function loadPlans() {
  const { data, error } = await sb.from('plans').select('id,name_ar,name_en,price,enabled,sort').order('sort');
  if (error) throw error;
  plans = data || [];
}

async function loadMember() {
  const uid = session.user.id;
  const [p, s, f, sc, st, pr, fv] = await Promise.all([
    sb.from('profiles').select('id,full_name,email,phone,status,role,plan_id,created_at').eq('id', uid).maybeSingle(),
    sb.from('subjects').select('id,slug,name_ar,name_en,icon,visible,sort').order('sort'),
    sb.from('files').select('id,subject_id,title,storage_path,lecture_no,size_bytes,created_at').order('created_at'),
    sb.from('schedule').select('id,title,subject_id,starts_at,kind,note').order('starts_at'),
    sb.from('settings').select('schedule_on,assistant_on,chat_on,payment_note').eq('id', 1).maybeSingle(),
    sb.from('progress').select('file_id,status').eq('user_id', uid),
    sb.from('favorites').select('file_id').eq('user_id', uid)
  ]);
  const first = [p, s, f, sc, st, pr, fv].find(r => r.error);
  if (first) throw first.error;
  profile = p.data || null;
  subjects = s.data || [];
  files = f.data || [];
  schedule = sc.data || [];
  if (st.data) settings = st.data;
  progress = new Map((pr.data || []).map(r => [r.file_id, r.status]));
  favorites = new Set((fv.data || []).map(r => r.file_id));
  await loadPlans();
  if (profile?.role === 'admin') await loadMembers();
}

async function loadMembers() {
  const { data, error } = await sb.from('profiles').select('id,full_name,email,phone,plan_id,status,role,created_at').order('created_at', { ascending: false });
  if (error) throw error;
  memberRows = data || [];
}

/* ---------- شاشات إضافية ---------- */
function welcomeView() {
  const text = t(...WELCOME).split('01025956890').map(safe).join('<a href="https://wa.me/201025956890" target="_blank" rel="noopener noreferrer" dir="ltr">01025956890</a>').replace('🙄🙂', '<bdi dir="ltr" class="faces"><span class="face up">🙄</span><span class="face smile">🙂</span></bdi>');
  return page(`<article class="hero">${art('hero-drawing')}${watermark}${kicker(t('أول زيارة', 'First visit'))}<h1 lang="ar">${PLATFORM}</h1><p>${text}</p>${primary(t('ادخل على الرئيسية', 'Go to home'), 'type="button" data-action="home"')}</article>`, 'warm welcome');
}

function resetView() {
  return page(`${trail('signin', t('تسجيل الدخول', 'Sign in'))}${head(t('باسورد جديد', 'New password'), t('اختار باسورد جديد', 'Choose a new password'), '', true)}
  <div class="form-card"><form class="form-grid" data-form="new-password" novalidate>${field('password', t('الباسورد الجديد', 'New password'), 'password', 'autocomplete="new-password" minlength="8" maxlength="128"')}${field('confirm', t('تأكيد الباسورد', 'Confirm password'), 'password', 'autocomplete="new-password" maxlength="128"')}${primary(t('حفظ الباسورد', 'Save password'), 'type="submit"')}</form>${authNotice ? banner(authNotice) : ''}</div>`, 'warm', 'narrow');
}

function notFound() {
  return page(`${homeTrail()}${empty(t('الصفحة مش موجودة', 'Page not found'), t('ارجع للرئيسية.', 'Go back home.'))}`, 'warm', 'narrow');
}

/* ---------- الرسم ---------- */
function render(focus = false, keep = false) {
  const route = currentRoute();
  const carry = keep
    ? [...app.querySelectorAll('input:not([type=file]),textarea,select')].filter(e => e.id).map(e => [e.id, e.type, e.value, e.checked])
    : [];
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  language.querySelectorAll('span').forEach(el => el.classList.toggle('active', el.textContent.toLowerCase() === lang));
  language.setAttribute('aria-label', t('تغيير اللغة إلى الإنجليزية', 'Switch language to Arabic'));
  const signedIn = Boolean(session?.user);
  signout.hidden = !signedIn;
  signout.title = t('تسجيل الخروج', 'Sign out');
  signout.setAttribute('aria-label', t('تسجيل الخروج', 'Sign out'));
  signout.innerHTML = icon('exit');
  accountBtn.hidden = !signedIn;
  bell.hidden = !signedIn;
  const dot = bell.querySelector('.dot');
  if (dot) dot.hidden = !signedIn || !newFiles().length;

  let html;
  if (!CONFIGURED) html = setupView();
  else if (!booted) html = bootView();
  else if (recoveryMode) html = resetView();
  else if (!signedIn) {
    if (route === 'signin') html = signin();
    else if (route === 'verify') html = verify();
    else if (route === 'plans') html = pricing();
    else html = reg();
  } else if (!profile) html = profileMissing();
  else {
    const r = route || (readLS('welcomed', false) ? 'home' : 'welcome');
    if (r === 'welcome') html = welcomeView();
    else if (r === 'home') html = dashboard();
    else if (r === 'subjects') html = subjectIndex();
    else if (r.startsWith('subject/')) html = subjectView(r.slice(8));
    else if (r === 'schedule' && settings.schedule_on !== false) html = scheduleView();
    else if (r === 'assistant' && settings.assistant_on !== false) html = chatView(true);
    else if (r === 'chat' && settings.chat_on !== false) html = chatView(false);
    else if (r === 'favorites') html = favoritesView();
    else if (r === 'notifications') html = notificationsView();
    else if (r === 'plans') html = pricing();
    else if (r === 'account') html = accountView();
    else if (r === 'admin') html = adminView();
    else if (r === 'signin' || r === 'register') html = dashboard();
    else html = notFound();
  }
  app.innerHTML = html;
  carry.forEach(([id, type, val, checked]) => {
    const el = document.getElementById(id);
    if (el && el.type === type) { if (type === 'radio' || type === 'checkbox') el.checked = checked; else el.value = val; }
  });
  const ms = document.getElementById('member-search');
  if (ms && ms.value) document.querySelector('#member-list').innerHTML = memberList(ms.value);
  if (focus) { scrollTo(0, 0); app.focus({ preventScroll: true }); }
  scrollChat();
}

function scrollChat() {
  const box = document.querySelector('#chat-log');
  if (box) box.scrollTop = box.scrollHeight;
}

function fieldError(id, text) {
  const el = document.getElementById(id);
  if (el) { el.setAttribute('aria-invalid', 'true'); const node = document.getElementById(id + '-error'); if (node) node.textContent = text; }
  return el;
}
function clearError(el) {
  if (!el?.id) return;
  el.removeAttribute('aria-invalid');
  const node = document.getElementById(el.id + '-error');
  if (node) node.textContent = '';
}
function setStatus(text, isError = false) {
  const out = document.querySelector('#file-status') || document.querySelector('#admin-status') || document.querySelector('#profile-status') || document.querySelector('#chat-error');
  if (out) { out.textContent = text; out.style.color = isError ? 'var(--danger)' : ''; }
}

/* ---------- رسائل الخطأ ---------- */
function arabicError(e) {
  const m = String(e?.message || e || '');
  if (/Invalid login credentials/i.test(m)) return t('الإيميل أو الباسورد مش صح.', 'Wrong email or password.');
  if (/Email not confirmed/i.test(m)) return t('لازم تأكد إيميلك الأول من الرابط اللي بعتناه.', 'Confirm your email from the link we sent first.');
  if (/User already registered/i.test(m)) return t('الإيميل ده متسجل قبل كده. جرّب تسجيل الدخول.', 'That email is already registered. Try signing in.');
  if (/Password should be at least/i.test(m)) return t('الباسورد قصير. لازم ٦ حروف على الأقل.', 'Password is too short. Use at least 6 characters.');
  if (/For security purposes|rate limit|Too many requests/i.test(m)) return t('محاولات كتير ورا بعض. استنى دقيقة وجرّب تاني.', 'Too many attempts. Wait a minute and try again.');
  if (/Failed to fetch|NetworkError|Load failed/i.test(m)) return t('مش قادر أوصل للسيرفر. اتأكد من النت ومن إعدادات config.js.', 'Cannot reach the server. Check your connection and config.js.');
  if (/row-level security|permission denied|not authorized|Unauthorized/i.test(m)) return t('مش مسموح لحسابك يعمل العملية دي.', 'Your account is not allowed to do that.');
  if (/Bucket not found/i.test(m)) return t('الـ bucket مش موجود. اتبع خطوة ٣ في SETUP.md.', 'The bucket does not exist. Follow step 3 in SETUP.md.');
  if (/already exists|Duplicate/i.test(m)) return t('فيه ملف أو صف بنفس الاسم بالفعل.', 'A file or row with that name already exists.');
  if (/Invalid API key|apikey/i.test(m)) return t('مفتاح Supabase مش صح. راجع config.js.', 'The Supabase key is wrong. Check config.js.');
  return m || t('حصل خطأ غير متوقع.', 'Something went wrong.');
}

/* ---------- الحساب ---------- */
function setBusy(form, on) {
  form.querySelectorAll('button[type=submit]').forEach(b => { b.disabled = on; });
}

async function afterLogin() {
  await loadMember();
  if (settings.chat_on !== false) subscribeChat();
  subscribeFiles();
}

async function doSignUp(form) {
  const get = id => String(form.elements.namedItem(id)?.value ?? '').trim();
  const fullName = get('full-name');
  const email = get('email').toLowerCase();
  const phone = digits(get('phone')).replace(/[\s().-]/g, '');
  const pass = form.elements.password.value;
  const confirm = form.elements.confirm.value;
  const planId = get('plan') || 'free';
  const errs = [];
  const check = (ok, id, hint) => { if (!ok) errs.push(fieldError(id, hint)); };
  check(fullName.length >= 2, 'full-name', t('اكتب اسم من حرفين على الأقل.', 'Enter at least two characters.'));
  check(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email), 'email', t('اكتب إيميل بصيغة زي name@example.com.', 'Enter an email like name@example.com.'));
  check(/^\+?\d{8,15}$/.test(phone), 'phone', t('اكتب رقم صحيح بين ٨ و١٥ رقم.', 'Enter a valid phone number with 8 to 15 digits.'));
  check(pass.trim().length >= 8, 'password', t('اكتب ٨ حروف أو أكتر.', 'Use at least eight characters.'));
  check(Boolean(confirm) && pass === confirm, 'confirm', t('تأكيد الباسورد لازم يطابق الباسورد.', 'The passwords must match.'));
  if (errs.length) { errs[0]?.focus(); return; }

  setBusy(form, true);
  authNotice = '';
  try {
    const { data, error } = await sb.auth.signUp({
      email, password: pass,
      options: {
        data: { full_name: fullName, phone, plan_id: planId },
        emailRedirectTo: location.origin + location.pathname
      }
    });
    if (error) throw error;
    if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
      throw new Error(t('الإيميل ده متسجل قبل كده. جرّب تسجيل الدخول.', 'That email is already registered. Try signing in.'));
    }
    if (data.session) {
      session = data.session;
      await afterLogin();
      saveLS('welcomed', false);
      nav('welcome');
    } else {
      saveLS('pendingEmail', email);
      authNotice = t('بعتنا رابط تأكيد على ' + email + '. افتحه وبعدها ادخل.', 'We sent a confirmation link to ' + email + '. Open it, then sign in.');
      nav('verify');
    }
  } catch (e) {
    authNotice = arabicError(e);
    render(false, true);
  } finally {
    setBusy(form, false);
  }
}

async function doSignIn(form) {
  const email = String(form.elements.namedItem('email')?.value ?? '').trim().toLowerCase();
  const pass = form.elements.password.value;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { fieldError('email', t('اكتب إيميلك.', 'Enter your email.'))?.focus(); return; }
  if (!pass) { fieldError('password', t('اكتب الباسورد.', 'Enter your password.'))?.focus(); return; }
  setBusy(form, true);
  authNotice = '';
  try {
    const { data, error } = await sb.auth.signInWithPassword({ email, password: pass });
    if (error) throw error;
    session = data.session;
    await afterLogin();
    nav(profile && !readLS('welcomed', false) ? 'welcome' : 'home');
  } catch (e) {
    fieldError('password', arabicError(e));
    authNotice = '';
    document.getElementById('password')?.focus();
  } finally {
    setBusy(form, false);
  }
}

async function doSignOut() {
  try { await sb.auth.signOut(); } catch { /* ignore */ }
  unsubscribeChat();
  unsubscribeFiles();
  session = null; profile = null; subjects = []; files = []; schedule = []; messages = []; memberRows = []; askLog = [];
  recoveryMode = false;
  authNotice = '';
  await loadPlans().catch(() => {});
  nav('register');
  render(true);
}

async function doResend() {
  const email = session?.user?.email || readLS('pendingEmail', '');
  if (!email) { nav('signin'); return; }
  try {
    const { error } = await sb.auth.resend({ type: 'signup', email });
    if (error) throw error;
    authNotice = t('بعتنالك رابط تاني على ' + email + '.', 'We sent another link to ' + email + '.');
  } catch (e) {
    authNotice = arabicError(e);
  }
  render();
}

async function doPasswordReset(form) {
  const email = String(form?.elements?.namedItem('email')?.value ?? '').trim().toLowerCase();
  if (!email) { authNotice = t('اكتب إيميلك الأول في خانة الإيميل، وبعدها اضغط «نسيت الباسورد».', 'Type your email first, then press “Forgot password”.'); render(false, true); return; }
  try {
    const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname });
    if (error) throw error;
    authNotice = t('لو الإيميل متسجل، وصلك رابط تغيير الباسورد.', 'If that email is registered, a reset link is on its way.');
  } catch (e) {
    authNotice = arabicError(e);
  }
  render(false, true);
}

async function doNewPassword(form) {
  const pass = form.elements.password.value;
  const confirm = form.elements.confirm.value;
  if (pass.trim().length < 8) { fieldError('password', t('اكتب ٨ حروف أو أكتر.', 'Use at least eight characters.'))?.focus(); return; }
  if (pass !== confirm) { fieldError('confirm', t('الباسورد مش متطابق.', 'The passwords do not match.'))?.focus(); return; }
  setBusy(form, true);
  try {
    const { error } = await sb.auth.updateUser({ password: pass });
    if (error) throw error;
    recoveryMode = false;
    authNotice = t('الباسورد اتغيّر. تقدر تدخل بيه دلوقتي.', 'Password updated. You can sign in with it now.');
    if (session?.user) await afterLogin();
    nav(session?.user ? 'home' : 'signin');
  } catch (e) {
    authNotice = arabicError(e);
    render();
  } finally {
    setBusy(form, false);
  }
}

async function doProfile(form) {
  const fullName = String(form.elements.namedItem('full-name')?.value ?? '').trim();
  const phone = digits(String(form.elements.namedItem('phone')?.value ?? '')).replace(/[\s().-]/g, '');
  if (fullName.length < 2) { fieldError('full-name', t('اكتب اسم من حرفين على الأقل.', 'Enter at least two characters.'))?.focus(); return; }
  if (!/^\+?\d{8,15}$/.test(phone)) { fieldError('phone', t('اكتب رقم صحيح بين ٨ و١٥ رقم.', 'Enter a valid phone number.'))?.focus(); return; }
  setBusy(form, true);
  try {
    const { error } = await sb.rpc('update_my_profile', { p_full_name: fullName, p_phone: phone });
    if (error) throw error;
    profile.full_name = fullName;
    profile.phone = phone;
    setStatus(t('اتحفظ.', 'Saved.'));
  } catch (e) {
    setStatus(arabicError(e), true);
  } finally {
    setBusy(form, false);
  }
}

/* ---------- الملفات ---------- */
function cleanFileName(name) {
  return String(name).replace(/[\\/]/g, '-').replace(/^\.+/, '').trim().slice(0, 160);
}

async function uploadLecture(form) {
  const subId = String(form.elements.namedItem('choose-sub')?.value ?? '');
  const subject = subjects.find(s => s.id === subId);
  const input = form.elements.namedItem('pdf-file');
  const file = input?.files?.[0];
  const orderRaw = String(form.elements.namedItem('pdf-order')?.value ?? '').trim();
  const titleRaw = String(form.elements.namedItem('pdf-title')?.value ?? '').trim();
  if (!subject) { setStatus(t('اختار مادة.', 'Choose a subject.'), true); return; }
  if (!file) { fieldError('pdf-file', t('اختار ملف PDF.', 'Choose a PDF file.'))?.focus(); return; }
  if (!file.name.toLowerCase().endsWith('.pdf')) { fieldError('pdf-file', t('الملف لازم يكون PDF.', 'The file must be a PDF.'))?.focus(); return; }
  if (!file.size || file.size > MAX_MB * 1024 * 1024) { fieldError('pdf-file', t('حجم الملف لازم يكون لحد ' + MAX_MB + ' ميجابايت.', 'The file must be up to ' + MAX_MB + ' MB.'))?.focus(); return; }
  const order = orderRaw ? Number(orderRaw) : null;
  if (order !== null && (!Number.isInteger(order) || order < 1 || order > 999)) { fieldError('pdf-order', t('اكتب رقم من ١ إلى ٩٩٩.', 'Enter a number from 1 to 999.'))?.focus(); return; }

  setBusy(form, true);
  setStatus(t('بيرفع…', 'Uploading…'));
  const path = `${subject.slug}/${cleanFileName(file.name)}`;
  try {
    if (await file.slice(0, 5).text() !== '%PDF-') throw new Error(t('الملف مش PDF صحيح.', 'This file is not a valid PDF.'));
    const up = await sb.storage.from(BUCKET).upload(path, file, { contentType: 'application/pdf', upsert: false, cacheControl: '3600' });
    if (up.error) throw up.error;
    const ins = await sb.from('files').insert({
      subject_id: subject.id,
      title: titleRaw || file.name,
      storage_path: path,
      lecture_no: order,
      size_bytes: file.size,
      uploaded_by: session.user.id
    }).select('id,subject_id,title,storage_path,lecture_no,size_bytes').single();
    if (ins.error) {
      await sb.storage.from(BUCKET).remove([path]);
      throw ins.error;
    }
    files.push(ins.data);
    adminSubject = subject.id;
    render();
    setStatus(t('تم رفع المحاضرة، وظاهرة لكل الطلبة.', 'Lecture uploaded and visible to every student.'));
  } catch (e) {
    setStatus(arabicError(e), true);
  } finally {
    setBusy(form, false);
  }
}

async function deleteLecture(id) {
  const row = files.find(f => f.id === id);
  if (!row) return;
  if (!window.confirm(t('هتحذف «' + row.title + '» من التخزين وقاعدة البيانات. متأكد؟', 'Delete “' + row.title + '” from storage and the database?'))) return;
  setStatus(t('بيحذف…', 'Deleting…'));
  try {
    const rm = await sb.storage.from(BUCKET).remove([row.storage_path]);
    if (rm.error) throw rm.error;
    const del = await sb.from('files').delete().eq('id', id);
    if (del.error) throw del.error;
    files = files.filter(f => f.id !== id);
    render();
    setStatus(t('الملف اتحذف.', 'File deleted.'));
  } catch (e) {
    setStatus(arabicError(e), true);
  }
}

/* ---------- الدردشة ---------- */
async function loadMessages() {
  const { data, error } = await sb.from('messages').select('id,body,author_id,author_name,created_at').order('created_at', { ascending: true }).limit(200);
  if (error) throw error;
  messages = data || [];
}

function subscribeChat() {
  if (!sb || chatChannel) return;
  chatChannel = sb.channel('public:messages')
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages' }, payload => {
      const row = payload.new;
      if (!row || messages.some(m => m.id === row.id)) return;
      messages.push(row);
      const box = document.querySelector('#chat-log');
      if (box && currentRoute() === 'chat') { box.innerHTML = drawMessages(messages); scrollChat(); }
    })
    .subscribe();
}

function unsubscribeChat() {
  if (chatChannel) { try { sb.removeChannel(chatChannel); } catch { /* ignore */ } chatChannel = null; }
}

function subscribeFiles() {
  if (!sb || fileChannel) return;
  fileChannel = sb.channel('public:files')
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'files' }, payload => {
      const row = payload.new;
      if (!row || files.some(f => f.id === row.id)) return;
      files.push(row);
      toast(t('نزلت محاضرة جديدة: ', 'New lecture: ') + row.title);
      const dot = bell.querySelector('.dot');
      if (dot) dot.hidden = false;
      if (['home', 'subjects', 'notifications'].includes(currentRoute())) render();
    })
    .subscribe();
}

function unsubscribeFiles() {
  if (fileChannel) { try { sb.removeChannel(fileChannel); } catch { /* ignore */ } fileChannel = null; }
}

async function sendChat(form) {
  const body = String(form.elements.namedItem('message')?.value ?? '').trim();
  if (!body) return;
  const btn = form.querySelector('button[type=submit]');
  if (btn) btn.disabled = true;
  try {
    const { data, error } = await sb.from('messages').insert({
      body: body.slice(0, 500),
      author_id: session.user.id,
      author_name: profile?.full_name || t('طالب', 'Student')
    }).select('id,body,author_id,author_name,created_at').single();
    if (error) throw error;
    if (!messages.some(m => m.id === data.id)) messages.push(data);
    const box = document.querySelector('#chat-log');
    if (box) { box.innerHTML = drawMessages(messages); scrollChat(); }
    form.reset();
    document.getElementById('message')?.focus();
  } catch (e) {
    const out = document.querySelector('#chat-error');
    if (out) out.textContent = arabicError(e);
  } finally {
    if (btn) btn.disabled = false;
  }
}

function ask(form) {
  const text = String(form.elements.namedItem('message')?.value ?? '').trim();
  if (!text) return;
  askLog = [...askLog, { mine: true, text }, { mine: false, text: answer(text) }].slice(-80);
  const box = document.querySelector('#chat-log');
  if (box) { box.innerHTML = drawMessages(askLog.map(m => ({ body: m.text, author_id: m.mine ? session.user.id : 'assistant', author_name: t('المساعد', 'Assistant') }))); scrollChat(); }
  form.reset();
  document.getElementById('message')?.focus();
}

/* ---------- إجراءات الأدمن ---------- */
async function addSubject(form) {
  const ar = String(form.elements.namedItem('subject-ar')?.value ?? '').trim();
  const en = String(form.elements.namedItem('subject-en')?.value ?? '').trim();
  if (ar.length < 2) { fieldError('subject-ar', t('اكتب اسم المادة.', 'Enter the subject name.'))?.focus(); return; }
  if (en.length < 2) { fieldError('subject-en', t('اكتب اسم المادة.', 'Enter the subject name.'))?.focus(); return; }
  const base = en.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'subject';
  let slug = base, n = 1;
  while (subjects.some(s => s.slug === slug)) { slug = `${base}-${++n}`; }
  setBusy(form, true);
  try {
    const { data, error } = await sb.from('subjects').insert({ slug, name_ar: ar, name_en: en, icon: 'book', sort: (subjects.at(-1)?.sort ?? 0) + 1 }).select('id,slug,name_ar,name_en,icon,visible,sort').single();
    if (error) throw error;
    subjects.push(data);
    render();
    setStatus(t('المادة اتضافت.', 'Subject added.'));
  } catch (e) {
    setStatus(arabicError(e), true);
  } finally {
    setBusy(form, false);
  }
}

async function editSubject(form) {
  const id = form.dataset.id;
  const ar = String(form.elements.namedItem('ar-' + id)?.value ?? '').trim();
  const en = String(form.elements.namedItem('en-' + id)?.value ?? '').trim();
  if (!ar || !en) return;
  const visible = Boolean(form.elements.namedItem('visible')?.checked);
  try {
    const { error } = await sb.from('subjects').update({ name_ar: ar, name_en: en, visible }).eq('id', id);
    if (error) throw error;
    const s = subjects.find(x => x.id === id);
    if (s) Object.assign(s, { name_ar: ar, name_en: en, visible });
    setStatus(t('اتحفظ.', 'Saved.'));
  } catch (e) {
    setStatus(arabicError(e), true);
  }
}

async function editPlan(form) {
  const id = form.dataset.id;
  const ar = String(form.elements.namedItem('plan-ar-' + id)?.value ?? '').trim();
  const en = String(form.elements.namedItem('plan-en-' + id)?.value ?? '').trim();
  const price = id === 'free' ? 0 : Number(form.elements.namedItem('price-' + id)?.value);
  const enabled = Boolean(form.elements.namedItem('enabled')?.checked);
  if (!ar || !en || !Number.isInteger(price) || (id !== 'free' && (price < 1 || price > 999999))) { setStatus(t('راجع البيانات.', 'Check the values.'), true); return; }
  try {
    const { error } = await sb.from('plans').update({ name_ar: ar, name_en: en, price, enabled }).eq('id', id);
    if (error) throw error;
    const p = plans.find(x => x.id === id);
    if (p) Object.assign(p, { name_ar: ar, name_en: en, price, enabled });
    setStatus(t('اتحفظ.', 'Saved.'));
  } catch (e) {
    setStatus(arabicError(e), true);
  }
}

async function setMemberStatus(id, status) {
  try {
    const { error } = await sb.from('profiles').update({ status }).eq('id', id);
    if (error) throw error;
    const row = memberRows.find(m => m.id === id);
    if (row) row.status = status;
    render();
    setStatus(t('حالة الحساب اتغيرت.', 'Account status updated.'));
  } catch (e) {
    setStatus(arabicError(e), true);
  }
}

async function setMemberPlan(id, planId) {
  const plan = plans.find(p => p.id === planId);
  const patch = { plan_id: planId };
  if (plan && plan.price === 0) patch.status = 'active';
  try {
    const { error } = await sb.from('profiles').update(patch).eq('id', id);
    if (error) throw error;
    const row = memberRows.find(m => m.id === id);
    if (row) Object.assign(row, patch);
    render();
    setStatus(t('باقة الطالب اتغيرت.', 'Student plan updated.'));
  } catch (e) {
    setStatus(arabicError(e), true);
  }
}

async function addSchedule(form) {
  const title = String(form.elements.namedItem('schedule-title')?.value ?? '').trim();
  const when = String(form.elements.namedItem('schedule-when')?.value ?? '').trim();
  const subjectId = String(form.elements.namedItem('schedule-subject')?.value ?? '') || null;
  const note = String(form.elements.namedItem('schedule-note')?.value ?? '').trim();
  const kind = String(form.elements.namedItem('schedule-kind')?.value ?? 'lecture');
  if (title.length < 2) { fieldError('schedule-title', t('اكتب عنوان الموعد.', 'Enter a title.'))?.focus(); return; }
  const date = new Date(when);
  if (!when || Number.isNaN(date.getTime())) { fieldError('schedule-when', t('اختار تاريخ ووقت صحيح.', 'Pick a valid date and time.'))?.focus(); return; }
  setBusy(form, true);
  try {
    const { data, error } = await sb.from('schedule').insert({ title, subject_id: subjectId, starts_at: date.toISOString(), kind, note: note || null }).select('id,title,subject_id,starts_at,kind,note').single();
    if (error) throw error;
    schedule.push(data);
    render();
    setStatus(t('الموعد اتضاف.', 'Date added.'));
  } catch (e) {
    setStatus(arabicError(e), true);
  } finally {
    setBusy(form, false);
  }
}

async function deleteSchedule(id) {
  if (!window.confirm(t('هتحذف الموعد ده؟', 'Delete this date?'))) return;
  try {
    const { error } = await sb.from('schedule').delete().eq('id', id);
    if (error) throw error;
    schedule = schedule.filter(r => r.id !== id);
    render();
    setStatus(t('الموعد اتحذف.', 'Date deleted.'));
  } catch (e) {
    setStatus(arabicError(e), true);
  }
}

async function saveSettings(form) {
  const patch = {
    schedule_on: Boolean(form.elements.namedItem('schedule_on')?.checked),
    assistant_on: Boolean(form.elements.namedItem('assistant_on')?.checked),
    chat_on: Boolean(form.elements.namedItem('chat_on')?.checked),
    payment_note: String(form.elements.namedItem('payment_note')?.value ?? '').trim() || null,
    updated_at: new Date().toISOString()
  };
  try {
    const { error } = await sb.from('settings').update(patch).eq('id', 1);
    if (error) throw error;
    settings = { ...settings, ...patch };
    setStatus(t('الإعدادات اتحفظت.', 'Settings saved.'));
  } catch (e) {
    setStatus(arabicError(e), true);
  }
}

/* ---------- الأحداث ---------- */
language.addEventListener('click', () => { lang = lang === 'ar' ? 'en' : 'ar'; saveLS('lang', lang); render(false, true); });
signout.addEventListener('click', () => { doSignOut(); });
accountBtn.addEventListener('click', () => nav('account'));
bell.addEventListener('click', () => nav('notifications'));
document.addEventListener('keydown', e => { if (e.key === 'Escape' && viewerId) closeViewer(); });

window.addEventListener('hashchange', async () => {
  if (currentRoute() === 'chat' && session && settings.chat_on !== false) {
    try { await loadMessages(); } catch { /* ignore */ }
  }
  render(true);
});

app.addEventListener('input', e => {
  clearError(e.target);
  if (e.target.id === 'member-search') {
    const list = document.querySelector('#member-list');
    if (list) list.innerHTML = memberList(e.target.value);
  }
  if (e.target.id === 'subject-search') {
    searchQuery = e.target.value;
    const list = document.querySelector('#subject-list');
    if (list) list.innerHTML = subjectRows(searchQuery);
  }
});

app.addEventListener('change', e => {
  const el = e.target;
  if (el.id === 'pdf-file') {
    const name = document.querySelector('#pdf-file-name');
    if (name) name.textContent = el.files?.[0]?.name ?? t('مفيش ملف متحدد', 'No file selected');
  }
  if (el.id === 'choose-sub' && adminTab === 'lectures') {
    adminSubject = el.value;
    render();
    document.getElementById('choose-sub')?.focus();
  }
  if (el.dataset.memberPlan) setMemberPlan(el.dataset.memberPlan, el.value);
});

app.addEventListener('click', async e => {
  const target = e.target.closest('[data-file],[data-action],[data-admin-tab],[data-delete-file],[data-delete-schedule],[data-member-status],[data-example],[data-fav],[data-done],[data-close-viewer],[data-cal]');
  if (!target) return;
  if (target.dataset.file) { e.preventDefault(); await openViewer(target.dataset.file); return; }
  if (target.dataset.fav) { e.preventDefault(); await toggleFavorite(target.dataset.fav); return; }
  if (target.dataset.done) {
    e.preventDefault();
    const id = target.dataset.done;
    const next = progress.get(id) === 'done' ? 'seen' : 'done';
    await setProgress(id, next);
    if (next === 'done') toast(t('تمام، اتعلّمت كمذاكرة.', 'Marked as done.'));
    return;
  }
  if (target.dataset.closeViewer) { closeViewer(); return; }
  if (target.dataset.cal) {
    calendarMonth = new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() + Number(target.dataset.cal), 1);
    render();
    return;
  }
  if (target.dataset.action === 'mark-read') {
    notifSeen = Date.now();
    saveLS('notifSeen', notifSeen);
    render();
    toast(t('كل الإشعارات اتقريت.', 'All notifications read.'));
    return;
  }
  const action = target.dataset.action;
  if (action === 'home') { saveLS('welcomed', true); nav('home'); return; }
  if (action === 'retry') { boot(); return; }
  if (action === 'signout') { await doSignOut(); return; }
  if (action === 'resend') { await doResend(); return; }
  if (action === 'refresh') { try { await loadMember(); } catch (err) { authNotice = arabicError(err); } render(); return; }
  if (action === 'reset-password') { await doPasswordReset(document.querySelector('[data-form=signin]')); return; }
  if (target.dataset.adminTab) { adminTab = target.dataset.adminTab; render(); document.querySelector('[aria-current=true]')?.focus(); return; }
  if (target.dataset.deleteFile) { await deleteLecture(target.dataset.deleteFile); return; }
  if (target.dataset.deleteSchedule) { await deleteSchedule(target.dataset.deleteSchedule); return; }
  if (target.dataset.memberStatus) { await setMemberStatus(target.dataset.id, target.dataset.memberStatus); return; }
  if (target.dataset.example) {
    const input = document.querySelector('#message');
    if (input) { input.value = target.dataset.example; document.querySelector('[data-form=ask]')?.requestSubmit(); }
  }
});

app.addEventListener('submit', async e => {
  const form = e.target;
  const kind = form.dataset.form;
  if (!kind) return;
  e.preventDefault();
  if (kind === 'register') return doSignUp(form);
  if (kind === 'signin') return doSignIn(form);
  if (kind === 'new-password') return doNewPassword(form);
  if (kind === 'profile') return doProfile(form);
  if (kind === 'ask') return ask(form);
  if (kind === 'chat') return sendChat(form);
  if (!isAdmin()) return;
  if (kind === 'upload') return uploadLecture(form);
  if (kind === 'add-subject') return addSubject(form);
  if (kind === 'edit-subject') return editSubject(form);
  if (kind === 'edit-plan') return editPlan(form);
  if (kind === 'add-schedule') return addSchedule(form);
  if (kind === 'settings') return saveSettings(form);
});

/* ---------- التشغيل ---------- */
function cleanAuthHash() {
  const h = location.hash;
  if (!h) return;
  if (!/access_token|refresh_token|error_description|error_code|type=(signup|recovery|invite|magiclink)/.test(h)) return;
  const err = h.match(/error_description=([^&]*)/);
  if (err) authNotice = decodeURIComponent(err[1].replace(/\+/g, ' '));
  if (/type=recovery/.test(h)) recoveryMode = true;
  history.replaceState(null, '', location.pathname + location.search + (recoveryMode ? '#reset' : ''));
}

async function boot() {
  booted = false;
  bootError = '';
  render();
  if (!CONFIGURED) { booted = true; render(); return; }
  try {
    const { data, error } = await sb.auth.getSession();
    if (error) throw error;
    session = data?.session ?? null;
    cleanAuthHash();
    if (session?.user) await afterLogin();
    else await loadPlans();
  } catch (e) {
    bootError = arabicError(e);
  }
  booted = true;
  if (session?.user && currentRoute() === 'chat' && settings.chat_on !== false) {
    try { await loadMessages(); } catch { /* ignore */ }
  }
  render();
}

if (sb) {
  sb.auth.onAuthStateChange((event, s) => {
    if (event === 'SIGNED_OUT') {
      session = null; profile = null; unsubscribeChat(); render(true); return;
    }
    if (event === 'PASSWORD_RECOVERY') {
      session = s ?? session; recoveryMode = true; booted = true; render(true); return;
    }
    if (s?.user) {
      const changed = s.user.id !== session?.user?.id;
      session = s;
      if (changed && booted) {
        afterLogin().then(() => { if (recoveryMode) render(true); else nav(profile && !readLS('welcomed', false) ? 'welcome' : 'home'); }).catch(() => render(true));
      }
    }
  });
}

if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  });
}

boot();
