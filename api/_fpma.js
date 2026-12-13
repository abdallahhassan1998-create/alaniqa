// سلسلة أسعار جملة شهرية واحدة من أداة رصد أسعار الغذاء (FAO GIEWS FPMA) — CC-BY-4.0
module.exports = async (req, res) => {
  const id = String(req.query.id || ''); if (!/^[0-9a-f-]{36}$/.test(id)) return res.status(400).json({ error: 'params' });
  try {
    const j = await (await fetch(`https://fpma.fao.org/giews/v4/global/price_module/api/v1/FpmaSeriePrice/${id}/?periodicity=monthly&format=json`, { signal: AbortSignal.timeout(25000) })).json();
    const P = (j.datapoints || []).filter(d => d.periodicity === 'monthly').map(d => [d.date.slice(0, 7), d.price_value, d.price_value_dollar]).sort((a, b) => a[0] < b[0] ? -1 : 1).slice(-37);
    res.setHeader('Cache-Control', 's-maxage=86400, stale-while-revalidate=604800');
    res.status(200).json({ id, source: 'https://fpma.fao.org/giews/fpmat4/#/dashboard/tool/domestic', points: P });
  } catch (e) { res.status(502).json({ error: String(e) }); }
};
