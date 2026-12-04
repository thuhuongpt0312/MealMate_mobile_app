#!/usr/bin/env node
/**
 * Nhập ảnh món ăn (tạo bằng AI, ví dụ Google Flow) vào web và app Android.
 *
 *   node tools/import-meal-photos.mjs [thư-mục-ảnh]      (mặc định: meal-photos/)
 *
 * - Tên file = mã món (id), ví dụ banh-mi-trung-bo.png. Nhận .png .jpg .jpeg .webp.
 * - Ảnh được cắt giữa về tỉ lệ 4:3 và nén JPEG 800×600 (dùng System.Drawing của Windows PowerShell;
 *   máy khác thì chép nguyên file).
 * - Ghi vào web/public/img/meals/<id>.jpg và app/src/main/res/drawable/meal_<id>.jpg,
 *   rồi sinh lại danh sách ảnh cho web (web/public/js/mealPhotos.js) và app (util/MealPhotos.kt)
 *   từ TẤT CẢ ảnh đang có (nhập nhiều lần được).
 */
import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)));
const SOURCE = resolve(process.argv[2] ?? join(ROOT, 'meal-photos'));
const WEB_DIR = join(ROOT, 'web/public/img/meals');
const ANDROID_DIR = join(ROOT, 'app/src/main/res/drawable');
const WEB_MANIFEST = join(ROOT, 'web/public/js/mealPhotos.js');
const KOTLIN_MANIFEST = join(ROOT, 'app/src/main/java/vn/edu/uth/mealmate/util/MealPhotos.kt');
const EXTENSIONS = new Set(['.png', '.jpg', '.jpeg', '.webp']);
const ID_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;

const androidName = (id) => `meal_${id.replaceAll('-', '_')}`;

/** Cắt giữa 4:3 và nén JPEG bằng System.Drawing (Windows). */
function convertWithPowerShell(input, output) {
  const script = `
Add-Type -AssemblyName System.Drawing
$src = [System.Drawing.Image]::FromFile($env:MM_IN)
try {
  $w = 800; $h = 600
  $ratio = [Math]::Max($w / $src.Width, $h / $src.Height)
  $cw = [int]($w / $ratio); $ch = [int]($h / $ratio)
  $cx = [int](($src.Width - $cw) / 2); $cy = [int](($src.Height - $ch) / 2)
  $bmp = New-Object System.Drawing.Bitmap $w, $h
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
  $g.DrawImage($src, (New-Object System.Drawing.Rectangle 0, 0, $w, $h), (New-Object System.Drawing.Rectangle $cx, $cy, $cw, $ch), [System.Drawing.GraphicsUnit]::Pixel)
  $codec = [System.Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() | Where-Object { $_.MimeType -eq 'image/jpeg' }
  $params = New-Object System.Drawing.Imaging.EncoderParameters 1
  $params.Param[0] = New-Object System.Drawing.Imaging.EncoderParameter ([System.Drawing.Imaging.Encoder]::Quality), 82L
  $bmp.Save($env:MM_OUT, $codec, $params)
  $g.Dispose(); $bmp.Dispose()
} finally { $src.Dispose() }
`;
  execFileSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', script], {
    env: { ...process.env, MM_IN: input, MM_OUT: output },
    stdio: ['ignore', 'ignore', 'pipe'],
  });
}

function importPhotos() {
  if (!existsSync(SOURCE)) {
    console.log(`Không có thư mục ${SOURCE} – chỉ sinh lại danh sách ảnh từ ảnh đã nhập trước đó.`);
    return 0;
  }
  mkdirSync(WEB_DIR, { recursive: true });
  let imported = 0;
  for (const file of readdirSync(SOURCE)) {
    const ext = extname(file).toLowerCase();
    if (!EXTENSIONS.has(ext)) continue;
    const id = file.slice(0, -ext.length).trim().toLowerCase();
    if (!ID_PATTERN.test(id)) {
      console.warn(`Bỏ qua "${file}": tên file phải là mã món (chữ thường, số, dấu -), ví dụ banh-mi-trung-bo.png`);
      continue;
    }
    const input = join(SOURCE, file);
    const webOut = join(WEB_DIR, `${id}.jpg`);
    try {
      if (process.platform === 'win32' && ext !== '.webp') {
        convertWithPowerShell(input, webOut);
      } else {
        // System.Drawing không đọc được webp / không phải Windows: chép nguyên file (nên tự nén trước)
        if (ext !== '.jpg' && ext !== '.jpeg') {
          console.warn(`"${file}": chỉ nén được PNG/JPG trên Windows – hãy đổi sang .jpg rồi chạy lại.`);
          continue;
        }
        copyFileSync(input, webOut);
      }
      copyFileSync(webOut, join(ANDROID_DIR, `${androidName(id)}.jpg`));
      console.log(`✓ ${id}  (${Math.round(statSync(webOut).size / 1024)} KB)`);
      imported++;
    } catch (err) {
      console.error(`✗ ${file}: ${err.stderr?.toString().trim() || err.message}`);
    }
  }
  return imported;
}

function writeManifests() {
  const ids = existsSync(WEB_DIR)
    ? readdirSync(WEB_DIR).filter((f) => f.endsWith('.jpg')).map((f) => f.slice(0, -4)).filter((id) => ID_PATTERN.test(id)).sort()
    : [];
  const androidIds = ids.filter((id) => existsSync(join(ANDROID_DIR, `${androidName(id)}.jpg`)));

  writeFileSync(WEB_MANIFEST, [
    '// TỰ ĐỘNG SINH bởi tools/import-meal-photos.mjs – không sửa tay.',
    '// Ảnh món ăn tạo bằng AI (Google Flow), khóa là mã món.',
    'export const MEAL_PHOTOS = {',
    ...ids.map((id) => `  '${id}': '/img/meals/${id}.jpg',`),
    '};',
    '',
  ].join('\n'));

  writeFileSync(KOTLIN_MANIFEST, [
    'package vn.edu.uth.mealmate.util',
    '',
    'import vn.edu.uth.mealmate.R',
    '',
    '/** TỰ ĐỘNG SINH bởi tools/import-meal-photos.mjs – không sửa tay. Ảnh món ăn tạo bằng AI (Google Flow), khóa là mã món. */',
    'object MealPhotos {',
    '    val byId: Map<String, Int> = mapOf(',
    ...androidIds.map((id) => `        "${id}" to R.drawable.${androidName(id)},`),
    '    )',
    '}',
    '',
  ].join('\n'));
  return { web: ids.length, android: androidIds.length };
}

const imported = importPhotos();
const counts = writeManifests();
console.log(`\nĐã nhập ${imported} ảnh. Tổng ảnh AI: web ${counts.web}, Android ${counts.android}.`);
console.log('Web: tải lại trang. Android: build lại app (./gradlew installDebug).');
