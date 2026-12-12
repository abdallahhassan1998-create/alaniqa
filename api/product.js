const { q, sleep } = require('./_ct');
const HS = ['121410','121490','121300','100390','100590','230400','230230'];
module.exports = async (req, res) => {
  const hs = String(req.query.hs || '');
  if (!HS.includes(hs)) return res.status(400).json({ error: 'unknown product' });
  const jobs = {
    world_exp: [{ period: 2024, partnerCode: 0, flowCode: 'X', cmdCode: hs }],
    world_imp: [{ period: 2024, partnerCode: 0, flowCode: 'M', cmdCode: hs }],
    jo_imp: [2020,2021,2022,2023,2024].map(y => ({ reporterCode: 400, period: y, flowCode: 'M', cmdCode: hs })),
    to_jo: [2023,2024].map(y => ({ partnerCode: 400, period: y, flowCode: 'X', cmdCode: hs })),
    eg_exp: [2023,2024].map(y => ({ reporterCode: 818, period: y, flowCode: 'X', cmdCode: hs })),
  };
  const out = { hs, fetchedAt: new Date().toISOString() };
  let failed = false;
  for (const [key, list] of Object.entries(jobs)) {
    const urls = []; let rows = [];
    for (const p of list) { const r = await q(p); urls.push(r.url); rows = rows.concat(r.rows); if (r.failed) failed = true; await sleep(350); }
    out[key] = { url: urls[urls.length - 1], urls, rows };
  }
  res.setHeader('Cache-Control', failed ? 'no-store' : 's-maxage=86400, stale-while-revalidate=604800');
  res.status(200).json(out);
};
