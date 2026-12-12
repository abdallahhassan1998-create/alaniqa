// لوحة المالك: كل الطلبات والعروض كاملة، بمفتاح ADMIN_KEY فقط
const { readAll } = require('./_store');
const crypto = require('crypto');
module.exports = async (req, res) => {
  const k = String(req.headers['x-admin-key'] || ''), K = process.env.ADMIN_KEY || '';
  const ok = K && k.length === K.length && crypto.timingSafeEqual(Buffer.from(k), Buffer.from(K));
  res.setHeader('Cache-Control', 'no-store');
  if (!ok) return res.status(401).json({ error: 'unauthorized' });
  try {
    const [rfq, offers] = await Promise.all([readAll('rfq/', 300), readAll('offers/', 1000)]);
    return res.status(200).json({ rfq, offers });
  } catch (e) { console.error('admin', e); return res.status(500).json({ error: 'server' }); }
};
