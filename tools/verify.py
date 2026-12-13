# أداة التحقق الآلي: تطابق بيانات الموقع المنشور مع مصادرها الأصلية، وتفحص كل الصفحات والأزرار
# التشغيل: python3 tools/verify.py [عدد_عينة_كومتريد]
# الناتج: verify/report-YYYY-MM-DD.json و verify/LATEST.md (نقطة استكمال واضحة)
import json, sys, random, time, urllib.request, urllib.parse, datetime, os, asyncio
from concurrent.futures import ThreadPoolExecutor

SITE = 'https://alaniqa.vercel.app'
UA = {'User-Agent': 'alaniqa-verify', 'Accept': 'application/json'}
def get(url, tries=3):
    for i in range(tries):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=60) as r: return json.load(r)
        except Exception as e:
            err = e; time.sleep(2 + 3 * i)
    raise err
results = []
def rec(group, name, ok, detail=''):
    results.append({'group': group, 'name': name, 'ok': bool(ok), 'detail': str(detail)[:300]})

def close(a, b, tol=0.005):
    if a is None or b is None: return a == b
    return abs(a - b) <= tol * max(1, abs(b))

# 1) UN Comtrade: عينة من المنتجات — واردات الأردن 2024 والصادرات إلى الأردن
def comtrade(n):
    cat = get(SITE + '/data/catalog.json')['items']
    hs_list = [x['h'] for x in cat]
    random.seed(int(datetime.date.today().strftime('%Y%m%d')))
    sample = ['121410', '121490'] + random.sample(hs_list, min(n, len(hs_list)))
    for hs in sample:
        try:
            p = get(f'{SITE}/data/p-{hs}.json')
            mine = {r['partnerCode']: r for r in p['jo_imp']['rows'] if r['refYear'] == 2024}
            src = get('https://comtradeapi.un.org/public/v1/preview/C/A/HS?' + urllib.parse.urlencode({'reporterCode': 400, 'period': 2024, 'flowCode': 'M', 'cmdCode': hs}))['data']
            src0 = [r for r in src if r['partnerCode'] == 0 and r.get('partner2Code', 0) == 0 and r.get('customsCode', 'C00') == 'C00' and str(r.get('motCode', 0)) == '0']
            if not src0 and not mine.get(0): rec('comtrade', f'{hs} واردات الأردن 2024', True, 'لا بيانات في المصدر ولا في الموقع'); time.sleep(1.2); continue
            a = mine.get(0, {}).get('primaryValue'); b = src0[0]['primaryValue'] if src0 else None
            rec('comtrade', f'{hs} واردات الأردن 2024', close(a, b), f'الموقع {a} · المصدر {b}')
            time.sleep(1.2)
        except Exception as e:
            rec('comtrade', f'{hs}', False, f'خطأ: {e}')

# 2) FAO GIEWS FPMA: آخر قيمة لعينة سلاسل
def fpma():
    idx = get(SITE + '/data/fpma.json')['series']
    random.seed(7)
    for s in random.sample(idx, 8):
        try:
            mine = get(f"{SITE}/api/x?src=fpma&id={s['u']}")['points']
            src = get(f"https://fpma.fao.org/giews/v4/global/price_module/api/v1/FpmaSeriePrice/{s['u']}/?periodicity=monthly&format=json")['datapoints']
            src = sorted([d for d in src if d['periodicity'] == 'monthly'], key=lambda d: d['date'])
            ok = mine and src and mine[-1][0] == src[-1]['date'][:7] and close(mine[-1][1], src[-1]['price_value'])
            rec('fpma', f"{s['n']} · {s['m']}", ok, f"الموقع {mine[-1] if mine else None} · المصدر {src[-1]['date'][:7] if src else None} {src[-1]['price_value'] if src else None}")
        except Exception as e:
            rec('fpma', s['u'], False, f'خطأ: {e}')

