module.exports = async (req, res) => {
  try {
    const r = await fetch('https://comtradeapi.un.org/files/v1/app/reference/partnerAreas.json');
    const j = await r.json();
    const out = {};
    for (const x of j.results || []) out[x.PartnerCode] = [x.PartnerCodeIsoAlpha2 || '', x.PartnerDesc || ''];
    res.setHeader('Cache-Control', 's-maxage=2592000');
    res.status(200).json(out);
  } catch (e) { res.status(502).json({}); }
};
