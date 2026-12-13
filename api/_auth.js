// الحسابات: تسجيل ودخول وجلسة موقّعة (HMAC) في ملف تعريف ارتباط آمن؛ كلمات السر مخزّنة بتجزئة scrypt
const crypto = require('crypto');
const { put, get } = require('@vercel/blob');
const ENV = process.env.VERCEL_ENV === 'production' ? '' : 'test/';
const SECRET = () => process.env.AUTH_SECRET || '';
const hid = e => crypto.createHash('sha256').update(String(e).toLowerCase().trim()).digest('hex').slice(0, 32);
async function readJSON(p) { try { const g = await get(ENV + p, { access: 'private', useCache: false }); return g && g.stream ? JSON.parse(await new Response(g.stream).text()) : null; } catch (e) { return null; } }
async function writeJSON(p, o) { await put(ENV + p, JSON.stringify(o), { access: 'private', contentType: 'application/json', addRandomSuffix: false, allowOverwrite: true }); }
const scrypt = (pw, salt) => new Promise((res, rej) => crypto.scrypt(pw, salt, 64, { N: 16384, r: 8, p: 1 }, (e, k) => e ? rej(e) : res(k.toString('hex'))));
function sign(v) { return crypto.createHmac('sha256', SECRET()).update(v).digest('base64url'); }
function makeCookie(uid) { const exp = Date.now() + 30 * 864e5; const v = Buffer.from(`${uid}.${exp}`).toString('base64url'); return `alq_s=${v}.${sign(v)}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${30 * 86400}`; }
function session(req) {
  if (!SECRET()) return null;
  const m = /(?:^|;\s*)alq_s=([^;]+)/.exec(req.headers.cookie || ''); if (!m) return null;
  const [v, s] = m[1].split('.'); if (!v || !s) return null;
  const exp = sign(v); if (s.length !== exp.length || !crypto.timingSafeEqual(Buffer.from(s), Buffer.from(exp))) return null;
  const [uid, t] = Buffer.from(v, 'base64url').toString().split('.'); if (!uid || +t < Date.now()) return null; return uid;
}
async function user(req) { const uid = session(req); if (!uid) return null; return await readJSON(`users/${uid}.json`); }
const pub = u => u && { id: u.id, email: u.email, name: u.name, company: u.company, org: u.org, role: u.role, created: u.created };
module.exports = { hid, readJSON, writeJSON, scrypt, makeCookie, session, user, pub, ENV };
