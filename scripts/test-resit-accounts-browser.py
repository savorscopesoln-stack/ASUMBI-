import json
import os
import sys
from datetime import datetime, timedelta, timezone
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright

BASE = os.environ.get('DORAVO_EXAM_BASE', 'http://127.0.0.1:5174')
BROWSER = os.environ.get('DORAVO_CHROMIUM') or ('/opt/playwright/browsers/chromium-1247/chrome-linux64/chrome' if os.path.exists('/opt/playwright/browsers/chromium-1247/chrome-linux64/chrome') else None)


def page_for(browser, state=None):
    context = browser.new_context(viewport={'width': 1280, 'height': 900}, service_workers='block')
    page = context.new_page()
    if state:
        page.add_init_script(script='''const state = %s; for (const [k,v] of Object.entries(state)) localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v));''' % json.dumps(state))
    return context, page


def api(page, handler):
    def mock(route):
        path = urlparse(route.request.url).path
        value = handler(path, route.request)
        if value is None:
            value = {}
        if isinstance(value, tuple):
            code, value = value
        else:
            code = 200
        route.fulfill(status=code, content_type='application/json', body=json.dumps(value))
    page.route('**/api/**', mock)


def picker(browser):
    context, page = page_for(browser)
    api(page, lambda path, request: {})
    try:
        page.goto(BASE + '/login', wait_until='domcontentloaded')
        page.get_by_role('heading', name='Where are we heading?').wait_for(timeout=20000)
        for name in ['Student', 'Teacher', 'Parent / guardian', 'Administrator', 'School staff', 'Professional Documents']:
            assert page.get_by_role('button', name=name, exact=True).is_visible(), name
        assert page.get_by_role('button', name='Independent teacher? Open Teacher Docs').is_visible()
        page.get_by_role('button', name='Student', exact=True).click()
        page.get_by_role('heading', name='Student sign-in').wait_for()
        assert 'account=student' in page.url
        page.get_by_role('button', name='Change account').click()
        page.get_by_role('heading', name='Where are we heading?').wait_for()
        assert 'choose=1' in page.url
        assert page.get_by_text('Last choice on this device: Student.').is_visible()
        page.get_by_role('button', name='Parent / guardian', exact=True).click()
        page.get_by_role('heading', name='Parent / guardian sign-in').wait_for()
        assert page.locator('#username').get_attribute('type') == 'tel'
        assert page.locator('#username').get_attribute('autocomplete') == 'tel'
        assert not page.get_by_role('button', name='Sign in with fingerprint').count()
        page.go_back()
        page.get_by_role('heading', name='Where are we heading?').wait_for()
        page.get_by_role('button', name='Professional Documents', exact=True).click()
        page.get_by_role('heading', name='Professional documents').wait_for()
        page.goto(BASE + '/parent/login', wait_until='domcontentloaded')
        page.get_by_role('heading', name='Parent / guardian sign-in').wait_for()
        assert 'account=parent' in page.url
    finally:
        context.close()


