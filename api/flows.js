// تدفّقات التجارة بين الدول لمنتج واحد (ما أبلغت به الدول المصدّرة)، من UN Comtrade بالمفتاح، مع تخزين مؤقت طويل
module.exports = async (req, res) => {
  const hs = String(req.query.hs || '').replace(/\D/g, '');
  const y = String(req.query.y || '2024').replace(/\D/g, '').slice(0, 4);
  if (!/^\d{4}(\d\d)?$/.test(hs)) return res.status(400).json({ error: 'hs' });
  const KEY = process.env.COMTRADE_KEY; if (!KEY) return res.status(503).json({ error: 'key' });
  const q = { period: y, flowCode: 'X', cmdCode: hs, partner2Code: 0, customsCode: 'C00', motCode: 0 };
  const url = 'https://comtradeapi.un.org/data/v1/get/C/A/HS?' + new URLSearchParams(q);
  const pub = 'https://comtradeapi.un.org/public/v1/preview/C/A/HS?' + new URLSearchParams({ period: y, flowCode: 'X', cmdCode: hs });
  try {
    let j = null;
    for (let i = 0; i < 3 && !j; i++) { try { const r = await fetch(url, { headers: { 'Ocp-Apim-Subscription-Key': KEY }, signal: AbortSignal.timeout(40000) }); const x = await r.json(); if (Array.isArray(x.data)) j = x; else if (x.statusCode === 403) break; } catch (e) {} if (!j) await new Promise(r => setTimeout(r, 1500)); }
    if (!j) { res.setHeader('Cache-Control', 'no-store'); return res.status(502).json({ error: 'source', source: pub }); }
    // نستبعد «العالم» وتجمّعات الدول (رموز فوق 899 أو ضمن قائمة المناطق)
    const AREA = new Set([0, 97, 290, 377, 472, 490, 492, 527, 568, 577, 636, 637, 697, 837, 838, 839, 849, 879, 899]);
    const rows = j.data.filter(x => !AREA.has(x.partnerCode) && !AREA.has(x.reporterCode) && x.primaryValue > 0).map(x => [x.reporterCode, x.partnerCode, x.primaryValue, x.netWgt, x.isNetWgtEstimated ? 1 : 0]).sort((a, b) => b[2] - a[2]);
    res.setHeader('Cache-Control', 's-maxage=2592000, stale-while-revalidate=2592000');
    res.status(200).json({ hs, year: +y, source: pub, fetchedAt: new Date().toISOString(), total: rows.length, cols: ['exporter', 'importer', 'value', 'kg', 'est'], rows: rows.slice(0, 40) });
  } catch (e) { res.status(502).json({ error: String(e), source: pub }); }
};
