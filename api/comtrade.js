module.exports = async (req, res) => {
  const q = new URLSearchParams();
  for (const k of ['reporterCode', 'partnerCode', 'period', 'flowCode', 'cmdCode']) {
    if (req.query[k] !== undefined) q.set(k, String(req.query[k]).replace(/[^0-9A-Za-z]/g, '').slice(0, 12));
  }
  const freq = req.query.freq === 'M' ? 'M' : 'A';
  const url = `https://comtradeapi.un.org/public/v1/preview/C/${freq}/HS?${q}`;
  try {
    const r = await fetch(url);
    const j = await r.json();
    res.setHeader('Cache-Control', 's-maxage=43200, stale-while-revalidate=604800');
    res.status(200).json({ source: url, fetchedAt: new Date().toISOString(), ...j });
  } catch (e) {
    res.status(502).json({ source: url, error: String(e) });
  }
};
