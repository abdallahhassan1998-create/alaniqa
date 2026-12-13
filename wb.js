// أسعار السلع العالمية الشهرية (البنك الدولي — Pink Sheet): يُجلب وقت البناء
const fs = require('fs'); const { unzipSync, strFromU8 } = require('fflate');
const KEEP = { 'Barley': 'الشعير', 'Maize': 'الذرة', 'Sorghum': 'الذرة الرفيعة', 'Wheat, US SRW': 'القمح الأمريكي الطري الأحمر', 'Wheat, US HRW': 'القمح الأمريكي الصلب الأحمر', 'Soybeans': 'فول الصويا', 'Soybean meal': 'كسبة فول الصويا', 'Soybean oil': 'زيت فول الصويا', 'Sunflower oil': 'زيت دوار الشمس', 'Palm oil': 'زيت النخيل', 'Rapeseed oil': 'زيت اللفت', 'Rice, Thai 5% ': 'الأرز التايلندي 5%', 'Sugar, world': 'السكر (السعر العالمي)', 'Beef **': 'لحم البقر', 'Chicken **': 'الدجاج', 'Lamb **': 'لحم الضأن', 'Coffee, Arabica': 'البن العربي', 'Tea, avg 3 auctions': 'الشاي', 'Cocoa': 'الكاكاو', 'Fish meal': 'مسحوق السمك', 'Orange': 'البرتقال', 'Banana, Europe': 'الموز (أوروبا)', 'Urea ': 'اليوريا', 'DAP': 'سماد الداب', 'Crude oil, Brent': 'خام برنت' };
module.exports = async function wb() {
  try {
    const page = await (await fetch('https://www.worldbank.org/en/research/commodity-markets', { headers: { 'User-Agent': 'Mozilla/5.0' }, signal: AbortSignal.timeout(30000) })).text();
    const url = (page.match(/https:\/\/thedocs\.worldbank\.org[^"]*CMO-Historical-Data-Monthly\.xlsx/) || [])[0]; if (!url) throw new Error('no link');
    const buf = new Uint8Array(await (await fetch(url, { signal: AbortSignal.timeout(60000) })).arrayBuffer());
    const z = unzipSync(buf); const ss = []; const sx = strFromU8(z['xl/sharedStrings.xml']);
    for (const m of sx.matchAll(/<si>([\s\S]*?)<\/si>/g)) ss.push([...m[1].matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map(x => x[1]).join('').replace(/&amp;/g, '&'));
    const wbx = strFromU8(z['xl/workbook.xml']); const rels = strFromU8(z['xl/_rels/workbook.xml.rels']);
    const rid = (wbx.match(/<sheet[^>]*name="Monthly Prices"[^>]*r:id="([^"]+)"/) || [])[1]; const target = (rels.match(new RegExp(`Id="${rid}"[^>]*Target="([^"]+)"`)) || rels.match(new RegExp(`Target="([^"]+)"[^>]*Id="${rid}"`)) || [])[1];
    const sh = strFromU8(z['xl/' + target.replace(/^\/?xl\//, '')]); const rows = [];
    for (const r of sh.matchAll(/<row[^>]*r="(\d+)"[^>]*>([\s\S]*?)<\/row>/g)) { const cells = {}; for (const c of r[2].matchAll(/<c r="([A-Z]+)\d+"([^>]*)>(?:[\s\S]*?<v>([\s\S]*?)<\/v>)?[\s\S]*?<\/c>/g)) { let v = c[3]; if (/t="s"/.test(c[2]) && v != null) v = ss[+v]; cells[c[1]] = v; } rows.push(cells); }
    const hdr = rows.find(r => Object.values(r).includes('Barley')); const unit = rows[rows.indexOf(hdr) + 1];
    const cols = Object.entries(hdr).filter(([k, v]) => KEEP[v]);
    const data = rows.filter(r => /^\d{4}M\d\d$/.test(r.A || '')).slice(-120);
    const out = { source: url, page: 'https://www.worldbank.org/en/research/commodity-markets', fetchedAt: new Date().toISOString(), months: data.map(r => r.A), series: cols.map(([k, v]) => ({ en: v.trim(), ar: KEEP[v], unit: (unit[k] || '').replace(/[()]/g, ''), v: data.map(r => { const x = parseFloat(r[k]); return isFinite(x) ? +x.toFixed(3) : null; }) })) };
    fs.writeFileSync('public/data/wb.json', JSON.stringify(out)); console.log('wb', out.months[out.months.length - 1], out.series.length);
  } catch (e) { console.log('wb failed', String(e)); try { const t = await (await fetch('https://alaniqa.vercel.app/data/wb.json')).text(); JSON.parse(t); fs.writeFileSync('public/data/wb.json', t); } catch (_) {} }
};
