import json
import os
import sys
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright

BASE = os.environ.get('DORAVO_EXAM_BASE', 'http://127.0.0.1:5174')
BROWSER = os.environ.get('DORAVO_CHROMIUM') or ('/opt/playwright/browsers/chromium-1247/chrome-linux64/chrome' if os.path.exists('/opt/playwright/browsers/chromium-1247/chrome-linux64/chrome') else None)


def browser_page(browser, student=False, saved=True):
    context = browser.new_context(viewport={'width': 1280, 'height': 900}, service_workers='block')
    page = context.new_page()
    if saved or student:
        state = {'tenant': 'default', 'serverTime': '2026-12-25T10:00:00.000Z', 'savedAt': 1798192800000, 'manual': {'on': True, 'offAt': None}, 'windows': []}
        setup = """
          const student = %s, saved = %s, state = %s;
          if (saved) localStorage.setItem('doravo_exam_mode', JSON.stringify(state));
          if (student) {
            localStorage.setItem('token', 'exam-test-student');
            localStorage.setItem('user', JSON.stringify({id: 9, role: 'student', username: 'student-test', name: 'Student Test', tenant: 'default'}));
            localStorage.setItem('loginAt', String(Date.now()));
            localStorage.setItem('lastActivityAt', String(Date.now()));
          }
        """ % (str(student).lower(), str(saved).lower(), json.dumps(state))
        page.add_init_script(script=setup)
    def mock(route):
        path = urlparse(route.request.url).path
        if path == '/api/exam-mode/status':
            data = {'tenant': 'default', 'serverTime': '2026-12-25T10:00:00.000Z', 'manual': {'on': True, 'offAt': None}, 'windows': [], 'active': True, 'until': None}
        elif path.endswith('/seb-info'):
            data = {'require_seb': False, 'offline': False}
        elif path == '/api/auth/login':
            data = {'token': 'exam-test-staff', 'user': {'id': 7, 'role': 'teacher', 'username': 'staff-test', 'name': 'Staff Test', 'tenant': 'default'}}
        else:
            data = {}
        route.fulfill(status=200, content_type='application/json', body=json.dumps(data))
    page.route('**/api/**', mock)
    return context, page


def main():
    results = []
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=BROWSER, args=['--no-sandbox'])
        for name, fn in [('staff sign-in', staff), ('legacy exam link', legacy)]:
            try:
                fn(browser)
                print('PASS', name)
                results.append(True)
            except Exception as e:
                print('FAIL', name, str(e))
                results.append(False)
        browser.close()
    return 0 if all(results) else 1


def staff(browser):
    context, page = browser_page(browser, student=True)
    page.goto(BASE + '/take-assessment', wait_until='domcontentloaded')
    page.get_by_role('link', name='Staff sign-in').click(timeout=30000)
    try:
        page.get_by_role('heading', name='School staff sign-in', exact=True).wait_for(timeout=7000)
        assert urlparse(page.url).path == '/login', page.url
        assert page.evaluate("localStorage.getItem('token')") == 'exam-test-student'
        page.locator('#username').fill('staff-test')
        page.locator('#password').fill('test-password')
        page.get_by_role('button', name='Sign in', exact=True).click()
        page.get_by_test_id('welcome-title').wait_for(timeout=10000)
        assert page.evaluate("JSON.parse(localStorage.getItem('user')).role") == 'teacher'
    except Exception as e:
        raise AssertionError(f'URL after Staff sign-in: {page.url}; {e}')
    finally:
        context.close()


def legacy(browser):
    for saved in (False, True):
        context, page = browser_page(browser, student=False, saved=saved)
        suffix = '?from=old#paper' if saved else ''
        page.goto(BASE + '/student/e-assessments/42' + suffix, wait_until='domcontentloaded')
        try:
            page.wait_for_url('**/take-assessment/42' + suffix, timeout=12000)
            page.get_by_text('Exam password', exact=False).first.wait_for(timeout=15000)
            parsed = urlparse(page.url)
            assert parsed.path == '/take-assessment/42', page.url
            if saved:
                assert parsed.query == 'from=old' and parsed.fragment == 'paper', page.url
        except Exception as e:
            raise AssertionError(f'cached={saved}; URL after old link: {page.url}; {e}')
        finally:
            context.close()

if __name__ == '__main__':
    sys.exit(main())
