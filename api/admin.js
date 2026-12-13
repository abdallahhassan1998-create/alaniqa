// لوحة المالك: كل الطلبات والعروض كاملة، بمفتاح ADMIN_KEY فقط
const { readAll, body } = require('./_store');
const { put, get } = require('@vercel/blob');
const ENV = process.env.VERCEL_ENV === 'production' ? '' : 'test/';
const crypto = require('crypto');
module.exports = async (req, res) => {
  const k = String(req.headers['x-admin-key'] || ''), K = process.env.ADMIN_KEY || '';
  const ok = K && k.length === K.length && crypto.timingSafeEqual(Buffer.from(k), Buffer.from(K));
  res.setHeader('Cache-Control', 'no-store');
  if (!ok) return res.status(401).json({ error: 'unauthorized' });
  try {
    if (req.method === 'POST') {
      // اعتماد شركة أو توثيقها أو رفضها
      const b = await body(req); const id = String(b.id || '').replace(/[^A-Z0-9]/g, '');
      const all = await readAll('companies/', 1000); const c = all.find(x => x.id === id); if (!c) return res.status(404).json({ error: 'not found' });
      if (b.action === 'approve') c.status = 'approved'; else if (b.action === 'reject') c.status = 'rejected'; else if (b.action === 'verify') { c.verified = true; c.status = 'approved'; } else if (b.action === 'unverify') c.verified = false; else return res.status(400).json({ error: 'action' });
      await put(`${ENV}companies/${c.id}.json`, JSON.stringify(c), { access: 'private', contentType: 'application/json', addRandomSuffix: false, allowOverwrite: true });
      return res.status(200).json({ ok: true, company: c });
    }
    if (req.query.doc) {
      const f = String(req.query.doc).replace(/[^A-Za-z0-9.]/g, ''); const g = await get(`${ENV}companies-docs/${f}`, { access: 'private' });
      if (!g) return res.status(404).end(); res.setHeader('Content-Type', g.blob ? g.blob.contentType : 'application/octet-stream'); return res.status(200).send(Buffer.from(await new Response(g.stream).arrayBuffer()));
    }
    const [rfq, offers, companies] = await Promise.all([readAll('rfq/', 300), readAll('offers/', 1000), readAll('companies/', 500)]);
    return res.status(200).json({ rfq, offers, companies });
  } catch (e) { console.error('admin', e); return res.status(500).json({ error: 'server' }); }
};