def remembered(browser):
    context, page = page_for(browser)
    api(page, lambda path, request: {})
    try:
        page.goto(BASE + '/login', wait_until='domcontentloaded')
        page.get_by_role('heading', name='Where are we heading?').wait_for(timeout=20000)
        page.get_by_role('button', name='Teacher', exact=True).click()
        page.get_by_role('heading', name='Teacher sign-in').wait_for()
        assert page.evaluate("localStorage.getItem('dv:login-account')") == 'teacher'
        page.reload(wait_until='domcontentloaded')
        page.get_by_role('heading', name='Teacher sign-in').wait_for()
        page.goto(BASE + '/login', wait_until='domcontentloaded')
        page.get_by_role('heading', name='Teacher sign-in').wait_for()
        page.goto(BASE + '/login?account=student', wait_until='domcontentloaded')
        page.get_by_role('heading', name='Student sign-in').wait_for()
        assert page.evaluate("localStorage.getItem('dv:login-account')") == 'teacher'
        page.goto(BASE + '/login?staff=1', wait_until='domcontentloaded')
        page.get_by_role('heading', name='School staff sign-in').wait_for()
        assert page.evaluate("localStorage.getItem('dv:login-account')") == 'teacher'
        page.evaluate("localStorage.setItem('doravo_exam_mode', JSON.stringify({tenant:'default',manual:{on:true},windows:[]}))")
        page.goto(BASE + '/login', wait_until='domcontentloaded')
        page.get_by_role('heading', name='School staff sign-in').wait_for()
        assert page.evaluate("localStorage.getItem('dv:login-account')") == 'teacher'
        page.evaluate("localStorage.removeItem('doravo_exam_mode')")
        page.goto(BASE + '/login', wait_until='domcontentloaded')
        page.get_by_role('heading', name='Teacher sign-in').wait_for()
        page.get_by_role('button', name='Change account').click()
        page.get_by_role('heading', name='Where are we heading?').wait_for()
        page.reload(wait_until='domcontentloaded')
        page.get_by_role('heading', name='Where are we heading?').wait_for()
        assert page.get_by_text('Last choice on this device: Teacher.').is_visible()
        page.get_by_role('button', name='Parent / guardian', exact=True).click()
        page.get_by_role('heading', name='Parent / guardian sign-in').wait_for()
        assert page.evaluate("localStorage.getItem('dv:login-account')") == 'parent'
        page.evaluate("localStorage.setItem('token','school-token'); localStorage.setItem('user',JSON.stringify({id:1,role:'admin',username:'admin',tenant:'default'})); localStorage.setItem('loginAt','9999999999999'); localStorage.setItem('lastActivityAt','9999999999999')")
        page.goto(BASE + '/login', wait_until='domcontentloaded')
        page.get_by_role('heading', name='Parent / guardian sign-in').wait_for()
        page.get_by_role('button', name='Change account').click()
        page.get_by_role('heading', name='Where are we heading?').wait_for()
        page.get_by_role('button', name='Student', exact=True).click()
        page.get_by_role('heading', name='Student sign-in').wait_for()
        assert page.evaluate("localStorage.getItem('token')") == 'school-token'
        assert page.evaluate("localStorage.getItem('dv:login-account')") == 'student'
        page.evaluate("localStorage.removeItem('token'); localStorage.removeItem('user')")
        page.get_by_role('button', name='Change account').click()
        page.get_by_role('heading', name='Where are we heading?').wait_for()
        page.get_by_role('button', name='Forget this device').click()
        assert page.evaluate("localStorage.getItem('dv:login-account')") is None
        page.goto(BASE + '/login', wait_until='domcontentloaded')
        page.get_by_role('heading', name='Where are we heading?').wait_for()
        page.get_by_role('button', name='Student', exact=True).click()
        page.get_by_role('heading', name='Student sign-in').wait_for()
        page.get_by_role('button', name='Forget this device').click()
        assert page.evaluate("localStorage.getItem('dv:login-account')") is None
        page.get_by_role('heading', name='Student sign-in').wait_for()
        page.goto(BASE + '/login', wait_until='domcontentloaded')
        page.get_by_role('heading', name='Where are we heading?').wait_for()
        page.get_by_role('button', name='Teacher', exact=True).click()
        page.get_by_role('heading', name='Teacher sign-in').wait_for()
        page.get_by_role('button', name='Change account').click()
        page.get_by_role('button', name='Independent teacher? Open Teacher Docs').click()
        page.wait_for_url('**/schemes', timeout=15000)
        assert page.evaluate("localStorage.getItem('dv:login-account')") == 'teacher'
    finally:
        context.close()


def staff(browser):
    context, page = page_for(browser)
    def mock(path, request):
        if path == '/api/auth/login':
            return {'token':'test-staff','user':{'id':7,'role':'teacher','username':'staff','name':'Staff','tenant':'default'}}
        return {}
    api(page, mock)
    try:
        page.goto(BASE + '/login?staff=1', wait_until='domcontentloaded')
        page.get_by_role('heading', name='School staff sign-in').wait_for(timeout=20000)
        page.locator('#username').fill('staff')
        page.locator('#password').fill('test-password')
        page.get_by_role('button', name='Sign in', exact=True).click()
        page.get_by_test_id('welcome-title').wait_for(timeout=12000)
        assert page.evaluate("JSON.parse(localStorage.getItem('user')).role") == 'teacher'
    finally:
        context.close()


