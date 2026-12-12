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

// كل المنتجات: البنود (HS4) والمنتجات التفصيلية (HS6) بطلبات مجمّعة
const KB = ['reporterCode','partnerCode','refYear','primaryValue','netWgt','isNetWgtEstimated','cmdCode'];
const P = {
  jo_imp: { reporterCode: 400, period: '2020,2021,2022,2023,2024', flowCode: 'M' },
  to_jo: { partnerCode: 400, period: '2023,2024', flowCode: 'X' },
  eg_exp: { reporterCode: 818, period: '2023,2024', flowCode: 'X' },
  world_exp: { partnerCode: 0, period: 2024, flowCode: 'X' },
  world_imp: { partnerCode: 0, period: 2024, flowCode: 'M' },
};
async function qb(codes, params) {
  const KEY = process.env.COMTRADE_KEY;
  const url = 'https://comtradeapi.un.org/data/v1/get/C/A/HS?' + new URLSearchParams({ ...params, cmdCode: codes.join(','), partner2Code: 0, customsCode: 'C00', motCode: 0 });
  for (let i = 0; i < 6; i++) {
    try {
      const r = await fetch(url, { headers: { 'Ocp-Apim-Subscription-Key': KEY }, signal: AbortSignal.timeout(110000) });
      const j = await r.json();
      if (j && Array.isArray(j.data)) return j.data.map(x => Object.fromEntries(KB.map(k => [k, x[k] ?? null])));
      if (j && j.statusCode === 403) { console.log('QUOTA:', j.message); return null; }
    } catch (e) {}
    await sleep(3000);
  }
  return null;
}
// يجلب كل الأكواد على دفعات (150 كودًا في الطلب) ويكتب ملفًا لكل كود
async function level(codes, names, parentOf) {
  const R = {}; for (const k in P) R[k] = [];
  for (let i = 0; i < codes.length; i += 150) {
    const part = codes.slice(i, i + 150);
    for (const [k, p] of Object.entries(P)) {
      const rows = await qb(part, p); if (!rows) { console.log('FAILED', k, i); return null; }
      R[k].push(...rows); await sleep(1200);
    }
  }
  const pub = (p, h) => 'https://comtradeapi.un.org/public/v1/preview/C/A/HS?' + new URLSearchParams({ ...p, cmdCode: h });
  const by = {}; for (const k in R) for (const r of R[k]) { const c = r.cmdCode; delete r.cmdCode; ((by[c] ??= {})[k] ??= []).push(r); }
  const now = new Date().toISOString(); const items = [];
  for (const h of codes) {
    const out = { hs: h, fetchedAt: now };
    for (const [k, p] of Object.entries(P)) {
      const urls = String(p.period).split(',').map(y => pub({ ...p, period: y }, h));
      out[k] = { url: urls[urls.length - 1], urls, rows: (by[h] && by[h][k]) || [] };
    }
    fs.writeFileSync(`public/data/p-${h}.json`, JSON.stringify(out));
    const t = out.jo_imp.rows.filter(r => r.refYear == 2024 && r.partnerCode === 0);
    items.push({ h, c: h.slice(0, 2), p: parentOf(h), ar: names[h], v: t.reduce((a, r) => a + (r.primaryValue || 0), 0), w: t.reduce((a, r) => a + (r.netWgt || 0), 0), e: t.some(r => r.isNetWgtEstimated), u: out.jo_imp.urls[4] });
  }
  return items.sort((a, b) => a.h.localeCompare(b.h)).sort((a, b) => a.p.localeCompare(b.p) || b.v - a.v);
}

// نسخ البيانات من الموقع المنشور بدل استهلاك حد المفتاح اليومي
const LIVE = 'https://alaniqa.vercel.app/data/';
async function mirror() {
  const get = async f => { for (let i = 0; i < 4; i++) { try { const r = await fetch(LIVE + f, { signal: AbortSignal.timeout(30000) }); if (r.ok) return await r.text(); } catch (e) {} await sleep(1000); } return null; };
  const cat = await get('catalog.json'); if (!cat) return false;
  const c = JSON.parse(cat); const files = ['catalog.json', 'summary.json', ...c.items.concat(c.subs).map(x => `p-${x.h}.json`)];
  let ok = 0;
  for (let i = 0; i < files.length; i += 25) {
    const res = await Promise.all(files.slice(i, i + 25).map(async f => { const t = f === 'catalog.json' ? cat : await get(f); if (t) { fs.writeFileSync('public/data/' + f, t); return 1 } return 0; }));
    ok += res.reduce((a, b) => a + b, 0);
  }
  console.log('mirrored', ok, 'of', files.length);
  return ok === files.length;
}

(async () => {
  fs.mkdirSync('public/data', { recursive: true });
  let html = fs.readFileSync('index.html', 'utf8');
  if (fs.existsSync('patch.json')) for (const [a, b] of JSON.parse(fs.readFileSync('patch.json', 'utf8'))) html = html.split(a).join(b);
  fs.writeFileSync('public/index.html', html);
  try { const r = await fetch('https://comtradeapi.un.org/files/v1/app/reference/partnerAreas.json'); const j = await r.json(); const o = {}; for (const x of j.results || []) o[x.PartnerCode] = [x.PartnerCodeIsoAlpha2 || '', x.PartnerDesc || '']; fs.writeFileSync('public/data/names.json', JSON.stringify(o)); } catch (e) { console.log('names failed') }
  // التحديث من المصدر فقط عند DATA_REFRESH=1، وإلا نسخ من الموقع المنشور
  if (process.env.DATA_REFRESH !== '1' || !process.env.COMTRADE_KEY) { if (await mirror()) return; console.log('mirror failed, fetching from source'); }
  if (!process.env.COMTRADE_KEY) { console.log('no COMTRADE_KEY: product data not built'); process.exit(1); }
  const AR = JSON.parse(fs.readFileSync('data/hs-ar.json', 'utf8'));
  const items = await level(Object.keys(AR.headings), AR.headings, h => h.slice(0, 2));
  const subs = await level(Object.keys(AR.products), AR.products, h => h.slice(0, 4));
  if (!items || !subs) { console.log('source failed, falling back to mirror'); if (await mirror()) return; console.log('BUILD DATA FAILED'); process.exit(1); }
  const now = new Date().toISOString();
  const strip = l => l.map(({ u, ...x }) => x);
  fs.writeFileSync('public/data/catalog.json', JSON.stringify({ fetchedAt: now, chapters: AR.chapters, items: strip(items), subs: strip(subs) }));
  const sum = { fetchedAt: now, items: {} };
  for (const x of subs.filter(x => HS.includes(x.h))) sum.items[x.h] = { url: x.u, rows: [{ partnerCode: 0, refYear: 2024, primaryValue: x.v, netWgt: x.w, isNetWgtEstimated: x.e }] };
  fs.writeFileSync('public/data/summary.json', JSON.stringify(sum));
  console.log('catalog', items.length, 'products', subs.length);
})();
