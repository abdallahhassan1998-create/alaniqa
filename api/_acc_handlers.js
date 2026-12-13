const crypto = require('crypto');
const { body, clean } = require('./_store');
const A = require('./_auth');
const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
async function auth(req, res) {
  if (!process.env.AUTH_SECRET) return res.status(503).json({ error: 'auth' });
  const act = String(req.query.a || '');
  if (req.method === 'GET' && act === 'me') { const u = await A.user(req); res.setHeader('Cache-Control', 'no-store'); return res.status(200).json({ user: A.pub(u) }); }
  if (req.method !== 'POST' || !/application\/json/.test(req.headers['content-type'] || '')) return res.status(405).json({ error: 'method' });
  if (act === 'logout') { res.setHeader('Set-Cookie', 'alq_s=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0'); return res.status(200).json({ ok: true }); }
  const b = await body(req);
  if (['invite', 'members', 'role', 'remove', 'unit'].includes(act)) return team(req, res, act, b);
  const email = clean(b.email, 120).toLowerCase(); const pw = String(b.password || '');
  if (!EMAIL.test(email)) return res.status(400).json({ error: 'invalid', fields: ['email'] });
  if (pw.length < 8 || pw.length > 128) return res.status(400).json({ error: 'invalid', fields: ['password'] });
  const id = A.hid(email); const u = await A.readJSON(`users/${id}.json`);
  if (act === 'register') {
    if (u) return res.status(409).json({ error: 'invalid', fields: ['exists'] });
    const name = clean(b.name, 80), company = clean(b.company, 120); if (name.length < 2) return res.status(400).json({ error: 'invalid', fields: ['name'] });
    let inv = null; const code = String(b.invite || '').replace(/[^A-Z0-9]/gi, '').toUpperCase().slice(0, 12);
    if (code) { inv = await A.readJSON(`invites/${code}.json`); if (!inv || inv.used || Date.parse(inv.exp) < Date.now()) return res.status(400).json({ error: 'invalid', fields: ['invite'] }); }
    const salt = crypto.randomBytes(16).toString('hex'); const nu = { id, email, name, company: inv ? inv.company : company, org: inv ? inv.org : id, role: inv ? inv.role : 'owner', salt, pw: await A.scrypt(pw, salt), created: new Date().toISOString() };
    await A.writeJSON(`users/${id}.json`, nu);
    if (inv) { inv.used = id; inv.usedAt = nu.created; await A.writeJSON(`invites/${code}.json`, inv); const IL = (await A.readJSON(`org/${inv.org}/invites.json`)) || []; await A.writeJSON(`org/${inv.org}/invites.json`, IL.filter(x => x.code !== code)); }
    const M = (await members(nu.org)).filter(x => x.id !== id); M.push({ id, name, role: nu.role, joined: nu.created }); await A.writeJSON(`org/${nu.org}/members.json`, M); res.setHeader('Set-Cookie', A.makeCookie(id)); return res.status(200).json({ user: A.pub(nu) });
  }
  if (act === 'login') {
    if (!u) { await A.scrypt(pw, 'x'); return res.status(401).json({ error: 'invalid', fields: ['login'] }); }
    const h = await A.scrypt(pw, u.salt); if (!crypto.timingSafeEqual(Buffer.from(h), Buffer.from(u.pw))) return res.status(401).json({ error: 'invalid', fields: ['login'] });
    res.setHeader('Set-Cookie', A.makeCookie(id)); return res.status(200).json({ user: A.pub(u) });
  }
  return res.status(400).json({ error: 'action' });
}
// أعضاء الشركة وأدوارهم: مالك، مدير، عضو، مشاهد (المشاهد يقرأ فقط)
const ROLES = ['owner', 'admin', 'member', 'viewer'];
async function members(org) { const M = await A.readJSON(`org/${org}/members.json`); if (M) return M; const o = await A.readJSON(`users/${org}.json`); return o ? [{ id: o.id, name: o.name, role: 'owner', joined: o.created }] : []; }
async function team(req, res, act, b) {
  const u = await A.user(req); if (!u) return res.status(401).json({ error: 'login' }); res.setHeader('Cache-Control', 'no-store');
  const M = await members(u.org); const boss = u.role === 'owner' || u.role === 'admin';
  if (act === 'members') return res.status(200).json({ items: M, invites: boss ? ((await A.readJSON(`org/${u.org}/invites.json`)) || []).filter(x => Date.parse(x.exp) > Date.now()) : [] });
  if (act === 'invite') {
    if (!boss) return res.status(403).json({ error: 'forbidden' });
    const role = ['admin', 'member', 'viewer'].includes(b.role) ? b.role : 'member'; if (role === 'admin' && u.role !== 'owner') return res.status(403).json({ error: 'forbidden' });
    const code = crypto.randomBytes(5).toString('hex').toUpperCase(); const exp = new Date(Date.now() + 7 * 864e5).toISOString();
    await A.writeJSON(`invites/${code}.json`, { org: u.org, company: u.company, role, by: u.id, created: new Date().toISOString(), exp });
    const L = ((await A.readJSON(`org/${u.org}/invites.json`)) || []).filter(x => Date.parse(x.exp) > Date.now()); L.unshift({ code, role, exp }); await A.writeJSON(`org/${u.org}/invites.json`, L.slice(0, 50));
    return res.status(200).json({ code, role, exp });
  }
  if (act === 'unit') {
    if (!boss) return res.status(403).json({ error: 'forbidden' });
    const t = M.find(x => x.id === String(b.id || '')); if (!t) return res.status(400).json({ error: 'invalid' });
    t.unit = clean(b.unit, 60); await A.writeJSON(`org/${u.org}/members.json`, M); return res.status(200).json({ ok: true, items: M });
  }
  if (u.role !== 'owner') return res.status(403).json({ error: 'forbidden' });
  const tid = String(b.id || '').replace(/[^a-f0-9]/g, ''); const t = M.find(x => x.id === tid); if (!t || tid === u.id) return res.status(400).json({ error: 'invalid' });
  const tu = await A.readJSON(`users/${tid}.json`); if (!tu || tu.org !== u.org) return res.status(400).json({ error: 'invalid' });
  if (act === 'role') { if (!['admin', 'member', 'viewer'].includes(b.role)) return res.status(400).json({ error: 'invalid' }); tu.role = t.role = b.role; }
  if (act === 'remove') { tu.org = tu.id; tu.role = 'owner'; tu.company = ''; M.splice(M.indexOf(t), 1); }
  await A.writeJSON(`users/${tid}.json`, tu); await A.writeJSON(`org/${u.org}/members.json`, M); return res.status(200).json({ ok: true, items: M });
}
// إدارة الأعمال (المشتريات، المخزون، المبيعات، المدفوعات): مجموعة سجلات لكل منشأة
const COLS = ['vendors', 'orfq', 'po', 'contracts', 'items', 'locations', 'moves', 'counts', 'so', 'customers', 'invoices', 'bills', 'payments', 'catalog', 'follows'];
async function book(req, res) {
  const u = await A.user(req); if (!u) return res.status(401).json({ error: 'login' });
  const c = String(req.query.c || ''); if (!COLS.includes(c)) return res.status(400).json({ error: 'collection' });
  const path = `book/${u.org}/${c}.json`; res.setHeader('Cache-Control', 'no-store');
  if (req.method === 'GET') return res.status(200).json({ items: (await A.readJSON(path)) || [] });
  if (u.role === 'viewer' && c !== 'follows') return res.status(403).json({ error: 'viewer' });
  if (!/application\/json/.test(req.headers['content-type'] || '')) return res.status(415).json({ error: 'type' });
  const b = await body(req); let L = (await A.readJSON(path)) || [];
  if (req.method === 'POST') {
    const it = {}; for (const [k, v] of Object.entries(b.item || {}).slice(0, 40)) it[clean(k, 30)] = typeof v === 'number' ? v : clean(v, 1000);
    if (it.id) { const i = L.findIndex(x => x.id === it.id); if (i < 0) return res.status(404).json({ error: 'nf' }); L[i] = { ...L[i], ...it, updated: new Date().toISOString(), by: u.name }; }
    else { it.id = c.toUpperCase().slice(0, 3) + Date.now().toString(36).toUpperCase() + crypto.randomBytes(2).toString('hex').toUpperCase(); it.created = new Date().toISOString(); it.by = u.name; L.unshift(it); if (L.length > 5000) L = L.slice(0, 5000); }
    await A.writeJSON(path, L); return res.status(200).json({ ok: true, items: L });
  }
  if (req.method === 'DELETE') { L = L.filter(x => x.id !== String(b.id || '')); await A.writeJSON(path, L); return res.status(200).json({ ok: true, items: L }); }
  return res.status(405).json({ error: 'method' });
}
// الرسائل بين الشركات: محادثة لكل طرفين، تُخزَّن خاصة
async function msg(req, res) {
  const u = await A.user(req); if (!u) return res.status(401).json({ error: 'login' });
  res.setHeader('Cache-Control', 'no-store');
  const idx = `inbox/${u.org}.json`;
  if (req.method === 'GET') {
    if (req.query.conv) { const id = String(req.query.conv).replace(/[^a-f0-9_]/g, ''); if (!id.split('_').includes(u.org)) return res.status(403).json({ error: 'forbidden' }); const C = (await A.readJSON(`conv/${id}.json`)) || { msgs: [] }; const L = (await A.readJSON(idx)) || []; const e = L.find(x => x.id === id); if (e && e.unread) { e.unread = 0; await A.writeJSON(idx, L); } return res.status(200).json(C); }
    return res.status(200).json({ items: (await A.readJSON(idx)) || [] });
  }
  if (!/application\/json/.test(req.headers['content-type'] || '')) return res.status(415).json({ error: 'type' });
  const b = await body(req); const text = clean(b.text, 2000); if (!text) return res.status(400).json({ error: 'invalid', fields: ['text'] });
  let to = String(b.to || '').replace(/[^a-f0-9]/g, ''), toName = clean(b.toName, 120);
  if (b.company) { const all = await readAllCo(); const c = all.find(x => x.id === String(b.company) && x.status === 'approved'); if (!c) return res.status(404).json({ error: 'nf' }); to = A.hid(c.email); toName = c.name; }
  if (!/^[a-f0-9]{32}$/.test(to) || to === u.org) return res.status(400).json({ error: 'invalid', fields: ['to'] });
  const id = [u.org, to].sort().join('_'); const C = (await A.readJSON(`conv/${id}.json`)) || { id, parties: [u.org, to], names: {}, msgs: [] };
  C.names[u.org] = u.company || u.name; if (toName) C.names[to] = C.names[to] || toName;
  C.msgs.push({ from: u.org, by: u.name, text, at: new Date().toISOString(), subject: clean(b.subject, 120) }); if (C.msgs.length > 500) C.msgs = C.msgs.slice(-500);
  await A.writeJSON(`conv/${id}.json`, C);
  for (const [o, other, unread] of [[u.org, to, 0], [to, u.org, 1]]) { const p = `inbox/${o}.json`; const L = (await A.readJSON(p)) || []; const e = L.find(x => x.id === id) || (L.unshift({ id }), L[0]); e.with = C.names[other] || 'شركة'; e.last = text.slice(0, 120); e.at = new Date().toISOString(); e.unread = unread ? (e.unread || 0) + 1 : 0; L.sort((a, b) => b.at.localeCompare(a.at)); await A.writeJSON(p, L); }
  return res.status(200).json({ ok: true, conv: C });
}
async function readAllCo() { const { readAll } = require('./_store'); return readAll('companies/', 1000); }
module.exports = { auth, book, msg };
