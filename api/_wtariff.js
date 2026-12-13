// التعرفة الجمركية (الدولة الأولى بالرعاية) لأي دولة ومنتج HS6 من WITS/TRAINS — البنك الدولي
module.exports = async (req, res) => {
  const r = String(req.query.r || '').replace(/\D/g, '').slice(0, 3).padStart(3, '0'), hs = String(req.query.hs || '').replace(/\D/g, '').slice(0, 6);
  if (hs.length !== 6) return res.status(400).json({ error: 'hs6' });
  const y0 = new Date().getUTCFullYear() - 1;
  for (let y = y0; y >= y0 - 6; y--) {
    const url = `https://wits.worldbank.org/API/V1/SDMX/V21/datasource/TRN/reporter/${r}/partner/000/product/${hs}/year/${y}/datatype/reported`;
    try { const x = await (await fetch(url, { signal: AbortSignal.timeout(15000) })).text(); const m = /OBS_VALUE="([\d.]+)"[^>]*MIN_RATE="([\d.]+)"[^>]*MAX_RATE="([\d.]+)"/.exec(x); if (m) { res.setHeader('Cache-Control', 's-maxage=2592000'); return res.status(200).json({ r, hs, year: y, rate: +m[1], min: +m[2], max: +m[3], source: url }); } } catch (e) {}
  }
  res.setHeader('Cache-Control', 's-maxage=86400'); res.status(200).json({ r, hs, rate: null });
};
