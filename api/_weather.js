// المناخ الشهري (الأمطار ودرجة الحرارة) من وكالة ناسا NASA POWER — بيانات عامة مجانية لأي استخدام
module.exports = async (req, res) => {
  const lat = Math.max(-90, Math.min(90, parseFloat(req.query.lat))), lon = Math.max(-180, Math.min(180, parseFloat(req.query.lon)));
  if (!isFinite(lat) || !isFinite(lon)) return res.status(400).json({ error: 'coords' });
  const y = new Date().getUTCFullYear();
  const url = `https://power.larc.nasa.gov/api/temporal/monthly/point?parameters=PRECTOTCORR,T2M&community=AG&longitude=${lon.toFixed(2)}&latitude=${lat.toFixed(2)}&start=${y - 5}&end=${y - 1}&format=JSON`;
  try {
    const j = await (await fetch(url, { signal: AbortSignal.timeout(50000) })).json();
    const p = j.properties && j.properties.parameter; if (!p) throw new Error('no data');
    res.setHeader('Cache-Control', 's-maxage=2592000, stale-while-revalidate=2592000');
    res.status(200).json({ source: url, rain: p.PRECTOTCORR, temp: p.T2M });
  } catch (e) { res.status(502).json({ error: String(e), source: url }); }
};
