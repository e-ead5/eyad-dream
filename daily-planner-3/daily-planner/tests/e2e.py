"""اختبار شامل في متصفح حقيقي. التشغيل: npm run test:e2e"""
import json, pathlib, re, sys
from datetime import datetime
from playwright.sync_api import sync_playwright, expect

ROOT = pathlib.Path(__file__).resolve().parent.parent
HTML = (ROOT / 'dist/index.html').read_text()
URL = 'http://planner.test/'
KEY = 'daily-planner:v1'
passed, errors = [], []

def check(name, cond=True):
    assert cond, name
    passed.append(name)
    print('  ✓', name)

def route(r):
    if r.request.url.startswith(URL):
        r.fulfill(status=200, content_type='text/html; charset=utf-8', body=HTML)
    else:
        r.abort()  # خطوط خارجية

def new_page(browser, time=datetime(2026, 11, 28, 9, 0), **kw):
    ctx = browser.new_context(timezone_id='Asia/Riyadh', accept_downloads=True, **(kw or {'viewport': {'width': 1366, 'height': 900}}))
    ctx.route('**/*', route)
    page = ctx.new_page()
    page.clock.install(time=time.strftime('%Y-%m-%dT%H:%M:%S+03:00'))
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console', lambda m: m.type in ('error', 'warning') and 'ERR_FAILED' not in m.text and errors.append(m.text))
    page.goto(URL)
    return ctx, page

def data(page):
    return json.loads(page.evaluate(f'localStorage.getItem("{KEY}")') or 'null')

def nav(page, name):
    page.evaluate(f'location.hash="{name}"')
    page.wait_for_function(f'location.hash==="#{name}"')
    page.clock.run_for(400)

def dur(scope, label, h, m):
    scope.get_by_label(f'{label} - ساعة', exact=True).fill(str(h))
    scope.get_by_label(f'{label} - دقيقة', exact=True).fill(str(m))

def no_overflow(page):
    return page.evaluate('document.documentElement.scrollWidth <= window.innerWidth')

