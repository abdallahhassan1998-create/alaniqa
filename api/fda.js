module.exports = async (req, res) => {
  const term = String(req.query.q || 'alfalfa').replace(/[^0-9A-Za-z ]/g, '').trim().slice(0, 40) || 'alfalfa';
  const skip = Math.max(0, Math.min(5000, parseInt(req.query.skip || '0', 10) || 0));
  const search = term.split(/\s+/).map(w => `product_description:${w}`).join('+AND+');
  const url = `https://api.fda.gov/food/enforcement.json?search=${search}&sort=report_date:desc&limit=25&skip=${skip}`;
  try {
    const r = await fetch(process.env.DATA_GOV_KEY ? url + '&api_key=' + process.env.DATA_GOV_KEY : url);
    const j = await r.json();
    res.setHeader('Cache-Control', 's-maxage=21600, stale-while-revalidate=86400');
    res.status(200).json({ source: url, fetchedAt: new Date().toISOString(), total: j.meta?.results?.total || 0, results: j.results || [], error: j.error?.message || null });
  } catch (e) {
    res.status(502).json({ source: url, error: String(e) });
  }
};
