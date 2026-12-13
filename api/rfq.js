// طلبات الشراء: POST ينشئ طلبًا، GET يعرض اللوحة العامة دون بيانات المشتري
const { save, readAll, body, clean, newId, PHONE } = require('./_store');
const PUB = ['id', 'created', 'product', 'hs', 'qty', 'unit', 'city', 'when', 'specs', 'kind', 'spec'];
module.exports = async (req, res) => {
  try {
    if (req.method === 'GET') {
      const all = await readAll('rfq/', 100);
      res.setHeader('Cache-Control', 's-maxage=10, stale-while-revalidate=30');
      return res.status(200).json({ items: all.map(r => Object.fromEntries(PUB.map(k => [k, r[k]]))) });
    }
    if (req.method !== 'POST') return res.status(405).json({ error: 'method' });
    const b = await body(req);
    if (b.website) return res.status(200).json({ ok: true, id: 'R0' }); // فخ للبرامج الآلية
    const r = {
      id: newId('R'), created: new Date().toISOString(),
      product: clean(b.product, 120), hs: clean(b.hs, 6).replace(/\D/g, ''),
      qty: Number(b.qty), unit: clean(b.unit, 10), city: clean(b.city, 40), when: clean(b.when, 40),
      specs: clean(b.specs, 500), kind: ['sell', 'freight'].includes(b.kind) ? b.kind : 'buy', spec: clean(b.spec, 8).replace(/[^A-Z0-9]/g, ''), name: clean(b.name, 80), company: clean(b.company, 120), phone: clean(b.phone, 20),
    };
    const err = [];
    if (r.product.length < 2) err.push('product');
    if (!(r.qty > 0 && r.qty < 1e7)) err.push('qty');
    if (!['طن', 'كغ', 'حاوية', 'بالة'].includes(r.unit)) err.push('unit');
    if (!r.city) err.push('city');
    if (r.name.length < 2) err.push('name');
    if (!PHONE.test(r.phone)) err.push('phone');
    if (err.length) return res.status(400).json({ error: 'invalid', fields: err });
    await save(`rfq/${r.id}.json`, r);
    return res.status(200).json({ ok: true, id: r.id });
  } catch (e) { console.error('rfq', e); return res.status(500).json({ error: 'server' }); }
};
