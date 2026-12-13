// سجلات الشحنات: بيانات عمليات التصدير التفصيلية من الجمارك التشيلية (Servicio Nacional de Aduanas، بيانات مفتوحة)
// كل صف = بند في بيان تصدير جمركي (الشهر، البند الجمركي، الوجهة، الميناء، وسيلة النقل، شرط البيع، القيمة FOB، الوزن)
// المصدر لا ينشر أسماء الشركات. الناتج: public/data/tx/index.json و public/data/tx/cl-<HS4>.json (الفصول 01–24)
const fs = require('fs');
const { unzipSync } = require('fflate');
const PAGE = 'https://www.aduana.cl/base-de-datos-operaciones-de-salida/aduana/2024-11-12/153724.html';
const LIVE = 'https://alaniqa.vercel.app/data/tx/';
const num = s => { const v = parseFloat(String(s).replace(/"/g, '').replace(',', '.')); return isFinite(v) ? Math.round(v * 100) / 100 : null; };
async function fromSource(out) {
  let bufs = [];
  if (process.env.TX_ZIP) bufs = process.env.TX_ZIP.split(',').map(f => new Uint8Array(fs.readFileSync(f)));
  else {
    const html = await (await fetch(PAGE, { headers: { 'User-Agent': 'Mozilla/5.0' }, signal: AbortSignal.timeout(60000) })).text();
    const links = [...new Set([...html.matchAll(/href="([^"]*salida_da_[^"]*\.zip)"/gi)].map(m => new URL(m[1], PAGE).href))];
    if (!links.length) throw new Error('no zip link');
    for (const url of links) bufs.push(new Uint8Array(await (await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' }, signal: AbortSignal.timeout(300000) })).arrayBuffer()));
  }
  const codes = JSON.parse(fs.readFileSync('data/cl-codes.json', 'utf8'));
  const shards = {}; let year = 0, months = new Set();
  for (const buf of bufs) {
    const files = unzipSync(buf);
    for (const [name, data] of Object.entries(files)) {
      if (!/\.csv$/i.test(name)) continue;
      const lines = new TextDecoder('latin1').decode(data).split(/\r?\n/);
      const head = lines[0].split(';').map(s => s.replace(/"/g, ''));
      const I = k => head.indexOf(k);
      const c = { y: I('PERIODO'), m: I('MES'), op: I('COD_TIPO_OPERACION'), reg: I('COD_REGION_ORIGEN'), via: I('COD_VIA_TRANSPORTE'), port: I('COD_PUERTO_EMBARQUE'), dest: I('COD_PAIS_DESTINO'), cl: I('CLAUSULA_VENTA'), hs: I('ITEM_SA'), fob: I('FOB_US_DUSLEG'), kg: I('PESO_BRUTO_KG'), q: I('CANTIDAD_MERCANCIA'), u: I('COD_UNIDAD_MEDIDA') };
      if (Object.values(c).some(v => v < 0)) throw new Error('columns changed: ' + head.join(','));
      for (let i = 1; i < lines.length; i++) {
        if (!lines[i]) continue;
        const f = lines[i].split(';').map(s => s.replace(/"/g, ''));
        const hs = f[c.hs]; const ch = +hs.slice(0, 2);
        if (!(ch >= 1 && ch <= 24)) continue;
        year = Math.max(year, +f[c.y]); months.add(+f[c.m]);
        (shards[hs.slice(0, 4)] = shards[hs.slice(0, 4)] || []).push([+f[c.m], hs, codes.country[f[c.dest]] || 0, f[c.reg], f[c.port], f[c.via], f[c.cl], num(f[c.fob]), num(f[c.kg]), num(f[c.q]), f[c.u], f[c.op]]);
      }
    }
  }
  const total = Object.values(shards).reduce((a, r) => a + r.length, 0);
  if (total < 10000) throw new Error('few rows ' + total);
  fs.mkdirSync(out, { recursive: true });
  const idx = { fetchedAt: new Date().toISOString(), source: PAGE, country: 152, year, months: [...months].sort((a, b) => a - b), cols: ['month', 'hs8', 'dest', 'region', 'port', 'via', 'clause', 'fob', 'kg', 'qty', 'unit', 'op'], files: {}, total };
  for (const [h, rows] of Object.entries(shards)) { rows.sort((a, b) => b[0] - a[0] || b[7] - a[7]); fs.writeFileSync(`${out}/cl-${h}.json`, JSON.stringify({ hs4: h, year, rows })); idx.files[h] = rows.length; }
  fs.writeFileSync(`${out}/index.json`, JSON.stringify(idx));
  console.log('tx', year, idx.months.join(','), total, Object.keys(shards).length);
}
function fromRepo() {
  fs.mkdirSync('public/data/tx', { recursive: true });
  for (const f of fs.readdirSync('data/tx')) fs.copyFileSync('data/tx/' + f, 'public/data/tx/' + f);
  console.log('tx from repo', JSON.parse(fs.readFileSync('data/tx/index.json', 'utf8')).total);
}
// وقت البناء: نجرّب المصدر مباشرة، وإن رفض نستخدم النسخة المحفوظة في المستودع (data/tx)
module.exports = async function () {
  try { await fromSource('public/data/tx'); } catch (e) { console.log('tx source failed', String(e)); fromRepo(); }
  fs.copyFileSync('data/cl-codes.json', 'public/data/tx/codes.json');
};
module.exports.fromSource = fromSource;