# 3) البوابة الأردنية لتيسير التجارة: الوثائق والرسوم لعينة إجراءات
def portal():
    j = get(SITE + '/data/import-req.json')
    for pid in ['921', '1775', '1612', '1645', '1759', '1705' if '1705' in j['det'] else '1632']:
        try:
            d = j['det'][pid]
            req = get(f'https://tradeportal.customs.gov.jo/api/procedure/{pid}/requirements?l=ar')
            names = []
            for x in req:
                n = (x.get('RequirementName') or '').strip()
                if n and n not in names: names.append(n)
            cst = [c for c in get(f'https://tradeportal.customs.gov.jo/api/procedure/{pid}/costs?l=ar') if not c.get('IsSeparator') and c.get('Value') is not None]
            ok = len(names) == len(d['docs']) and len(cst) == len(d['costs']) and all(close(float(a[1]), float(b['Value'])) for a, b in zip(d['costs'], cst))
            rec('portal', f'إجراء {pid}', ok, f"وثائق {len(d['docs'])}/{len(names)} · رسوم {len(d['costs'])}/{len(cst)}")
            time.sleep(1)
        except Exception as e:
            rec('portal', pid, False, f'خطأ: {e}')

# 4) الجهات الرقابية: كل مصدر يعمل ويعيد سجلات
def regulators():
    for src in ['fda', 'rasff', 'canada', 'fsa']:
        try:
            j = get(f'{SITE}/api/reg?src={src}')
            n = len(j.get('results') or j.get('items') or [])
            rec('regulatory', src, n > 0, f'{n} سجل')
        except Exception as e:
            rec('regulatory', src, False, f'خطأ: {e}')
    try:
        mine = get(f'{SITE}/api/reg?src=fsa')['results'][0]
        src = get('https://data.food.gov.uk/food-alerts/id?_limit=1&_sort=-created')['items'][0]
        rec('regulatory', 'fsa أحدث تنبيه', mine['id'] == src['notation'], f"الموقع {mine['id']} · المصدر {src['notation']}")
    except Exception as e:
        rec('regulatory', 'fsa أحدث تنبيه', False, f'خطأ: {e}')

# 5) سوق عمّان المركزي: تحقق داخلي (المصدر يحجب الخوادم خارج الأردن)
def amman():
    j = get(SITE + '/data/amman-market.json')
    bad = [(d['d'], k) for d in j['days'] for k, v in d['rows'].items() if v[2] is not None and not (v[1] <= v[2] <= v[3])]
    rec('amman', 'أدنى ≤ أغلب ≤ أعلى', not bad, bad[:5])
    rec('amman', 'مرجع: بندورة 18/11/2026', j['days'][-1]['rows'].get('بندورة') == [252, 15, 25, 35], j['days'][-1]['rows'].get('بندورة'))

# 5ب) سجلات الشحنات التشيلية: الفهرس يطابق الملفات، ومرجع ثابت من ملف الجمارك الأصلي
def tx():
    idx = get(SITE + '/data/tx/index.json')
    random.seed(3)
    for h in random.sample(list(idx['files']), 5) + ['1214']:
        rows = get(f'{SITE}/data/tx/cl-{h}.json')['rows']
        rec('tx', f'cl-{h} عدد السجلات', len(rows) == idx['files'][h], f"{len(rows)} / {idx['files'][h]}")
    r = get(SITE + '/data/tx/cl-1214.json')['rows']
    s = round(sum(x[7] or 0 for x in r), 2)
    rec('tx', 'مرجع: 1214 يناير–نوفمبر 2026 = 224 سجلًا و11,909,731.42 $', len(r) == 224 and abs(s - 11909731.42) < 0.05, f'{len(r)} · {s}')

# 6) الأرقام المرجعية في REFERENCE.md
def reference():
    p = get(SITE + '/data/p-121410.json')
    eg = [r for r in p['to_jo']['rows'] if r['reporterCode'] == 818 and r['refYear'] == 2024]
    rec('reference', 'مصر→الأردن 121410 2024', eg and close(eg[0]['netWgt'], 2642075.181) and close(eg[0]['primaryValue'], 805743.55), eg[:1])
    q = get(SITE + '/data/p-121490.json')
    jo = [r for r in q['jo_imp']['rows'] if r['refYear'] == 2024 and r['partnerCode'] == 0]
    rec('reference', 'واردات الأردن 121490 2024', jo and close(jo[0]['primaryValue'], 6546397), jo[:1])

