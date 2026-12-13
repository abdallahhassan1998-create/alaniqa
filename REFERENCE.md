# مرجع تقني — الأنيقة (أخطاء يجب الانتباه لها)

- طلبات Comtrade بالمفتاح: أضف partner2Code=0 و customsCode=C00 و motCode=0، وإلا تتكرر الأرقام ×8.
- حد Comtrade: 500 طلب يوميًا، و150 رمزًا للطلب. عند الخطأ 403 أوقف الجلب فورًا.
- النشر العادي ينسخ البيانات من الموقع المنشور (0 طلبات). الجلب من المصدر فقط بمتغير DATA_REFRESH=1.
- الوزن التقديري (isNetWgtEstimated): لا يُحسب له سعر، ويظهر «—».
- المفاتيح في متغيرات Vercel فقط: COMTRADE_KEY، DATA_GOV_KEY، NASS_KEY، ADMIN_KEY، BLOB_READ_WRITE_TOKEN.
- الطلبات والعروض في Vercel Blob (alaniqa-requests). النشر التجريبي يكتب في test/.
- اللوحة العامة للطلبات لا تعرض اسم المشتري ولا هاتفه أبدًا.
- أي عنصر مخفي خارج الشاشة (left:-9999px) يكسر عرض الهاتف؛ استخدم clip-path.
- النشر: ادفع إلى main، ثم أنشئ نشرًا من GitHub للمشروع agri-intel-proto (الربط التلقائي غير مفعّل). العنوان alaniqa.vercel.app نطاق لهذا المشروع نفسه.

- الأردن لا يبلّغ UN Comtrade شهريًا منذ 2022: البيانات الشهرية = صادرات الدول إلى الأردن (C/M/HS، partnerCode=400، flowCode=X) في ملفات m-{HS}.json، و50 رمزًا لكل طلب.
- التعرفة الجمركية: WITS/TRAINS (البنك الدولي) للأردن، كل HS6، ملف tariff.json.
- RASFF: طلب POST إلى webgate.ec.europa.eu/rasff-window/backend/public/notification/search/consolidated/ (api/rasff.js).
- التحديث اليومي: Vercel Cron يستدعي /api/cron (بالمتغير CRON_SECRET) فيطلق DEPLOY_HOOK؛ والبناء يجلب من المصدر إن كانت البيانات أقدم من 20 ساعة.

- الأسعار المحلية الأوروبية: api.tech.ec.europa.eu/agrifood/api/{cereal|oilseeds|rice|dairy|poultry|beef|sheepAndGoat|oliveOil}/prices (api/eu-prices.js)، والصرف من البنك المركزي الأوروبي EXR D.USD.EUR.

- حد الخطة المجانية في Vercel: 12 دالة في مجلد api كحد أقصى (الملفات التي تبدأ بـ _ لا تُحسب)؛ تجاوزه يُفشل النشر. الجهات الرقابية كلها عبر /api/reg?src=fda|rasff|canada، والخدمات الصغيرة عبر /api/x?src=eu|flows|weather|market|tariff|off.

- الحسابات: /api/acc?a=register|login|logout|me، وجلسة موقّعة بالمتغير AUTH_SECRET؛ إدارة الأعمال /api/acc?s=book&c=… (ملف JSON لكل مجموعة لكل منشأة في Blob: book/<org>/<c>.json).
- الاختبار المحلي: node tools/dev.js . (خادم محلي يحاكي Vercel Blob على القرص في /tmp/blobstore).

- الأسعار العالمية: wb.js يقرأ رابط ملف CMO-Historical-Data-Monthly.xlsx من صفحة البنك الدولي وقت البناء (مكتبة fflate) ويكتب public/data/wb.json.

## أرقام التحقق بعد أي تغيير
- صادرات مصر إلى الأردن، 121410، 2024: 2,642,075.181 كغ و 805,743.55 $.
- واردات الأردن، 121490، 2024: 6,546,397 $.
- مجموع المنتجات التفصيلية = إجمالي البند (204 بنود).
- شهري: صادرات إسبانيا إلى الأردن، 121490، 8/2026: 4,140,020 كغ و 1,539,109.15 $.
- أسعار أوروبا: شعير علفي، إسبانيا، بورغوس، أسبوع 30/11/2026 = 0.239 €/كغ.
- البنك الدولي 11/2026: كسبة فول الصويا 450 $/طن، الذرة 211.8 $/طن.
- التعرفة: 121490 = 0%، 020714 = 12.5% (متوسط، من 0 إلى 25%)، تعرفة 2023.

- أسعار الجملة خارج أوروبا (FAO GIEWS FPMA): قمح إسرائيل، المتوسط الوطني، 10/2026 = 1,203.9 شيكل/طن = 390 $/طن. الفهرس يُبنى في fpma.js (السلاسل النشطة آخر سنتين، أسماء الأسواق معرّبة يدويًا)، والأسعار تُجلب عند الطلب /api/x?src=fpma&id=.
- إجراءات البوابة الأردنية لتيسير التجارة: واجهة رسمية https://tradeportal.customs.gov.jo/api/procedure/{id}/requirements|costs|laws ؛ مرجع: استيراد القمح بحرًا (921) = 12 وثيقة، رسوم التسجيل في سجل المستوردين 10 دنانير.
