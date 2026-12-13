// موجّه للخدمات الصغيرة (للبقاء ضمن حد 12 دالة في الخطة المجانية)
const SRC = { weather: require('./_weather'), eu: require('./_eu'), flows: require('./_flows'), market: require('./_market'), tariff: require('./_wtariff'), off: require('./_off'), farm: require('./_farm'), fpma: require('./_fpma'), news: require('./_news') };
module.exports = (req, res) => { const f = SRC[String(req.query.src || '')]; if (!f) return res.status(400).json({ error: 'src' }); return f(req, res); };
