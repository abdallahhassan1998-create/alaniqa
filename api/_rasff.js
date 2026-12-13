// نظام الإنذار السريع الأوروبي للأغذية والأعلاف (RASFF) — الإخطارات كما نشرتها المفوضية الأوروبية
module.exports = async (req, res) => {
  const q = String(req.query.q || '').replace(/[^0-9A-Za-z \-]/g, '').trim().slice(0, 40);
  const page = Math.max(1, Math.min(2000, parseInt(req.query.page || '1', 10) || 1));
  const url = 'https://webgate.ec.europa.eu/rasff-window/backend/public/notification/search/consolidated/';
  const body = { parameters: { pageNumber: page, itemsPerPage: 25 } }; if (q) body.subject = q;
  try {
    const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(25000) });
    const j = await r.json();
    res.setHeader('Cache-Control', 's-maxage=21600, stale-while-revalidate=86400');
    res.status(200).json({ source: 'https://webgate.ec.europa.eu/rasff-window/screen/search', fetchedAt: new Date().toISOString(), total: j.totalElements || 0, results: (j.notifications || []).map(n => ({ id: n.notifId, ref: n.reference, date: n.ecValidationDate, subject: n.subject, by: n.notifyingCountry && n.notifyingCountry.isoCode, origin: (n.originCountries || []).map(o => o.isoCode), cat: n.productCategory && n.productCategory.description, type: n.productType && n.productType.description, cls: n.notificationClassification && n.notificationClassification.description, risk: n.riskDecision && n.riskDecision.description })) });
  } catch (e) { res.status(502).json({ source: url, error: String(e) }); }
};