with sync_playwright() as p:
    browser = p.chromium.launch()
    ctx, page = new_page(browser)
    D = '2026-11-28'

    print('الصفحة الرئيسية')
    expect(page.get_by_role('heading', name='المخطط اليومي', level=1)).to_be_visible()
    expect(page.get_by_text('يوم جديد، فرصة جديدة للإنجاز.')).to_be_visible()
    expect(page.get_by_test_id('active-date')).to_contain_text('28 نوفمبر 2026')
    expect(page.get_by_test_id('active-date')).to_contain_text('السبت')
    check('الاسم والعبارة والتاريخ التلقائي')
    check('اتجاه RTL', page.evaluate('getComputedStyle(document.body).direction') == 'rtl')
    check('لا يُحفظ شيء قبل أي تفاعل', data(page) is None)

    print('الهدف')
    page.get_by_label('ما هو هدفك الرئيسي اليوم؟').fill('إنهاء وحدة البرمجة')
    page.get_by_role('button', name='اعتمد الهدف').click()
    expect(page.get_by_test_id('goal-text')).to_have_text('إنهاء وحدة البرمجة')
    page.get_by_role('button', name='تعديل', exact=True).click()
    page.locator('#goal').fill('إنهاء وحدة البرمجة والمراجعة')
    page.locator('#goal').press('Enter')
    expect(page.get_by_test_id('goal-text')).to_have_text('إنهاء وحدة البرمجة والمراجعة')
    page.get_by_role('button', name='حققت الهدف؟').click()
    check('كتابة الهدف وتعديله وتعليمه محققاً', data(page)['days'][D]['goalDone'])

    print('توزيع الساعات')
    plan = {'run': (2, 0, 1, 0), 'football': (1, 0, 1, 0), 'iron': (1, 30, 0, 0), 'self': (2, 0, 0, 30), 'school': (2, 0, 0, 0)}
    for k, (th, tm, ah, am) in plan.items():
        card = page.get_by_test_id(f'activity-{k}')
        dur(card, 'الوقت المستهدف', th, tm)
        dur(card, 'الوقت المنجز', ah, am)
    a = data(page)['days'][D]['activities']
    check('حفظ المستهدف والمنجز للأنشطة الخمسة', all(a[k] == {'target': v[0]*60+v[1], 'actual': v[2]*60+v[3]} for k, v in plan.items()))
    run = page.get_by_test_id('activity-run')
    check('شريط تقدم مستقل', run.get_by_role('progressbar').get_attribute('aria-valuenow') == '50')
    iron = page.get_by_test_id('activity-iron')
    iron.get_by_role('button', name='أضف 15 دقيقة').click()
    iron.get_by_role('button', name='أضف 30 دقيقة').click()
    expect(iron.get_by_label('الوقت المنجز - دقيقة')).to_have_value('45')
    check('أزرار الإضافة السريعة')
    dur(run, 'الوقت المستهدف', '١', '')
    check('الأرقام العربية مقبولة', data(page)['days'][D]['activities']['run']['target'] == 60)
    dur(run, 'الوقت المستهدف', 2, 0)

    print('المؤقت')
    school = page.get_by_test_id('activity-school')
    school.get_by_role('button', name='ابدأ المؤقت').click()
    expect(page.get_by_test_id('timer-bar')).to_be_visible()
    check('لا يعمل مؤقتان معاً', page.get_by_test_id('activity-self').get_by_role('button', name='ابدأ المؤقت').is_disabled())
    page.clock.fast_forward('25:00')
    page.reload()
    expect(page.get_by_test_id('timer-bar')).to_be_visible()
    check('المؤقت يستمر بعد تحديث الصفحة')
    page.get_by_role('button', name='إيقاف').click()
    check('إيقاف المؤقت يضيف 25 دقيقة', data(page)['days'][D]['activities']['school']['actual'] == 25)
    dur(page.get_by_test_id('activity-school'), 'الوقت المنجز', 0, 0)

    print('المهام')
    nav(page, 'tasks')
    def add_task(title, cat, h, m, pr):
        page.locator('#new-title').fill(title)
        page.locator('#new-category').select_option(cat)
        form = page.locator('form').filter(has=page.locator('#new-title'))
        dur(form, 'الوقت المتوقع', h, m)
        form.get_by_role('button', name=pr, exact=True).click()
        form.get_by_role('button', name='أضف المهمة').click()
    check('زر الإضافة معطل دون عنوان', page.get_by_role('button', name='أضف المهمة').is_disabled())
    add_task('قراءة', 'self', 0, 20, 'منخفضة')
    add_task('واجب الرياضيات', 'school', 1, 0, 'عالية')
    add_task('مشروع بايثون', 'self', 0, 45, 'متوسطة')
    open_col = page.locator('section[aria-label="غير المكتملة"]')
    done_col = page.locator('section[aria-label="المكتملة"]')
    titles = open_col.get_by_test_id('task-row').locator('p').all_inner_texts()
    check('الترتيب حسب الأولوية', titles == ['واجب الرياضيات', 'مشروع بايثون', 'قراءة'])
    page.get_by_role('checkbox', name='إتمام: مشروع بايثون').click()
    expect(done_col.get_by_test_id('task-row')).to_have_count(1)
    expect(open_col.get_by_test_id('task-row')).to_have_count(2)
    check('فصل المكتملة عن غير المكتملة')
    page.get_by_role('button', name='تعديل: قراءة').click()
    page.locator('#edit-title').fill('قراءة 20 صفحة')
    page.get_by_role('dialog').get_by_role('button', name='عالية').click()
    page.get_by_role('button', name='احفظ التعديل').click()
    t = [x for x in data(page)['days'][D]['tasks'] if x['title'] == 'قراءة 20 صفحة']
    check('تعديل المهمة', len(t) == 1 and t[0]['priority'] == 'high' and t[0]['estimate'] == 20)
    page.get_by_role('button', name='حذف: قراءة 20 صفحة').click()
    check('حذف المهمة', len(data(page)['days'][D]['tasks']) == 2)
    page.get_by_role('button', name='تراجع').click()
    check('التراجع عن الحذف', len(data(page)['days'][D]['tasks']) == 3)
    page.get_by_label('عرض فئة').select_option('school')
    expect(page.get_by_test_id('task-row')).to_have_count(1)
    check('تصفية حسب الفئة')
    page.get_by_label('عرض فئة').select_option('all')

    print('الجدول الزمني')
    nav(page, 'timeline')
    def add_slot(s, e, cat):
        page.get_by_role('button', name='أضف فترة').first.click()
        page.locator('#slot-start').fill(s); page.locator('#slot-end').fill(e)
        page.locator('#slot-category').select_option(cat)
        page.get_by_role('dialog').get_by_role('button', name='أضف الفترة').click()
    add_slot('08:00', '09:00', 'self'); add_slot('09:00', '10:00', 'run'); add_slot('11:00', '13:00', 'school'); add_slot('17:00', '18:30', 'iron')
    expect(page.get_by_test_id('slot-block')).to_have_count(4)
    expect(page.get_by_test_id('conflicts')).to_have_count(0)
    check('إضافة فترات المثال دون تعارض وهمي')
    page.get_by_role('button', name='أضف فترة').first.click()
    page.locator('#slot-start').fill('10:00'); page.locator('#slot-end').fill('09:00')
    check('رفض نهاية قبل البداية', page.get_by_role('dialog').get_by_role('button', name='أضف الفترة').is_disabled())
    page.locator('#slot-start').fill('18:00'); page.locator('#slot-end').fill('19:00')
    expect(page.get_by_test_id('form-conflict')).to_contain_text('تمارين الحديد')
    page.locator('#slot-category').select_option('football')
    page.get_by_role('dialog').get_by_role('button', name='أضف الفترة').click()
    expect(page.get_by_test_id('conflicts')).to_contain_text('30د')
    expect(page.locator('[data-conflict]')).to_have_count(2)
    check('كشف التعارض وإظهاره')
    b = [x.bounding_box() for x in page.locator('[data-conflict]').all()]
    check('الفترتان المتعارضتان متجاورتان لا متراكبتان', b[0]['x'] + b[0]['width'] <= b[1]['x'] + 1 or b[1]['x'] + b[1]['width'] <= b[0]['x'] + 1)
    page.get_by_role('button', name=re.compile('^تعديل كرة القدم')).click()
    page.locator('#slot-start').fill('19:00'); page.locator('#slot-end').fill('20:00')
    page.get_by_role('button', name='احفظ التعديل').click()
    expect(page.get_by_test_id('conflicts')).to_have_count(0)
    check('تعديل فترة يزيل التعارض')
    page.get_by_role('button', name=re.compile('^تم إنجاز التعلم الذاتي')).click()
    check('إنجاز فترة يضيف وقتها', data(page)['days'][D]['activities']['self']['actual'] == 90)
    page.get_by_role('button', name='إلغاء إنجاز التعلم الذاتي').click()
    check('التراجع يخصم وقتها', data(page)['days'][D]['activities']['self']['actual'] == 30)
    page.get_by_role('button', name='إضافة فترة عند 14:00').click(position={'x': 40, 'y': 20})
    expect(page.locator('#slot-start')).to_have_value('14:00')
    page.keyboard.press('Escape')
    expect(page.get_by_role('dialog')).to_have_count(0)
    check('الإضافة بالضغط على ساعة فارغة وإغلاق بزر Escape')
    page.get_by_role('button', name='قائمة').click()
    page.get_by_role('button', name='حذف كرة القدم').click()
    expect(page.get_by_test_id('slot-row')).to_have_count(4)
    page.get_by_role('button', name='تراجع').click()
    expect(page.get_by_test_id('slot-row')).to_have_count(5)
    page.get_by_role('button', name='حذف كرة القدم').click()
    check('عرض القائمة والحذف والتراجع', len(data(page)['days'][D]['slots']) == 4)

    print('لوحة المتابعة')
    nav(page, 'dashboard')
    # المخطط: 120+60+90+120+120=510 ، المنجز: 60+60+45+30+0=195
    expect(page.get_by_test_id('stat-planned')).to_contain_text('8س 30د')
    expect(page.get_by_test_id('stat-actual')).to_contain_text('3س 15د')
    expect(page.get_by_test_id('stat-remaining')).to_contain_text('5س 15د')
    # الساعات 195/510=38.2% والمهام 1/3=33.3% → 36%
    expect(page.get_by_test_id('stat-overall')).to_contain_text('36%')
    check('الإحصائيات محسوبة من البيانات')
    page.locator('[data-bar="run-actual"]').wait_for()
    h = lambda k: page.locator(f'[data-bar="{k}"]').bounding_box()['height']
    check('ارتفاع الأعمدة متناسب', abs(h('run-plan') / h('run-actual') - 2) < 0.05)
    page.get_by_label(re.compile('^الجري والمشي: المخطط')).hover()
    expect(page.get_by_role('status').filter(has_text='المنجز: 1س')).to_be_visible()
    check('تلميح تفاعلي في الرسم')
    expect(page.locator('[data-slice]')).to_have_count(4)
    page.get_by_role('button', name='المخطط', exact=True).click()
    expect(page.locator('[data-slice]')).to_have_count(5)
    check('الرسم الدائري يتبدل بين المنجز والمخطط')

    print('تقرير نهاية اليوم')
    nav(page, 'report')
    expect(page.get_by_text('يومك لم ينته بعد')).to_be_visible()
    expect(page.get_by_test_id('r-planned')).to_contain_text('8س 30د')
    expect(page.get_by_test_id('r-tasks')).to_contain_text('1 / 3')
    expect(page.get_by_test_id('r-invested')).to_contain_text('الجري والمشي')
    expect(page.get_by_test_id('r-lacking')).to_contain_text('التعلم المدرسي')
    expect(page.get_by_test_id('r-lines')).to_contain_text('الجري والمشي: المخطط ساعتان، المنجز ساعة.')
    expect(page.get_by_test_id('r-lines')).to_contain_text('التعلم الذاتي: المخطط ساعتان، المنجز نصف ساعة.')
    recs = page.get_by_test_id('recommendations')
    expect(recs).to_contain_text('قللت وقت التعلم الذاتي عن هدفك بمقدار ساعة ونصف')
    expect(recs).to_contain_text('حاول تخصيص وقت محدد للتعلم المدرسي غداً')
    expect(recs).to_contain_text('ابدأ غداً بمهمة «قراءة 20 صفحة»')
    expect(recs).to_contain_text('بقيت مهمتان بأولوية عالية')
    check('الملخص وتحليل الوقت والتوصيات')
    page.get_by_role('radio', name='4 من 5').click()
    page.locator('#review-well').fill('الرياضة')
    page.locator('#review-blockers').fill('الجوال')
    page.locator('#review-improve').fill('أبدأ المذاكرة بعد الفجر')
    page.reload(); page.clock.run_for(500)
    expect(page.locator('#review-blockers')).to_have_value('الجوال')
    expect(page.get_by_role('radio', name='4 من 5')).to_have_attribute('aria-checked', 'true')
    check('التقييم والملاحظات تحفظ وتبقى بعد التحديث')
    before = data(page)
    for _ in range(3):
        page.reload(); page.clock.run_for(500)
    check('تحديث الصفحة لا يكرر البيانات', data(page) == before and list(before['days']) == [D])

    print('خطة الغد')
    page.get_by_role('button', name='خطّط ليوم الغد').click()
    page.get_by_role('dialog').get_by_label('فترات الجدول الزمني').check()
    page.get_by_role('button', name='جهّز اليوم').click()
    expect(page.get_by_test_id('other-day')).to_contain_text('يوماً قادماً')
    d = data(page)['days']
    T = '2026-11-29'
    check('نسخ الأهداف والمهام المعلقة والجدول للغد', d[T]['activities']['run'] == {'target': 120, 'actual': 0} and len(d[T]['tasks']) == 2 and len(d[T]['slots']) == 4)
    check('بيانات اليوم الأصلي لم تتغير', d[D] == before['days'][D])
    expect(page.get_by_test_id('from-yesterday')).to_contain_text('أبدأ المذاكرة بعد الفجر')
    check('ملاحظة الأمس تظهر في خطة الغد')
    page.get_by_role('button', name='بدء يوم جديد').click()
    page.get_by_role('dialog').get_by_role('radio', name=re.compile('^الغد')).check()
    page.get_by_role('button', name='جهّز اليوم').click()
    check('تكرار بدء اليوم لا يكرر المهام', len(data(page)['days'][T]['tasks']) == 2)
    page.get_by_role('button', name='العودة إلى اليوم').click()

    print('إنجاز 100%')
    nav(page, 'today')
    for k, (th, tm, _, _) in plan.items():
        dur(page.get_by_test_id(f'activity-{k}'), 'الوقت المنجز', th, tm)
    nav(page, 'tasks')
    while page.locator('section[aria-label="غير المكتملة"]').get_by_role('checkbox').count():
        page.locator('section[aria-label="غير المكتملة"]').get_by_role('checkbox').first.click()
    nav(page, 'today')
    expect(page.get_by_test_id('overall')).to_have_text('100%')
    expect(page.get_by_test_id('motivation')).to_contain_text('أكملت يومك 100%')
    expect(page.get_by_test_id('hero-tasks')).to_contain_text('3 من 3')
    check('رسالة خاصة عند 100%')

    print('انتقال اليوم تلقائياً')
    page.clock.set_system_time('2026-11-28T23:59:50+03:00')
    page.clock.run_for(30_000)
    expect(page.get_by_test_id('active-date')).to_contain_text('29 نوفمبر')
    expect(page.get_by_test_id('toast')).to_contain_text('بدأ يوم جديد')
    expect(page.get_by_test_id('overall')).to_have_text('0%')
    check('التاريخ يتغير عند منتصف الليل دون تحديث')
    check('بيانات الأمس محفوظة', data(page)['days'][D]['review']['rating'] == 4 and len(data(page)['days']) == 2)
    nav(page, 'report')
    page.get_by_test_id('saved-report').filter(has_text='28 نوفمبر').get_by_role('button').click()
    page.clock.run_for(500)
    expect(page.get_by_test_id('r-pct')).to_contain_text('100%')
    check('الرجوع لتقرير يوم سابق')
    page.get_by_role('button', name='العودة إلى اليوم').click()

    print('السجل')
    nav(page, 'history')
    expect(page.get_by_test_id('h-streak')).to_contain_text('يوم واحد')
    check('الاستمرارية محسوبة')
    page.get_by_role('button', name='تعديل يوم 28 نوفمبر').click()
    page.clock.run_for(500)
    expect(page.get_by_test_id('active-date')).to_contain_text('28 نوفمبر')
    check('تعديل يوم سابق من السجل')

    print('البيانات')
    nav(page, 'data')
    mine = data(page)['days']
    page.get_by_role('button', name='أضف بيانات تجريبية').click()
    after = data(page)['days']
    check('البيانات التجريبية لا تكتب فوق بياناتي', all(after[k] == v for k, v in mine.items() if k in (D, T)) and len(after) > 14)
    nav(page, 'history')
    expect(page.get_by_test_id('h-best')).not_to_contain_text('–')
    expect(page.get_by_test_id('h-worst')).to_contain_text('%')
    expect(page.get_by_test_id('trend-chart').locator('circle').first).to_be_visible()
    page.get_by_role('button', name='أسابيع').click()
    page.get_by_role('button', name='30 يوماً').click()
    page.get_by_test_id('trend-chart').hover()
    check('المتوسطات والفئات ورسم التطور')
    nav(page, 'data')
    with page.expect_download() as dl:
        page.get_by_role('button', name='تنزيل نسخة').click()
    backup = ROOT / 'tests/.backup.json'
    dl.value.save_as(backup)
    full = data(page)
    check('تنزيل نسخة احتياطية', json.loads(backup.read_text()) == full)
    page.get_by_role('button', name=re.compile('^حذف التجريبية')).click()
    page.get_by_role('button', name='احذفها').click()
    check('حذف التجريبية فقط', sorted(data(page)['days']) == [D, T])
    page.get_by_role('button', name='حذف جميع البيانات').click()
    page.get_by_role('button', name='إلغاء').click()
    check('إلغاء الحذف يبقي البيانات', len(data(page)['days']) == 2)
    page.get_by_role('button', name='حذف جميع البيانات').click()
    page.get_by_role('button', name='نعم، احذف الكل').click()
    check('حذف الكل', data(page)['days'] == {})
    page.locator('#import-file').set_input_files(backup)
    page.get_by_role('button', name='دمج').click()
    check('استيراد النسخة يستعيد كل شيء', data(page)['days'] == full['days'])
    page.locator('#import-file').set_input_files({'name': 'x.json', 'mimeType': 'application/json', 'buffer': b'nope'})
    expect(page.get_by_role('alert')).to_contain_text('تعذرت قراءة الملف')
    check('رفض ملف تالف برسالة واضحة')
    backup.unlink()
    page.locator('#day-start').select_option('3')
    page.clock.set_system_time('2026-11-30T01:00:00+03:00'); page.clock.run_for(30_000)
    nav(page, 'today')
    expect(page.get_by_test_id('active-date')).to_contain_text('29 نوفمبر')
    check('إعداد بداية اليوم يعمل')

    page.locator('[aria-label="اليوم التالي"]').click()
    expect(page.get_by_test_id('other-day')).to_be_visible()
    page.clock.set_system_time('2026-11-30T04:00:00+03:00'); page.clock.run_for(30_000)
    expect(page.get_by_test_id('other-day')).to_have_count(0)
    page.clock.set_system_time('2026-12-01T04:00:00+03:00'); page.clock.run_for(30_000)
    expect(page.get_by_test_id('active-date')).to_contain_text('1 ديسمبر')
    check('اليوم المخطط مسبقاً لا يعلق بعد أن يمضي')

    print('نافذتان')
    other = ctx.new_page(); other.goto(URL + '#tasks')
    other.locator('#new-title').fill('من نافذة ثانية'); other.get_by_role('button', name='أضف المهمة').click()
    nav(page, 'tasks')
    expect(page.get_by_text('من نافذة ثانية')).to_be_visible()
    check('مزامنة النوافذ المفتوحة')
    ctx.close()

    print('الجوال والكمبيوتر')
    shots = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else None
    for label, kw in [('mobile', {'viewport': {'width': 390, 'height': 844}, 'has_touch': True, 'is_mobile': True}),
                      ('small', {'viewport': {'width': 320, 'height': 700}}),
                      ('tablet', {'viewport': {'width': 820, 'height': 1100}}),
                      ('desktop', {'viewport': {'width': 1366, 'height': 900}})]:
        ctx, page = new_page(browser, **kw)
        if shots: page.screenshot(path=shots / f'{label}-empty.png', full_page=True)
        page.get_by_role('button', name='جرّب ببيانات تجريبية').click()
        page.emulate_media(reduced_motion='reduce')
        for name in ['today', 'tasks', 'timeline', 'dashboard', 'report', 'history', 'data']:
            nav(page, name); page.clock.run_for(800)
            wide = page.evaluate('document.documentElement.scrollWidth - window.innerWidth')
            assert wide <= 0, f'{label}/{name} overflow {wide}'
            if shots and label != 'small' or shots and name in ('today', 'timeline'):
                page.screenshot(path=shots / f'{label}-{name}.png', full_page=True)
        check(f'{label}: لا تمرير أفقي في أي صفحة')
        if label == 'mobile':
            nav(page, 'timeline'); page.clock.run_for(800)
            cut = page.evaluate('[...document.querySelectorAll("[data-testid=slot-block] bdi")].filter(b=>{const s=b.parentElement;return s.offsetParent&&s.scrollWidth>s.clientWidth+1}).length')
            check('أوقات الفترات المتعارضة لا تُقص على الجوال', cut == 0)
        if label == 'mobile':
            for name in ['المهام', 'الجدول', 'المتابعة', 'التقرير', 'السجل', 'اليوم']:
                page.get_by_role('navigation').get_by_role('link', name=name).click()
            check('شريط التنقل السفلي يعمل')
        ctx.close()
    print('النسخة المستضيفة')
    SKELETON = ('<!doctype html><html><head><meta charset=utf8><meta name=viewport content="width=device-width,initial-scale=1,viewport-fit=cover">'
                '<style>:root{color-scheme:light}body{margin:0;font:14px system-ui}[hidden]{display:none!important}</style></head><body>'
                + (ROOT / 'dist/artifact.html').read_text() + '</body></html>')
    ctx = browser.new_context(viewport={'width': 390, 'height': 800})
    ctx.route('**/*', lambda r: r.fulfill(content_type='text/html; charset=utf-8', body=SKELETON) if r.request.url.startswith(URL) else r.abort())
    ctx.add_init_script('window.saved=[];window.claude={use:async n=>n==="downloads"?{save:async f=>{window.saved.push(f)}}:null}')
    page = ctx.new_page(); page.on('pageerror', lambda e: errors.append(str(e))); page.goto(URL)
    font = page.evaluate('[getComputedStyle(document.body).fontFamily, getComputedStyle(document.body).fontSize]')
    check('خط التطبيق يتغلب على خط الصفحة المستضيفة', 'IBM Plex Sans Arabic' in font[0] and font[1] == '15px')
    page.get_by_role('button', name='جرّب ببيانات تجريبية').click()
    page.get_by_role('button', name='حذف البيانات التجريبية').click()
    page.get_by_role('button', name='إلغاء').click()
    check('حذف التجريبية من الشريط يطلب تأكيداً', len(data(page)['days']) == 15)
    page.get_by_role('link', name='البيانات والإعدادات').click()
    page.get_by_role('button', name='تنزيل نسخة').click()
    page.wait_for_function('window.saved.length===1')
    check('التنزيل عبر المنصة المستضيفة', page.evaluate('window.saved[0].filename').endswith('.json'))
    ctx.close()

    ctx = browser.new_context()
    ctx.route('**/*', route)
    ctx.add_init_script('Object.defineProperty(window,"localStorage",{get(){throw new DOMException("blocked","SecurityError")}})')
    page = ctx.new_page(); page.on('pageerror', lambda e: errors.append(str(e))); page.goto(URL)
    page.locator('#goal').fill('هدف'); 
    expect(page.get_by_role('alert')).to_contain_text('المتصفح يمنع الحفظ')
    check('التخزين المحجوب لا يعطل التطبيق ويظهر تنبيهاً')
    ctx.close()
    browser.close()

check(f'لا أخطاء في وحدة التحكم {errors[:5]}', not errors)
print(f'\nنجح {len(passed)} تحققاً')
