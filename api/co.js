// دليل الشركات: تسجيل شركة (مع مستند السجل التجاري)، والدليل العام للشركات المعتمدة فقط
const { put } = require('@vercel/blob');
const { readAll, body, clean, newId, PHONE } = require('./_store');
const A = require('./_auth');
const ENV = process.env.VERCEL_ENV === 'production' ? '' : 'test/';
const PUB = ['id', 'created', 'name', 'country', 'city', 'role', 'products', 'website', 'year', 'employees', 'about', 'verified', 'complete'];
const ROLES = ['مستورد', 'مصدّر', 'مصنع', 'تاجر جملة', 'مزرعة أو منتج', 'خدمات لوجستية'];
module.exports = async (req, res) => {
  try {
    if (req.method === 'GET') {
      const all = (await readAll('companies/', 500)).filter(c => c.status === 'approved');
      res.setHeader('Cache-Control', 's-maxage=30, stale-while-revalidate=120');
      const L = all.map(c => Object.fromEntries(PUB.map(k => [k, c[k]])));
      if (req.query.mine) { const u = await A.user(req); const m = u ? all.find(x => (x.email || '').toLowerCase() === u.email) : null; return res.status(200).json({ company: m ? Object.fromEntries(PUB.map(k => [k, m[k]])) : null }); }
      if (req.query.id) { const c = L.find(x => x.id === String(req.query.id)); return res.status(c ? 200 : 404).json({ company: c || null }); }
      if (req.query.catalog) { const c = all.find(x => x.id === String(req.query.catalog)); if (!c) return res.status(404).json({ items: [] }); const cat = (await A.readJSON(`book/${A.hid(c.email)}/catalog.json`)) || []; return res.status(200).json({ items: cat.map(x => ({ name: x.name, hs: x.hs, origin: x.origin, price: x.price, unit: x.unit, moq: x.moq, terms: x.terms })) }); }
      return res.status(200).json({ items: L });
    }
    if (req.method !== 'POST') return res.status(405).json({ error: 'method' });
    const b = await body(req);
    if (b.website2) return res.status(200).json({ ok: true, id: 'C0' });
    const c = {
      id: newId('C'), created: new Date().toISOString(), status: 'pending', verified: false,
      name: clean(b.name, 120), country: clean(b.country, 3).replace(/\D/g, ''), city: clean(b.city, 60), role: clean(b.role, 30),
      products: clean(b.products, 300), website: clean(b.website, 120), year: clean(b.year, 4).replace(/\D/g, ''), employees: clean(b.employees, 20),
      about: clean(b.about, 1500), contact: clean(b.contact, 80), email: clean(b.email, 120), phone: clean(b.phone, 20), address: clean(b.address, 200),
    };
    c.complete = !!(c.website && c.year && c.about.length > 80 && c.products);
    const err = [];
    if (c.name.length < 2) err.push('name'); if (!c.country) err.push('country'); if (!ROLES.includes(c.role)) err.push('role');
    if (!PHONE.test(c.phone)) err.push('phone'); if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(c.email)) err.push('email');
    let doc = null;
    if (b.doc && b.doc.data) {
      const ext = { 'application/pdf': 'pdf', 'image/jpeg': 'jpg', 'image/png': 'png' }[b.doc.type];
      const buf = Buffer.from(String(b.doc.data), 'base64');
      if (!ext || buf.length > 3.5e6) err.push('doc'); else doc = { ext, buf };
    }
    if (err.length) return res.status(400).json({ error: 'invalid', fields: err });
    if (doc) { await put(`${ENV}companies-docs/${c.id}.${doc.ext}`, doc.buf, { access: 'private', contentType: b.doc.type, addRandomSuffix: false }); c.doc = `${c.id}.${doc.ext}`; }
    await put(`${ENV}companies/${c.id}.json`, JSON.stringify(c), { access: 'private', contentType: 'application/json', addRandomSuffix: false, allowOverwrite: true });
    return res.status(200).json({ ok: true, id: c.id });
  } catch (e) { console.error('co', e); return res.status(500).json({ error: 'server' }); }
};