def mfa(browser):
    context, page = page_for(browser)
    def mock(path, request):
        if path == '/api/auth/login': return {'mfaRequired':True,'mfaToken':'test-mfa'}
        if path == '/api/auth/finance-mfa/verify':
            assert request.post_data_json == {'mfaToken':'test-mfa','code':'123456'}
            return {'token':'test-finance','user':{'id':8,'role':'finance','username':'finance','name':'Finance','tenant':'default'}}
        return {}
    api(page, mock)
    try:
        page.goto(BASE + '/login?account=staff', wait_until='domcontentloaded')
        page.locator('#username').fill('finance')
        page.locator('#password').fill('test-password')
        page.get_by_role('button', name='Sign in', exact=True).click()
        page.get_by_role('heading', name='Two-step verification').wait_for(timeout=15000)
        page.locator('#mfaCode').fill('123456')
        page.get_by_role('button', name='Verify', exact=True).click()
        page.get_by_test_id('welcome-title').wait_for(timeout=10000)
        assert page.evaluate("JSON.parse(localStorage.getItem('user')).role") == 'finance'
    finally:
        context.close()


def parent(browser):
    context, page = page_for(browser)
    def mock(path, request):
        if path == '/api/auth/login': return {'parent':True,'mustChangePassword':True,'sessions':[{'tenant':'default','token':'parent-test','school':{'name':'School'},'parent':{'name':'Parent'},'children':[]}]}
        return {}
    api(page, mock)
    try:
        page.goto(BASE + '/parent/login', wait_until='domcontentloaded')
        page.get_by_role('heading', name='Parent / guardian sign-in').wait_for(timeout=15000)
        page.locator('#username').fill('0712345678')
        page.locator('#password').fill('1234')
        page.get_by_role('button', name='Sign in', exact=True).click()
        page.wait_for_url('**/parent/password?first=1', timeout=12000)
        assert page.evaluate("JSON.parse(localStorage.getItem('parent_sessions')).active") == 'default'
        assert page.evaluate("localStorage.getItem('token')") is None
    finally:
        context.close()


def resits(browser):
    context, page = page_for(browser)
    now = datetime.now(timezone.utc)
    date = lambda d: d.isoformat().replace('+00:00','Z')
    rows = [
        {'id':1,'title':'Scheduled resit','subject':'Maths','duration_minutes':60,'is_resit':True,'resit_state':'scheduled','resit_starts_at':date(now + timedelta(hours=1)),'resit_expires_at':date(now + timedelta(hours=3))},
        {'id':2,'title':'Open resit','subject':'Maths','duration_minutes':60,'is_resit':True,'resit_state':'open','resit_starts_at':date(now - timedelta(minutes=5)),'resit_expires_at':date(now + timedelta(hours=1))},
        {'id':3,'title':'Expired resit','subject':'Maths','duration_minutes':60,'is_resit':True,'resit_state':'expired','resit_starts_at':date(now - timedelta(hours=3)),'resit_expires_at':date(now - timedelta(hours=1))},
    ]
    def mock(path, request):
        if path == '/api/e-assessments/public/identify':
            return {'student':{'username':'student','name':'Student'},'active':True,'assessments':rows}
        return {}
    api(page, mock)
    try:
        page.goto(BASE + '/take-assessment', wait_until='domcontentloaded')
        page.get_by_role('heading', name='Take an assessment', exact=True).wait_for(timeout=20000)
        page.locator('#tp-number').fill('student')
        page.get_by_role('button', name='Continue', exact=True).click()
        page.get_by_role('heading', name='Scheduled resit').wait_for(timeout=12000)
        assert page.get_by_role('heading', name='Expired resit').is_visible()
        assert page.get_by_role('heading', name='Open resit').is_visible()
        assert page.get_by_role('button', name='Scheduled', exact=True).is_disabled()
        assert page.get_by_role('button', name='Resit expired', exact=True).is_disabled()
        assert page.get_by_role('button', name='Start resit', exact=True).is_enabled()
        assert page.get_by_text('Starts', exact=False).count() >= 2
        assert page.get_by_text('Expires', exact=False).count() >= 3
    finally:
        context.close()


