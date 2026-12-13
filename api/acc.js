// الحسابات وإدارة الأعمال عبر دالة واحدة (حد 12 دالة في الخطة المجانية)
const H = require('./_acc_handlers');
module.exports = async (req, res) => { try { return req.query.s === 'book' ? await H.book(req, res) : req.query.s === 'msg' ? await H.msg(req, res) : await H.auth(req, res); } catch (e) { console.error('acc', e); return res.status(500).json({ error: 'server' }); } };
