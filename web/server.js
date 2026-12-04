/**
 * MealMate Web – server Node.js phục vụ giao diện web (thư mục public/) và API.
 *
 * Mặc định chạy API của backend/ ngay trong cùng tiến trình (1 lệnh, 1 cổng).
 * Nếu backend đang chạy riêng (ví dụ cho app Android), đặt BACKEND_URL để web chuyển tiếp
 * mọi request /api sang đó, tránh 2 tiến trình cùng ghi đè backend/data/db.json:
 *   BACKEND_URL=http://localhost:3000 npm start
 */
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const PORT = Number(process.env.PORT ?? 8080);
const BACKEND_URL = process.env.BACKEND_URL?.replace(/\/+$/, '');
const PUBLIC_DIR = fileURLToPath(new URL('./public/', import.meta.url));

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
};

/** Header bảo mật cho trang web (ảnh món có thể là link http/https bên ngoài do admin nhập). */
const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'same-origin',
  'Content-Security-Policy': [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com",
    "img-src 'self' data: https: http:",
    "connect-src 'self'",
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ].join('; '),
};

/** Trả file tĩnh trong public/, trả false nếu không có để chuyển cho API. */
async function serveStatic(req, res) {
  if (req.method !== 'GET' && req.method !== 'HEAD') return false;
  let pathname;
  try {
    pathname = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  } catch {
    // URL mã hóa sai (ví dụ "/%") – trả 400 thay vì làm sập server
    res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Đường dẫn không hợp lệ');
    return true;
  }
  if (pathname.startsWith('/api/')) return false;
  if (pathname === '/favicon.ico') pathname = '/favicon.svg';

  const file = normalize(join(PUBLIC_DIR, pathname === '/' ? 'index.html' : pathname));
  if (!file.startsWith(PUBLIC_DIR.replace(/[\\/]$/, '') + sep)) return false;
  try {
    const info = await stat(file);
    if (!info.isFile()) return false;
    res.writeHead(200, {
      ...SECURITY_HEADERS,
      'Content-Type': MIME[extname(file)] ?? 'application/octet-stream',
      'Content-Length': info.size,
      'Cache-Control': ['.webp', '.jpg', '.jpeg', '.png'].includes(extname(file)) ? 'public, max-age=86400' : 'no-cache',
    });
    if (req.method === 'HEAD') return res.end(), true;
    createReadStream(file).pipe(res);
    return true;
  } catch {
    return false;
  }
}

/** Chuyển tiếp request sang backend chạy riêng. */
async function proxy(req, res) {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const headers = { ...req.headers };
  delete headers.host;
  delete headers['content-length'];
  try {
    const upstream = await fetch(BACKEND_URL + req.url, {
      method: req.method,
      headers,
      body: chunks.length ? Buffer.concat(chunks) : undefined,
      redirect: 'manual',
    });
    const outHeaders = Object.fromEntries(
      [...upstream.headers].filter(([k]) => !['content-encoding', 'transfer-encoding', 'content-length', 'connection'].includes(k)),
    );
    // Trợ lý AI gửi tiến trình từng dòng (NDJSON): chuyển tiếp ngay từng phần, không gom lại
    if (upstream.headers.get('content-type')?.includes('application/x-ndjson') && upstream.body) {
      res.writeHead(upstream.status, outHeaders);
      for await (const chunk of upstream.body) res.write(chunk);
      res.end();
      return;
    }
    const body = Buffer.from(await upstream.arrayBuffer());
    res.writeHead(upstream.status, { ...outHeaders, 'Content-Length': body.length });
    res.end(body);
  } catch {
    // Backend dừng giữa lúc đang stream: header đã gửi rồi, chỉ đóng kết nối (trình duyệt tự báo mất kết nối)
    if (res.headersSent) {
      res.destroy();
      return;
    }
    res.writeHead(502, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ error: `Không kết nối được backend tại ${BACKEND_URL}` }));
  }
}

async function loadEmbeddedApi() {
  try {
    const { createApp } = await import('../backend/src/app.js');
    const auth = await import('../backend/src/services/auth.js');
    auth.ensureDefaultAdmin();
    return { handler: createApp(), admin: auth.DEFAULT_ADMIN, created: auth.createdDefaultAdmin };
  } catch (err) {
    if (err.code === 'ERR_MODULE_NOT_FOUND') {
      console.error('Chưa cài thư viện cho backend. Chạy:  npm --prefix ../backend install  (hoặc npm run setup)');
      process.exit(1);
    }
    throw err;
  }
}

const embedded = BACKEND_URL ? null : await loadEmbeddedApi();
const apiHandler = embedded ? embedded.handler : proxy;

createServer(async (req, res) => {
  try {
    if (await serveStatic(req, res)) return;
    apiHandler(req, res);
  } catch (err) {
    // Không để 1 request lỗi làm sập cả server
    console.error(err);
    if (!res.headersSent) res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ error: 'Lỗi máy chủ' }));
  }
}).listen(PORT, () => {
  console.log(`MealMate Web đang chạy tại http://localhost:${PORT}`);
  if (embedded) {
    console.log('API chạy chung tiến trình (dữ liệu: backend/data/db.json).');
    console.log(embedded.created
      ? `Đã tạo admin mặc định: ${embedded.admin.email} / ${embedded.admin.password} – nên đổi bằng biến ADMIN_PASSWORD.`
      : `Tài khoản admin: ${embedded.admin.email}`);
  } else {
    console.log(`Chuyển tiếp /api sang ${BACKEND_URL}`);
  }
});
