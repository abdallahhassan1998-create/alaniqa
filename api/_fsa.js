// تنبيهات وكالة معايير الغذاء البريطانية (FSA): سحب المنتجات وتنبيهات الحساسية — ترخيص الحكومة المفتوح OGL
const B = 'https://data.food.gov.uk/food-alerts/id';
const T = t => (t || []).map(x => String(x).split('/').pop()).find(x => ['AA', 'PRIN', 'FAFA'].includes(x)) || '';
module.exports = async (req, res) => {
  try {
    if (req.query.id) {
      const id = String(req.query.id).replace(/[^A-Za-z0-9\-]/g, '').slice(0, 30);
      const j = await (await fetch(`${B}/${id}.json`, { signal: AbortSignal.timeout(20000) })).json(); const x = j.items && j.items[0] || j.item || null;
      res.setHeader('Cache-Control', 's-maxage=86400');
      return res.status(x ? 200 : 404).json({ record: x, link: x && x.alertURL || `https://www.food.gov.uk/news-alerts/alert/${id.toLowerCase()}` });
    }
    const q = String(req.query.q || '').replace(/[^0-9A-Za-z \-]/g, '').trim().slice(0, 40);
    const page = Math.max(1, Math.min(200, parseInt(req.query.page || '1', 10) || 1));
    const url = `${B}?_limit=25&_offset=${(page - 1) * 25}&_sort=-created${q ? '&search=' + encodeURIComponent(q) : ''}`;
    const j = await (await fetch(url, { signal: AbortSignal.timeout(25000) })).json();
    res.setHeader('Cache-Control', 's-maxage=21600, stale-while-revalidate=86400');
    res.status(200).json({ source: 'https://www.food.gov.uk/news-alerts/search/alerts', fetchedAt: new Date().toISOString(), more: (j.items || []).length === 25, results: (j.items || []).map(x => ({ id: x.notation, title: x.title, date: x.created, type: T([].concat(x.type || [])), business: x.reportingBusiness && x.reportingBusiness.commonName, risk: ((x.problem || [])[0] || {}).riskStatement })) });
  } catch (e) { res.status(502).json({ error: String(e) }); }
};
