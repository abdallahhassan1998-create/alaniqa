// واردات دولة ما من منتج حسب المنشأ (UN Comtrade بالمفتاح)، للمعالجات والتحليلات
module.exports = async (req, res) => {
  const r = String(req.query.r || '').replace(/\D/g, '').slice(0, 3), hs = String(req.query.hs || '').replace(/\D/g, ''), f = req.query.f === 'X' ? 'X' : 'M';
  if (!r || !/^\d{4}(\d\d)?$/.test(hs)) return res.status(400).json({ error: 'params' });
  const KEY = process.env.COMTRADE_KEY; if (!KEY) return res.status(503).json({ error: 'key' });
  for (const y of [2024, 2023]) {
    const url = 'https://comtradeapi.un.org/data/v1/get/C/A/HS?' + new URLSearchParams({ reporterCode: r, period: y, flowCode: f, cmdCode: hs, partner2Code: 0, customsCode: 'C00', motCode: 0 });
    try {
      const j = await (await fetch(url, { headers: { 'Ocp-Apim-Subscription-Key': KEY }, signal: AbortSignal.timeout(40000) })).json();
      if (j && Array.isArray(j.data) && j.data.length) {
        res.setHeader('Cache-Control', 's-maxage=2592000, stale-while-revalidate=2592000');
        return res.status(200).json({ r: +r, hs, f, year: y, source: 'https://comtradeapi.un.org/public/v1/preview/C/A/HS?' + new URLSearchParams({ reporterCode: r, period: y, flowCode: f, cmdCode: hs }), rows: j.data.map(x => [x.partnerCode, x.primaryValue, x.netWgt, x.isNetWgtEstimated ? 1 : 0]) });
      }
      if (j && j.statusCode === 403) break;
    } catch (e) {}
  }
  res.setHeader('Cache-Control', 's-maxage=3600'); res.status(200).json({ r: +r, hs, rows: [] });
};