# 7) الصفحات والأزرار: كل مسار يُفتح دون أخطاء وبلا تجاوز عرض الهاتف، وكل روابط القائمة الجانبية تعمل
ROUTES = ['#home', '#market', '#market-121490-overview', '#market-121490-suppliers', '#market-121490-curations', '#market-121490-analytics',
          '#market-121490-c724', '#market-121490-i682', '#reg', '#rr-fsa-FSA-AA-12-2026', '#domestic', '#forecast', '#mfg', '#region', '#region-400',
          '#hub', '#pavilions', '#tx', '#cost', '#ready-imp', '#ready-exp', '#importreq', '#request', '#requests', '#library', '#login', '#register', '#book', '#profile']
async def pages():
    from playwright.async_api import async_playwright
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        for mob in (False, True):
            ctx = await b.new_context(viewport={'width': 390, 'height': 844} if mob else {'width': 1366, 'height': 900}, is_mobile=mob, has_touch=mob)
            pg = await ctx.new_page(); errs = []
            pg.on('pageerror', lambda e: errs.append(str(e)))
            await pg.goto(SITE + '/#home'); await pg.wait_for_timeout(3000)
            for r in ROUTES:
                errs.clear()
                await pg.evaluate(f"location.hash='{r}'"); await pg.wait_for_timeout(3500)
                info = await pg.evaluate("""(()=>{const m=document.querySelector('#main');const t=(m&&m.innerText||'').trim();return {len:t.length,w:document.documentElement.scrollWidth,sk:m?m.querySelectorAll('.sk').length:0,latin:(t.match(/[A-Za-z]{4,}/g)||[]).length}})()""")
                ok = not errs and info['len'] > (40 if r in ('#profile', '#login', '#book') else 80) and info['w'] <= (390 if mob else 1366)
                rec('pages-' + ('mobile' if mob else 'desktop'), r, ok, f"أخطاء {errs[:1]} · نص {info['len']} · عرض {info['w']} · تحميل {info['sk']}")
            if not mob:
                keys = await pg.evaluate("[...TRADE,...SECTIONS,...ACC].map(x=>x[0])")
                for k in keys:
                    h = '#' + k
                    errs.clear(); await pg.evaluate(f"go('{k}')"); await pg.wait_for_timeout(2500)
                    ln = await pg.evaluate("(document.querySelector('#main').innerText||'').trim().length")
                    rec('nav', h, not errs and ln > 50, f'نص {ln} · أخطاء {errs[:1]}')
            if mob:
                await pg.goto(SITE + '/#home'); await pg.wait_for_timeout(2500)
                n = await pg.evaluate("document.querySelectorAll('#side .nav').length")
                for i in range(n):
                    if not await pg.evaluate("document.getElementById('side').classList.contains('open')"):
                        await pg.tap('.top .ico'); await pg.wait_for_timeout(400)
                    it = (await pg.query_selector_all('#side .nav'))[i]; lab = (await it.inner_text()).strip(); await it.tap(); await pg.wait_for_timeout(1500)
                    st = await pg.evaluate("[location.hash,document.getElementById('side').classList.contains('open'),(document.querySelector('#main').innerText||'').trim().length]")
                    rec('menu-mobile', lab, not st[1] and st[2] > 25, st)
            await ctx.close()
        await b.close()

if __name__ == '__main__':
    n = int(sys.argv[1]) if len(sys.argv) > 1 else 15
    with ThreadPoolExecutor(6) as ex:
        for f in [ex.submit(comtrade, n), ex.submit(fpma), ex.submit(portal), ex.submit(regulators), ex.submit(amman), ex.submit(reference), ex.submit(tx)]: f.result()
    asyncio.run(pages())
    os.makedirs('verify', exist_ok=True)
    day = datetime.date.today().isoformat()
    commit = os.popen('git rev-parse --short HEAD').read().strip()
    json.dump({'date': day, 'commit': commit, 'results': results}, open(f'verify/report-{day}.json', 'w'), ensure_ascii=False, indent=1)
    fails = [r for r in results if not r['ok']]
    groups = {}
    for r in results: groups.setdefault(r['group'], [0, 0])[0 if r['ok'] else 1] += 1
    md = [f'# آخر تحقق آلي: {day} (النسخة {commit})', '', '| المجموعة | ناجح | فاشل |', '|---|---|---|'] + [f'| {g} | {a} | {b} |' for g, (a, b) in groups.items()]
    md += ['', '## الفاشل'] + ([f"- {r['group']} · {r['name']}: {r['detail']}" for r in fails] or ['- لا شيء'])
    open('verify/LATEST.md', 'w').write('\n'.join(md) + '\n')
    print('\n'.join(md))
