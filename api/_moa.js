// نشرة وزارة الزراعة اليومية لسوق عمّان المركزي (كميات وأسعار الجملة) — قيد التجربة
module.exports = async (req, res) => {
  const d = String(req.query.d || '').replace(/[^0-9-]/g, '').slice(0, 10);
  const url = `https://www.moa.gov.jo/ebv4.0/root_storage/ar/eb_list_page/${d}.pdf`;
  try { const r = await fetch(url, { signal: AbortSignal.timeout(20000), headers: { 'User-Agent': 'Mozilla/5.0' } }); const b = Buffer.from(await r.arrayBuffer()); res.status(200).json({ url, status: r.status, type: r.headers.get('content-type'), bytes: b.length, head: b.slice(0, 8).toString() }); }
  catch (e) { res.status(200).json({ url, error: String(e), cause: String(e.cause || '') }); }
};
