// يبني نسخة ثابتة من البيانات وقت النشر لتظهر الصفحات فورًا
const fs = require('fs');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const K = ['reporterCode','partnerCode','refYear','primaryValue','netWgt','qty','cifvalue','fobvalue','isNetWgtEstimated'];
const HS = ['121410','121490','121300','100390','100590','230400','230230'];
async function q(params) {
  const KEY = process.env.COMTRADE_KEY;
  const url = (KEY ? 'https://comtradeapi.un.org/data/v1/get/C/A/HS?' : 'https://comtradeapi.un.org/public/v1/preview/C/A/HS?') + new URLSearchParams(KEY ? { ...params, partner2Code: 0, customsCode: 'C00', motCode: 0 } : params);
  const H = KEY ? { 'Ocp-Apim-Subscription-Key': KEY } : {};
  for (let i = 0; i < 8; i++) {
    let wait = 1500;
    try {
      const r = await fetch(url, { headers: H, signal: AbortSignal.timeout(20000) });
      const txt = await r.text(); let j = null; try { j = JSON.parse(txt) } catch (e) {}
      if (j && Array.isArray(j.data)) return { url, rows: j.data.map(x => Object.fromEntries(K.map(k => [k, x[k] ?? null]))) };
      const m = /again in (\d+) second/.exec(txt); if (m) wait = (+m[1] + 0.5) * 1000;
    } catch (e) {}
    await sleep(wait);
  }
  return { url, rows: [], failed: true };
}
(async () => {
  fs.mkdirSync('public/data', { recursive: true });
  let html = fs.readFileSync('index.html', 'utf8');
  if (fs.existsSync('patch.json')) for (const [a, b] of JSON.parse(fs.readFileSync('patch.json', 'utf8'))) html = html.split(a).join(b);
  fs.writeFileSync('public/index.html', html);
  try { const r = await fetch('https://comtradeapi.un.org/files/v1/app/reference/partnerAreas.json'); const j = await r.json(); const o = {}; for (const x of j.results || []) o[x.PartnerCode] = [x.PartnerCodeIsoAlpha2 || '', x.PartnerDesc || '']; fs.writeFileSync('public/data/names.json', JSON.stringify(o)); } catch (e) { console.log('names failed') }
  const sum = { fetchedAt: new Date().toISOString(), items: {} }; let sf = false;
  for (const hs of HS) {
    const jobs = {
      world_exp: [{ period: 2024, partnerCode: 0, flowCode: 'X', cmdCode: hs }],
      world_imp: [{ period: 2024, partnerCode: 0, flowCode: 'M', cmdCode: hs }],
      jo_imp: [2020,2021,2022,2023,2024].map(y => ({ reporterCode: 400, period: y, flowCode: 'M', cmdCode: hs })),
      to_jo: [2023,2024].map(y => ({ partnerCode: 400, period: y, flowCode: 'X', cmdCode: hs })),
      eg_exp: [2023,2024].map(y => ({ reporterCode: 818, period: y, flowCode: 'X', cmdCode: hs })),
    };
    const out = { hs, fetchedAt: new Date().toISOString() }; let failed = false;
    for (const [key, list] of Object.entries(jobs)) {
      const urls = []; let rows = [];
      for (const p of list) { const r = await q(p); urls.push(r.url); rows = rows.concat(r.rows); if (r.failed) failed = true; await sleep(process.env.COMTRADE_KEY ? 300 : 1100); }
      out[key] = { url: urls[urls.length - 1], urls, rows };
    }
    if (!failed) fs.writeFileSync(`public/data/p-${hs}.json`, JSON.stringify(out));
    const jo = out.jo_imp.rows.filter(r => r.refYear == 2024 && r.partnerCode === 0);
    sum.items[hs] = { url: out.jo_imp.urls[4], rows: jo }; if (failed) sf = true;
    console.log(hs, failed ? 'FAILED' : 'ok');
  }
  if (!sf) fs.writeFileSync('public/data/summary.json', JSON.stringify(sum));
})();
