// سحب المنتجات الغذائية في كندا (الوكالة الكندية لفحص الأغذية CFIA) من ملف البيانات المفتوحة الحكومي كما نُشر
const SRC = 'https://recalls-rappels.canada.ca/sites/default/files/opendata-donneesouvertes/HCRSAMOpenData.json';
let CACHE = null, AT = 0;
module.exports = async (req, res) => {
  const q = String(req.query.q || '').toLowerCase().replace(/[^0-9a-z \-]/g, '').trim().slice(0, 40);
  const page = Math.max(1, Math.min(500, parseInt(req.query.page || '1', 10) || 1));
  try {
    if (!CACHE || Date.now() - AT > 6 * 3600e3) {
      const all = await (await fetch(SRC, { signal: AbortSignal.timeout(45000) })).json();
      CACHE = all.filter(x => x.Organization === 'CFIA').map(x => ({ id: x.NID, title: x.Title, url: x.URL, product: x.Product, issue: x.Issue, cat: x.Category, cls: x['Recall class'], date: x['Last updated'] })).sort((a, b) => String(b.date).localeCompare(String(a.date)));
      AT = Date.now();
    }
    if (req.query.id) { const x = CACHE.find(r => String(r.id) === String(req.query.id)); res.setHeader('Cache-Control', 's-maxage=21600'); return res.status(x ? 200 : 404).json({ record: x || null, link: x ? x.url : SRC }); }
    const L = q ? CACHE.filter(x => (`${x.title} ${x.product}`).toLowerCase().includes(q)) : CACHE;
    res.setHeader('Cache-Control', 's-maxage=21600, stale-while-revalidate=86400');
    res.status(200).json({ source: SRC, fetchedAt: new Date(AT).toISOString(), total: L.length, results: L.slice((page - 1) * 25, page * 25) });
  } catch (e) { res.status(502).json({ source: SRC, error: String(e) }); }
};
