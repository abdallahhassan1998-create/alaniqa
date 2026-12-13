// تحديث يومي: Vercel يستدعي هذا المسار مرة يوميًا، فيُطلق نشرًا جديدًا يجلب الجديد من المصادر
module.exports = async (req, res) => {
  const S = process.env.CRON_SECRET;
  if (!S || req.headers.authorization !== `Bearer ${S}`) return res.status(401).json({ error: 'unauthorized' });
  const hook = process.env.DEPLOY_HOOK;
  if (!hook) return res.status(200).json({ ok: false, reason: 'DEPLOY_HOOK missing' });
  try { const r = await fetch(hook, { method: 'POST' }); return res.status(200).json({ ok: r.ok, status: r.status, at: new Date().toISOString() }); }
  catch (e) { console.error('cron', e); return res.status(502).json({ ok: false }); }
};
