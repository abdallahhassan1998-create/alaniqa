const K = ['reporterCode','partnerCode','refYear','primaryValue','netWgt','qty','cifvalue','fobvalue','isNetWgtEstimated'];
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function q(params) {
  const KEY = process.env.COMTRADE_KEY;
  const url = (KEY ? 'https://comtradeapi.un.org/data/v1/get/C/A/HS?' : 'https://comtradeapi.un.org/public/v1/preview/C/A/HS?') + new URLSearchParams(KEY ? { ...params, partner2Code: 0, customsCode: 'C00', motCode: 0 } : params);
  const H = KEY ? { 'Ocp-Apim-Subscription-Key': KEY } : {};
  for (let i = 0; i < 4; i++) {
    try {
      const r = await fetch(url, { headers: H });
      const j = await r.json();
      if (j && Array.isArray(j.data)) return { url, rows: j.data.map(x => Object.fromEntries(K.map(k => [k, x[k] ?? null]))) };
    } catch (e) {}
    await sleep(1500 * (i + 1));
  }
  return { url, rows: [], failed: true };
}
module.exports = { q, sleep };
