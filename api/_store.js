// تخزين خاص للطلبات والعروض (Vercel Blob، وصول خاص)
const { put, get, list } = require('@vercel/blob');
// النشر التجريبي يكتب في مجلد test/ حتى لا تختلط طلبات الاختبار بالحقيقية
const ENV = process.env.VERCEL_ENV === 'production' ? '' : 'test/';
const clean = (v, n) => String(v == null ? '' : v).replace(/[\u0000-\u001f<>]/g, ' ').trim().slice(0, n);
const newId = p => p + new Date().toISOString().slice(2, 10).replace(/-/g, '') + Math.random().toString(36).slice(2, 6).toUpperCase();
async function save(path, obj) { await put(ENV + path, JSON.stringify(obj), { access: 'private', contentType: 'application/json', addRandomSuffix: false, allowOverwrite: false }); }
async function readAll(prefix, limit = 300) {
  const out = []; let cursor;
  do { const r = await list({ prefix: ENV + prefix, limit: 1000, cursor }); for (const b of r.blobs) out.push(b); cursor = r.hasMore ? r.cursor : null; } while (cursor && out.length < 5000);
  out.sort((a, b) => new Date(b.uploadedAt) - new Date(a.uploadedAt));
  const items = await Promise.all(out.slice(0, limit).map(async b => { try { const g = await get(b.pathname, { access: 'private', useCache: false }); return g ? JSON.parse(await new Response(g.stream).text()) : null; } catch (e) { return null; } }));
  return items.filter(Boolean);
}
async function body(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  let s = ''; for await (const c of req) { s += c; if (s.length > 20000) throw new Error('too large'); }
  return JSON.parse(s || '{}');
}
const PHONE = /^\+?[0-9 ]{8,16}$/;
module.exports = { save, readAll, body, clean, newId, PHONE };
