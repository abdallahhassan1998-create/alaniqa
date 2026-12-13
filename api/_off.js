// المنتجات المصنّعة من قاعدة Open Food Facts المفتوحة (ترخيص ODbL، مع ذكر المصدر)
const UA = { 'User-Agent': 'Alaniqa/1.0 (abdallah@growzor.com)' };
const F = 'code,product_name,product_name_ar,product_name_en,generic_name,brands,brand_owner,categories_tags,countries_tags,origins,manufacturing_places,ingredients_text,ingredients_text_ar,image_front_small_url,image_front_url,quantity,labels_tags';
module.exports = async (req, res) => {
  try {
    if (req.query.code) {
      const code = String(req.query.code).replace(/\D/g, '').slice(0, 14);
      const j = await (await fetch(`https://world.openfoodfacts.org/api/v2/product/${code}?fields=${F}`, { headers: UA, signal: AbortSignal.timeout(20000) })).json();
      res.setHeader('Cache-Control', 's-maxage=86400');
      return res.status(j.product ? 200 : 404).json({ product: j.product || null, source: `https://world.openfoodfacts.org/product/${code}` });
    }
    const p = new URLSearchParams({ fields: F, page_size: '24', page: String(Math.max(1, Math.min(50, parseInt(req.query.page || '1', 10) || 1))) });
    const cat = String(req.query.cat || '').replace(/[^a-z0-9\-:]/g, '').slice(0, 40); if (cat) p.set('categories_tags_en', cat);
    const c = String(req.query.country || '').replace(/[^a-z\-]/g, '').slice(0, 30); if (c) p.set('countries_tags_en', c);
    const q = String(req.query.q || '').trim().slice(0, 60);
    const url = q ? 'https://world.openfoodfacts.org/cgi/search.pl?' + new URLSearchParams({ search_terms: q, search_simple: 1, action: 'process', json: 1, page_size: 24, page: p.get('page'), fields: F, ...(c ? { tagtype_0: 'countries', tag_contains_0: 'contains', tag_0: c } : {}) }) : 'https://world.openfoodfacts.org/api/v2/search?' + p;
    const j = await (await fetch(url, { headers: UA, signal: AbortSignal.timeout(25000) })).json();
    res.setHeader('Cache-Control', 's-maxage=86400, stale-while-revalidate=86400');
    res.status(200).json({ count: j.count || 0, products: j.products || [], source: 'https://world.openfoodfacts.org' });
  } catch (e) { res.status(502).json({ error: String(e) }); }
};
