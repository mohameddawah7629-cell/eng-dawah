-- =========================================================
-- مهندس ولكن | 𝐸𝑁𝐺.. 𝐷𝐴𝑊𝐴𝐇
-- بيانات البداية: المواد العشر + ملفات المحاضرات الموجودة.
-- شغّل الملف ده بعد schema.sql.
-- مسارات التخزين هنا هي نفسها اللي سكريبت scripts/upload-lectures.mjs بيرفع عليها.
-- =========================================================

-- ---------- المواد ----------
insert into public.subjects (slug, name_ar, name_en, icon, visible, sort) values
  ('programming', 'البرمجة الهيكلية', 'Structured Programming', 'code', true, 1),
  ('drawing', 'الرسم الهندسي', 'Engineering Drawing', 'ruler', true, 2),
  ('mathematics', 'الرياضيات', 'Mathematics', 'math', true, 3),
  ('mechanics', 'الميكانيكا', 'Mechanics', 'gear', true, 4),
  ('arabic-skills', 'المهارات اللغوية العربية', 'Arabic Language Skills', 'book', true, 5),
  ('arabic-literary', 'التذوق الأدبي', 'Arabic Literary', 'book', true, 6),
  ('english-a1', 'الإنجليزية (A1)', 'English (A1)', 'book', true, 7),
  ('english-a2', 'الإنجليزية (A2)', 'English (A2)', 'book', true, 8),
  ('english-b1', 'الإنجليزية (B1)', 'English (B1)', 'book', true, 9),
  ('english-b2', 'الإنجليزية (B2)', 'English (B2)', 'book', true, 10)
on conflict (slug) do update
  set name_ar = excluded.name_ar,
      name_en = excluded.name_en,
      icon = excluded.icon,
      sort = excluded.sort;

-- ---------- ملفات المحاضرات ----------
insert into public.files (subject_id, title, storage_path, lecture_no, size_bytes)
select s.id, v.title, v.storage_path, v.lecture_no, v.size_bytes
from (values
  ('arabic-skills', 'lecture   7 arabic  skills 2026-2027.pdf', 'arabic-skills/lecture   7 arabic  skills 2026-2027.pdf', 7, 518115),
  ('arabic-skills', 'lecture   8 arabic  skills 2026-2027.pdf', 'arabic-skills/lecture   8 arabic  skills 2026-2027.pdf', 8, 1054563),
  ('arabic-skills', 'lecture   9 arabic  skills 2026-2027.pdf', 'arabic-skills/lecture   9 arabic  skills 2026-2027.pdf', 9, 387161),
  ('arabic-skills', 'lecture 1 Arabic skils 2026-2027.pdf', 'arabic-skills/lecture 1 Arabic skils 2026-2027.pdf', 1, 1096207),
  ('arabic-skills', 'lecture 2 Arabic Skills 2025 2026.pdf', 'arabic-skills/lecture 2 Arabic Skills 2025 2026.pdf', 2, 641755),
  ('arabic-skills', 'lecture 3.pdf', 'arabic-skills/lecture 3.pdf', 3, 695454),
  ('arabic-skills', 'lecture 5 Arabic Skills 2026.pdf', 'arabic-skills/lecture 5 Arabic Skills 2026.pdf', 5, 610570),
  ('arabic-skills', 'lecture 6 Arabic Skills 2026.pdf', 'arabic-skills/lecture 6 Arabic Skills 2026.pdf', 6, 532903),
  ('arabic-skills', 'أسئلة مساعدة للمراجعة.pdf', 'arabic-skills/أسئلة مساعدة للمراجعة.pdf', null, 121612),
  ('arabic-literary', 'التذوق الأدبي المحاضرة الثانية.pdf', 'arabic-literary/التذوق الأدبي المحاضرة الثانية.pdf', 2, 863265),
  ('arabic-literary', 'التذوق الادبى المحاضره السادسه.pdf', 'arabic-literary/التذوق الادبى المحاضره السادسه.pdf', 6, 692186),
  ('arabic-literary', 'التذوق الادبى المحاضرهالسابعه.pdf', 'arabic-literary/التذوق الادبى المحاضرهالسابعه.pdf', 7, 810892),
  ('arabic-literary', 'التذوق_الأدبي_المحاضرة_الثالثة_2026_2027.pdf', 'arabic-literary/التذوق_الأدبي_المحاضرة_الثالثة_2026_2027.pdf', 3, 1446293),
  ('arabic-literary', 'التذوق_الأدبي_المحاضرة_الخامسة_القصة_القصيرة.pdf', 'arabic-literary/التذوق_الأدبي_المحاضرة_الخامسة_القصة_القصيرة.pdf', 5, 877815),
  ('arabic-literary', 'التذوق_الادبى_المحاضره_الثامنه_2026.pdf', 'arabic-literary/التذوق_الادبى_المحاضره_الثامنه_2026.pdf', 8, 1550359),
  ('arabic-literary', 'التذوق_الادبى_المحاضره_الرابعه_2026.pdf', 'arabic-literary/التذوق_الادبى_المحاضره_الرابعه_2026.pdf', 4, 1327983),
  ('arabic-literary', 'المحاضرة الأولى التذوق  الأدبي.pdf', 'arabic-literary/المحاضرة الأولى التذوق  الأدبي.pdf', 1, 1063139),
  ('arabic-literary', 'الموضوع_الرابع_مهارة_التحدث_للجمهور4.pdf', 'arabic-literary/الموضوع_الرابع_مهارة_التحدث_للجمهور4.pdf', null, 1229969),
  ('arabic-literary', 'تدريبات وأسئلة التذوق الأدبي 2026.pdf', 'arabic-literary/تدريبات وأسئلة التذوق الأدبي 2026.pdf', null, 534763),
  ('arabic-literary', 'مراجعة.pdf', 'arabic-literary/مراجعة.pdf', null, 90545)
) as v(slug, title, storage_path, lecture_no, size_bytes)
join public.subjects s on s.slug = v.slug
on conflict (storage_path) do update
  set title = excluded.title,
      lecture_no = excluded.lecture_no,
      size_bytes = excluded.size_bytes;

-- ---------- إعدادات الموقع ----------
update public.settings set schedule_on = true, assistant_on = true, chat_on = true where id = 1;

-- ---------- للتأكد ----------
select (select count(*) from public.subjects) as subjects,
       (select count(*) from public.files) as files,
       (select count(*) from public.plans) as plans;
