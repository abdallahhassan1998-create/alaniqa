// الأخبار: مصادر مجانية قابلة للاستبدال. كل مصدر وحدة مستقلة؛ يُجرَّب بالترتيب، ويُنتقل إلى التالي عند الخطأ أو نفاد الحد،
// وتُدمج النتائج وتُزال المكررات. المصادر ذات المفاتيح تعمل فقط إذا كان مفتاحها في متغيرات Vercel.
const T = ms => AbortSignal.timeout(ms);
const strip = s => String(s || '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
const P = {
  newsdata: { key: 'NEWSDATA_KEY', fetch: async (q, d, k) => { const j = await (await fetch(`https://newsdata.io/api/1/latest?apikey=${k}&qInTitle=${encodeURIComponent(q)}&language=ar`, { signal: T(15000) })).json(); if (j.status !== 'success') throw new Error(j.results && j.results.message || 'newsdata'); return (j.results || []).map(a => ({ title: a.title, url: a.link, source: a.source_name || a.source_id, date: a.pubDate, desc: a.description })); } },
  gnews: { key: 'GNEWS_KEY', fetch: async (q, d, k) => { const j = await (await fetch(`https://gnews.io/api/v4/search?q=${encodeURIComponent(q)}&lang=ar&max=10&from=${new Date(Date.now() - d * 864e5).toISOString()}&apikey=${k}`, { signal: T(15000) })).json(); if (!j.articles) throw new Error(j.errors ? String(j.errors) : 'gnews'); return j.articles.map(a => ({ title: a.title, url: a.url, source: a.source && a.source.name, date: a.publishedAt, desc: a.description })); } },
  thenewsapi: { key: 'THENEWSAPI_KEY', fetch: async (q, d, k) => { const j = await (await fetch(`https://api.thenewsapi.com/v1/news/all?api_token=${k}&search=${encodeURIComponent(q)}&language=ar&published_after=${new Date(Date.now() - d * 864e5).toISOString().slice(0, 10)}`, { signal: T(15000) })).json(); if (!j.data) throw new Error(j.error ? j.error.message : 'thenewsapi'); return j.data.map(a => ({ title: a.title, url: a.url, source: a.source, date: a.published_at, desc: a.description })); } },
  currents: { key: 'CURRENTS_KEY', fetch: async (q, d, k) => { const j = await (await fetch(`https://api.currentsapi.services/v1/search?keywords=${encodeURIComponent(q)}&language=ar&apiKey=${k}`, { signal: T(15000) })).json(); if (j.status !== 'ok') throw new Error(j.msg || 'currents'); return (j.news || []).map(a => ({ title: a.title, url: a.url, source: (a.url.match(/\/\/([^/]+)/) || [])[1], date: a.published, desc: a.description })); } },
  worldnews: { key: 'WORLDNEWS_KEY', fetch: async (q, d, k) => { const j = await (await fetch(`https://api.worldnewsapi.com/search-news?text=${encodeURIComponent(q)}&language=ar&number=20&earliest-publish-date=${new Date(Date.now() - d * 864e5).toISOString().slice(0, 10)}&api-key=${k}`, { signal: T(15000) })).json(); if (!j.news) throw new Error(j.message || 'worldnews'); return j.news.map(a => ({ title: a.title, url: a.url, source: (a.url.match(/\/\/([^/]+)/) || [])[1], date: a.publish_date, desc: strip(a.text).slice(0, 300) })); } },
  mediastack: { key: 'MEDIASTACK_KEY', fetch: async (q, d, k) => { const j = await (await fetch(`http://api.mediastack.com/v1/news?access_key=${k}&keywords=${encodeURIComponent(q)}&languages=ar&limit=25`, { signal: T(15000) })).json(); if (!j.data) throw new Error(j.error ? j.error.message : 'mediastack'); return j.data.map(a => ({ title: a.title, url: a.url, source: a.source, date: a.published_at, desc: a.description })); } },
  gdelt: { key: null, fetch: async (q, d) => { const r = await fetch(`https://api.gdeltproject.org/api/v2/doc/doc?query=${encodeURIComponent(q + ' sourcelang:arabic')}&mode=artlist&maxrecords=50&format=json&timespan=${Math.min(d, 90)}d&sort=datedesc`, { signal: T(20000) }); const t = await r.text(); if (!t.startsWith('{')) throw new Error('gdelt: ' + t.slice(0, 60)); return (JSON.parse(t).articles || []).map(a => ({ title: a.title, url: a.url, source: a.domain, date: a.seendate && a.seendate.replace(/^(\d{4})(\d\d)(\d\d)T(\d\d)(\d\d)(\d\d)Z$/, '$1-$2-$3T$4:$5:$6Z') })); } },
};
const ORDER = ['newsdata', 'gnews', 'thenewsapi', 'currents', 'worldnews', 'mediastack', 'gdelt'];
// الصلة: الخبر يُقبل إذا ورد المنتج في عنوانه، أو في وصفه مع كلمة من سياق السوق والزراعة.
const AR = s => strip(s).replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي');
const CTX = /طن|سعر|اسعار|استيراد|تصدير|محصول|محاصيل|زراع|مزارع|حبوب|مطاحن|سوق|اسواق|انتاج|شحن|اعلاف|علف|غذاء|غذائي|مناقصه|حصاد|تموين/;
const relevant = (a, q) => { const k = AR(q).replace(/^ال/, ''); const t = AR(a.title), d = AR(a.desc); return t.includes(k) || (d.includes(k) && CTX.test(d)); };
const norm = s => strip(s).replace(/[^؀-ۿa-z0-9]/gi, '').slice(0, 60);
module.exports = async (req, res) => {
  const q = strip(req.query.q).slice(0, 80); const d = Math.max(1, Math.min(90, parseInt(req.query.d || '30', 10) || 30));
  if (q.length < 2) return res.status(400).json({ error: 'q' });
  const used = [], failed = [], seenU = new Set(), seenT = new Set(); let items = [];
  for (const id of ORDER) {
    const p = P[id]; const k = p.key ? process.env[p.key] : '';
    if (p.key && !k) continue;
    try {
      const L = await p.fetch(q, d, k); used.push(id);
      for (const a of L) {
        if (!a.title || !a.url || !/^https?:\/\//.test(a.url)) continue;
        if (!/[؀-ۿ]/.test(a.title)) continue;
        if (!relevant(a, q)) continue;
        const u = a.url.replace(/[?#].*$/, '').replace(/\/$/, '').toLowerCase(), t = norm(a.title);
        if (seenU.has(u) || seenT.has(t)) continue; seenU.add(u); seenT.add(t);
        const dt = Date.parse(a.date); if (dt && dt < Date.now() - d * 864e5) continue;
        items.push({ title: strip(a.title), url: a.url, source: strip(a.source), date: dt ? new Date(dt).toISOString() : null, desc: strip(a.desc).slice(0, 280), via: id });
      }
      if (items.length >= 30) break;
    } catch (e) { failed.push([id, String(e.message || e).slice(0, 80)]); }
  }
  items.sort((a, b) => (Date.parse(b.date) || 0) - (Date.parse(a.date) || 0));
  res.setHeader('Cache-Control', 's-maxage=21600, stale-while-revalidate=86400');
  res.status(200).json({ q, d, fetchedAt: new Date().toISOString(), used, failed, items: items.slice(0, 40) });
};
