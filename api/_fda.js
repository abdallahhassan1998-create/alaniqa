module.exports = async (req, res) => {
  if (req.query.id) {
    const id = String(req.query.id).replace(/[^A-Za-z0-9\-]/g, '').slice(0, 30);
    const u = `https://api.fda.gov/food/enforcement.json?search=recall_number:"${id}"&limit=1`;
    try { const j = await (await fetch(process.env.DATA_GOV_KEY ? u + '&api_key=' + process.env.DATA_GOV_KEY : u)).json(); const x = (j.results || [])[0]; res.setHeader('Cache-Control', 's-maxage=86400'); return res.status(x ? 200 : 404).json({ record: x || null, link: u }); } catch (e) { return res.status(502).json({ error: String(e) }); }
  }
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
