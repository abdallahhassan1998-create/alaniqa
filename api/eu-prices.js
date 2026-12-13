// أسعار الجملة المحلية الأسبوعية في دول الاتحاد الأوروبي كما تنشرها المفوضية الأوروبية (Agri-food data portal)
// + أسعار صرف اليورو مقابل الدولار من البنك المركزي الأوروبي
const B = 'https://api.tech.ec.europa.eu/agrifood/api/';
const CAT = {
  cereal: r => [r.productName, r.marketName, r.stageName],
  oilseeds: r => [r.product, r.market, [r.productType, r.marketStage].filter(x => x && x !== 'N.A.' && x !== 'Not Defined').join(' · ')],
  rice: r => ['Rice ' + r.stage, '', [r.type, r.variety].filter(x => x && x !== 'N.A.').join(' · ')],
  dairy: r => [r.product, '', ''],
  poultry: r => [r.productName, '', ''],
  beef: r => [r.category, '', r.productCode],
  oliveOil: r => [r.product, r.market, ''],
  sheepAndGoat: r => [r.category, r.marketName, ''],
};
const num = s => { if (s == null) return null; s = String(s).replace(/[^\d.,]/g, ''); if (!s) return null; const a = s.lastIndexOf(','), b = s.lastIndexOf('.'); if (a > b) s = s.replace(/\./g, '').replace(',', '.'); else s = s.replace(/,/g, ''); const v = parseFloat(s); return isFinite(v) ? v : null; };
const perKg = u => /100\s*kg/i.test(u || '') ? 100 : /ton/i.test(u || '') ? 1000 : null;
const dmy = d => { const m = /^(\d\d)\/(\d\d)\/(\d{4})$/.exec(d || ''); return m ? `${m[3]}-${m[2]}-${m[1]}` : null; };
const fmtD = t => { const d = new Date(t); return `${String(d.getUTCDate()).padStart(2, '0')}/${String(d.getUTCMonth() + 1).padStart(2, '0')}/${d.getUTCFullYear()}`; };
module.exports = async (req, res) => {
  const cat = String(req.query.cat || ''); if (!CAT[cat]) return res.status(400).json({ error: 'cat' });
  const ms = String(req.query.ms || '').toUpperCase().replace(/[^A-Z+]/g, '').slice(0, 5);
  const product = String(req.query.p || '').slice(0, 80);
  const years = req.query.y === '3' ? 3 : 1;
  const from = Date.now() - years * 365 * 864e5;
  const url = B + cat + '/prices?' + new URLSearchParams({ beginDate: fmtD(from), endDate: fmtD(Date.now()), ...(ms ? { memberStateCodes: ms } : {}) });
  try {
    const [r, fx] = await Promise.all([
      fetch(url, { signal: AbortSignal.timeout(50000) }).then(r => r.json()),
      fetch(`https://data-api.ecb.europa.eu/service/data/EXR/D.USD.EUR.SP00.A?format=csvdata&startPeriod=${new Date(from - 14 * 864e5).toISOString().slice(0, 10)}`, { signal: AbortSignal.timeout(20000) }).then(r => r.text()).catch(() => ''),
    ]);
    const rows = [];
    for (const x of Array.isArray(r) ? r : []) {
      const [p, m, s] = CAT[cat](x); if (product && p !== product) continue;
      const v = num(x.price), f = perKg(x.unit), d = dmy(x.beginDate); if (v == null || !f || !d) continue;
      rows.push([d, x.memberStateCode, p, m || '', s || '', +(v / f).toFixed(4)]);
    }
    const rates = {}; for (const l of fx.split('\n').slice(1)) { const c = l.split(','); const d = c[6], v = parseFloat(c[7]); if (/^\d{4}-\d\d-\d\d$/.test(d) && isFinite(v)) rates[d] = v; }
    res.setHeader('Cache-Control', 's-maxage=43200, stale-while-revalidate=172800');
    res.status(200).json({ source: url, fx: 'https://data.ecb.europa.eu/data/datasets/EXR/EXR.D.USD.EUR.SP00.A', fetchedAt: new Date().toISOString(), cols: ['week', 'country', 'product', 'market', 'detail', 'eurPerKg'], rows, rates });
  } catch (e) { res.status(502).json({ source: url, error: String(e) }); }
};
