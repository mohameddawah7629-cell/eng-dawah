#!/usr/bin/env node
/* =========================================================
   رفع ملفات المحاضرات من فولدر files/ إلى Supabase Storage
   ---------------------------------------------------------
   التشغيل (من فولدر المشروع):
     SUPABASE_URL="https://xxxx.supabase.co" \
     SUPABASE_SERVICE_ROLE_KEY="eyJ..." \
     node scripts/upload-lectures.mjs

   ملاحظات:
   - المفتاح ده سري (service_role). بيتشغّل من جهازك بس، وعمره ما يتحط في config.js.
   - المسارات هنا هي نفسها المكتوبة في supabase/seed.sql، فالصفوف هتلاقي ملفاتها.
   - إعادة التشغيل بتحدّث الملفات (upsert) من غير ما تعمل نسخ مكررة.
   ========================================================= */

import { readdir, stat } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const BUCKET = process.env.SUPABASE_BUCKET || 'lectures';
const URL_BASE = (process.env.SUPABASE_URL || '').replace(/\/+$/, '');
const KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || '';

const FOLDERS = [
  ['Structured Programming', 'programming'],
  ['Engineering Drawing', 'drawing'],
  ['Mathematics', 'mathematics'],
  ['Mechanics', 'mechanics'],
  ['Arabic Language Skills', 'arabic-skills'],
  ['Arabic Literary', 'arabic-literary'],
  ['English (A1)', 'english-a1'],
  ['English (A2)', 'english-a2'],
  ['English (B1)', 'english-b1'],
  ['English (B2)', 'english-b2']
];

if (!URL_BASE || !KEY) {
  console.error('ناقص SUPABASE_URL أو SUPABASE_SERVICE_ROLE_KEY.');
  console.error('مثال: SUPABASE_URL="https://xxxx.supabase.co" SUPABASE_SERVICE_ROLE_KEY="eyJ..." node scripts/upload-lectures.mjs');
  process.exit(1);
}

const encodePath = p => p.split('/').map(encodeURIComponent).join('/');

async function uploadOne(localPath, storagePath) {
  const { readFile } = await import('node:fs/promises');
  const body = await readFile(localPath);
  const res = await fetch(`${URL_BASE}/storage/v1/object/${BUCKET}/${encodePath(storagePath)}`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${KEY}`,
      apikey: KEY,
      'Content-Type': 'application/pdf',
      'x-upsert': 'true',
      'cache-control': '3600'
    },
    body
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`${res.status} ${text.slice(0, 300)}`);
  }
}

let ok = 0, failed = 0, missing = 0;

for (const [folder, slug] of FOLDERS) {
  const dir = join(ROOT, 'files', folder);
  let names = [];
  try {
    names = (await readdir(dir)).filter(n => n.toLowerCase().endsWith('.pdf')).sort();
  } catch {
    missing++;
    console.log(`— مفيش فولدر: files/${folder}`);
    continue;
  }
  if (!names.length) { console.log(`— فاضي: files/${folder}`); continue; }
  for (const name of names) {
    const local = join(dir, name);
    const info = await stat(local);
    const storagePath = `${slug}/${name}`;
    try {
      await uploadOne(local, storagePath);
      ok++;
      console.log(`✓ ${storagePath} (${Math.round(info.size / 1024)} KB)`);
    } catch (e) {
      failed++;
      console.log(`✗ ${storagePath} → ${e.message}`);
    }
  }
}

console.log(`\nتم رفع ${ok} ملف، فشل ${failed}.`);
if (failed) {
  console.log('لو الخطأ 403: المفتاح مش service_role. لو 404: الـ bucket مش موجود (خطوة ٣ في SETUP.md).');
  process.exit(1);
}
console.log('بعد كده شغّل supabase/seed.sql لو لسه مشغّلتهوش، عشان الصفوف تظهر في الموقع.');
