// عروض المورّدين على طلبات الشراء
const { save, body, clean, newId, PHONE } = require('./_store');
module.exports = async (req, res) => {
  try {
    if (req.method !== 'POST') return res.status(405).json({ error: 'method' });
    const b = await body(req);
    if (b.website) return res.status(200).json({ ok: true, id: 'O0' });
    const o = {
      id: newId('O'), created: new Date().toISOString(), rfq: clean(b.rfq, 20).replace(/[^A-Z0-9]/g, ''),
      company: clean(b.company, 120), name: clean(b.name, 80), phone: clean(b.phone, 20), country: clean(b.country, 60),
      price: Number(b.price), currency: clean(b.currency, 5), incoterm: clean(b.incoterm, 10), lead: clean(b.lead, 60), notes: clean(b.notes, 500),
    };
    const err = [];
    if (!/^R\d{6}[A-Z0-9]{4}$/.test(o.rfq)) err.push('rfq');
    if (o.company.length < 2) err.push('company');
    if (!PHONE.test(o.phone)) err.push('phone');
    if (!(o.price > 0 && o.price < 1e7)) err.push('price');
    if (!['USD', 'JOD', 'EUR'].includes(o.currency)) err.push('currency');
    if (err.length) return res.status(400).json({ error: 'invalid', fields: err });
    await save(`offers/${o.rfq}/${o.id}.json`, o);
    return res.status(200).json({ ok: true, id: o.id });
  } catch (e) { console.error('offer', e); return res.status(500).json({ error: 'server' }); }
};
