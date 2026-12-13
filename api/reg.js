// الأنظمة الرقابية: موجّه واحد لكل الجهات (للبقاء ضمن حد عدد الدوال في الخطة المجانية)
const SRC = { fda: require('./_fda'), rasff: require('./_rasff'), canada: require('./_canada'), fsa: require('./_fsa') };
module.exports = (req, res) => { const f = SRC[String(req.query.src || 'fda')]; if (!f) return res.status(400).json({ error: 'src' }); return f(req, res); };