def portal_marks(browser):
    state = {'token':'test-student','user':{'id':11,'role':'student','username':'A','name':'Alice','tenant':'default'},'loginAt':'9999999999999','lastActivityAt':'9999999999999'}
    context, page = page_for(browser, state)
    def mock(path, request):
        if path == '/api/e-assessments': return {'assessments':[{'id':7,'title':'Maths','subject':'Maths','schedule_state':'closed','my_resit_allowed':1,'my_resit_state':'expired','my_resit_expires_at':'2026-12-24T08:00:00Z','my_submission_id':3,'my_submission_status':'released','my_score':75,'total_marks':100}]}
        if path == '/api/tenant/pages': return {'disabled':{'admin':[]},'unlicensed':{'admin':[]}}
        return {}
    api(page, mock)
    try:
        page.goto(BASE + '/student/e-assessments', wait_until='domcontentloaded')
        page.get_by_role('heading', name='Maths', exact=True).wait_for(timeout=20000)
        assert page.get_by_text('Your previous marks are unchanged.', exact=False).is_visible()
        assert page.get_by_text('75', exact=False).is_visible()
        assert page.get_by_role('button', name='View marked paper').is_visible()
    finally:
        context.close()


def admin(browser):
    state = {'token':'test-admin','user':{'id':1,'role':'admin','username':'admin','name':'Admin','tenant':'default'},'loginAt':'9999999999999','lastActivityAt':'9999999999999'}
    context, page = page_for(browser, state)
    captured = []
    students = [{'id':11,'name':'Alice','username':'A','studentClass':'Form 1','status':'active'}, {'id':12,'name':'Ben','username':'B','studentClass':'Form 1','status':'active'}]
    def mock(path, request):
        if path == '/api/e-assessments': return [{'id':7,'title':'Maths','subject':'Maths','delivery':'online','status':'approved','active_status':'Active'}]
        if path == '/api/e-assessments/classes': return [{'id':3,'name':'Form 1'}]
        if path == '/api/e-assessments/admin/students-activation': return {'students':students}
        if path == '/api/e-assessments/admin/resit/bulk':
            captured.append(request.post_data_json)
            return {'success':True,'granted':2,'failed':[],'message':'Resit granted to 2 students.'}
        if path == '/api/tenant/pages': return {'disabled':{'admin':[]},'unlicensed':{'admin':[]}}
        if path == '/api/e-assessments/grading-system': return {}
        return []
    api(page, mock)
    try:
        page.goto(BASE + '/e-assessments', wait_until='domcontentloaded')
        page.get_by_role('button', name='Grant resit', exact=True).first.click(timeout=20000)
        page.get_by_role('region', name='Grant a resit').wait_for()
        page.locator('#resit-assessment').select_option('7')
        page.get_by_role('checkbox', name='Select Alice for resit').check()
        page.get_by_role('checkbox', name='Select Ben for resit').check()
        page.get_by_role('radio', name='Schedule for later').check()
        now = datetime.now(timezone.utc) + timedelta(days=1)
        start = (now + timedelta(hours=3)).strftime('%Y-%m-%dT%H:%M')
        expiry = (now + timedelta(hours=5)).strftime('%Y-%m-%dT%H:%M')
        page.locator('#scope-resit-starts').fill(start)
        page.locator('#scope-resit-expires').fill(expiry)
        page.get_by_role('button', name='Grant resit to 2 students', exact=True).click()
        page.wait_for_function('!document.querySelector("[aria-label=\'Grant a resit\']")')
        assert len(captured) == 1 and captured[0]['scope'] == 'students' and set(captured[0]['student_ids']) == {11,12}, captured
        assert captured[0]['starts_at'] and captured[0]['expires_at'], captured
        page.get_by_role('button', name='Grant resit', exact=True).first.click()
        page.locator('#resit-assessment').select_option('7')
        page.get_by_role('radio', name='A class', exact=False).check()
        page.locator('#resit-class').select_option('3')
        page.get_by_role('button', name='Grant resit to 2 students', exact=True).click()
        page.wait_for_function('!document.querySelector("[aria-label=\'Grant a resit\']")')
        assert captured[-1]['scope'] == 'class' and captured[-1]['class_id'] == 3, captured
        page.get_by_role('button', name='Grant resit', exact=True).first.click()
        page.locator('#resit-assessment').select_option('7')
        page.get_by_role('radio', name='Entire school', exact=False).check()
        page.get_by_role('button', name='Grant resit to 2 students', exact=True).click()
        page.wait_for_function('!document.querySelector("[aria-label=\'Grant a resit\']")')
        assert captured[-1]['scope'] == 'school' and 'student_ids' not in captured[-1], captured
    finally:
        context.close()


