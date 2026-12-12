const { q, sleep } = require('./_ct');
const HS = ['121410','121490','121300','100390','100590','230400','230230'];
module.exports = async (req, res) => {
  const out = { fetchedAt: new Date().toISOString(), items: {} };
  let failed = false;
  for (const hs of HS) {
    const r = await q({ reporterCode: 400, period: 2024, flowCode: 'M', cmdCode: hs, partnerCode: 0 });
    if (r.failed) failed = true;
    out.items[hs] = { url: r.url, rows: r.rows };
    await sleep(350);
  }
  res.setHeader('Cache-Control', failed ? 'no-store' : 's-maxage=86400, stale-while-revalidate=604800');
  res.status(200).json(out);
};
