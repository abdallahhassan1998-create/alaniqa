// أسعار باب المزرعة السنوية لدول الاتحاد الأوروبي (Eurostat — apri_ap_crpouta)
module.exports = async (req, res) => {
  const code = String(req.query.code || '').replace(/\D/g, '').slice(0, 8);
  if (code.length !== 8) return res.status(400).json({ error: 'code' });
  const y = new Date().getUTCFullYear() - 5;
  const url = `https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/apri_ap_crpouta?format=JSON&lang=EN&prod_veg=${code}&currency=EUR&sinceTimePeriod=${y}`;
  try {
    const j = await (await fetch(url, { signal: AbortSignal.timeout(40000) })).json();
    const d = j.dimension, size = j.size, ids = j.id; const geo = Object.keys(d.geo.category.index), time = Object.keys(d.time.category.index).sort();
    const gi = ids.indexOf('geo'), ti = ids.indexOf('time'); const stride = i => size.slice(i + 1).reduce((a, b) => a * b, 1);
    const rows = {};
    for (const [k, v] of Object.entries(j.value || {})) { const n = +k; const g = geo.find(x => d.geo.category.index[x] === Math.floor(n / stride(gi)) % size[gi]); const t = Object.keys(d.time.category.index).find(x => d.time.category.index[x] === Math.floor(n / stride(ti)) % size[ti]); (rows[g] ||= {})[t] = v; }
    res.setHeader('Cache-Control', 's-maxage=604800, stale-while-revalidate=604800');
    res.status(200).json({ source: `https://ec.europa.eu/eurostat/databrowser/view/apri_ap_crpouta/default/table?lang=en`, label: d.prod_veg.category.label[code], years: time, rows });
  } catch (e) { res.status(502).json({ error: String(e) }); }
};