def replay(browser):
    state = {'token':'test-admin','user':{'id':1,'role':'admin','username':'admin','name':'Admin','tenant':'default'},'loginAt':'9999999999999','lastActivityAt':'9999999999999'}
    context, page = page_for(browser, state)
    captured = []
    subject = {'id':4,'subject':'Maths','paper_label':'1','status':'ended','e_assessment_id':7,'exam_date':'2026-12-20','start_time':'2026-12-20T08:00:00Z','end_time':'2026-12-20T09:00:00Z'}
    def mock(path, request):
        if path == '/api/main-exams/1/dashboard': return {'examination':{'id':1,'name':'End term','status':'completed','delivery_mode':'online'},'subjects':[subject],'summary':{}}
        if path == '/api/main-exams/1/subjects/4/replay' and request.method == 'GET': return {'summary':{'sat':1,'pending':0,'replayed':0,'absent':0},'students':[{'student_id':11,'name':'Alice','username':'A','session_status':'ended','attempt_no':1,'resit_allowed':0}],'searched':True}
        if path == '/api/main-exams/1/subjects/4/replay' and request.method == 'POST':
            captured.append(request.post_data_json); return {'success':True,'granted':1,'failed':[],'message':'Replay granted'}
        if path == '/api/tenant/pages': return {'disabled':{'admin':[]},'unlicensed':{'admin':[]}}
        if path == '/api/e-assessments': return [{'id':7,'title':'Maths','subject':'Maths'}]
        return []
    api(page, mock)
    try:
        page.goto(BASE + '/main-exams/1', wait_until='domcontentloaded')
        page.get_by_role('heading', name='End term').wait_for(timeout=20000)
        page.get_by_role('tab', name='Subjects').click()
        page.get_by_role('button', name='Replay paper').click()
        page.get_by_role('region', name='Replay paper — Maths (1)').wait_for()
        page.get_by_placeholder("Search a student's name, username or class (2+ letters)…").fill('Ali')
        page.get_by_text('Alice', exact=True).wait_for()
        page.get_by_role('checkbox', name='Alice', exact=False).check()
        page.get_by_role('radio', name='Schedule for later').check()
        now = datetime.now(timezone.utc) + timedelta(days=1)
        page.locator('#replay-resit-starts').fill((now + timedelta(hours=3)).strftime('%Y-%m-%dT%H:%M'))
        page.locator('#replay-resit-expires').fill((now + timedelta(hours=5)).strftime('%Y-%m-%dT%H:%M'))
        page.get_by_role('button', name='Allow replay for 1 selected').click()
        page.get_by_role('button', name='Confirm', exact=True).click()
        page.wait_for_function('!document.querySelector("[role=alertdialog]")')
        assert len(captured) == 1 and captured[0]['student_ids'] == [11] and captured[0]['starts_at'] and captured[0]['expires_at'], captured
    finally:
        context.close()


def main():
    tests = [picker, remembered, staff, mfa, parent, resits, portal_marks, admin, replay]
    results = []
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=BROWSER, args=['--no-sandbox'])
        for fn in tests:
            try:
                fn(browser)
                print('PASS', fn.__name__)
                results.append(True)
            except Exception as e:
                print('FAIL', fn.__name__, str(e))
                results.append(False)
        browser.close()
    return 0 if all(results) else 1

if __name__ == '__main__':
    sys.exit(main())
