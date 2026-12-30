import json, os
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright

BASE = os.environ.get('DORAVO_BASE', 'http://127.0.0.1:5174')
BROWSER = os.environ.get('DORAVO_CHROMIUM') or ('/opt/playwright/browsers/chromium-1247/chrome-linux64/chrome' if os.path.exists('/opt/playwright/browsers/chromium-1247/chrome-linux64/chrome') else None)
META = json.load(open('/home/user/doravo-offline/tdocs-meta.json'))
ME = {'customer': {'id': 5, 'name': 'Jane Teacher', 'phone': '0712345678', 'email': '', 'schoolName': '', 'schoolType': 'primary', 'tscNo': ''}}


def main():
    launches = {'executable_path': BROWSER} if BROWSER else {}
    failures = []
    with sync_playwright() as pw:
        browser = pw.chromium.launch(**launches)
        context = browser.new_context(viewport={'width': 1280, 'height': 1000}, service_workers='block')
        page = context.new_page()
        messages = []
        page.on('pageerror', lambda e: messages.append(f'[pageerror] {e}'))
        page.on('dialog', lambda d: d.accept())
        page.add_init_script(script="localStorage.setItem('teacher_docs_token', 'test-token');")

        def mock(route):
            path = urlparse(route.request.url).path
            if path.endswith('/link-audit'):
                route.fulfill(status=202, content_type='application/json', body='{"ok":true}')
                return
            if path.endswith('/doc-shop/public/meta'):
                value = META
            elif path.endswith('/doc-shop/app/me'):
                value = ME
            elif path.endswith('/doc-shop/app/docs'):
                value = {'docs': []}
            elif path.endswith('/doc-shop/app/library'):
                value = {'designs': []}
            elif path.endswith('/doc-shop/app/orders'):
                value = {'orders': []}
            elif path.endswith('/doc-shop/app/wallet'):
                value = {'wallet': None, 'balance': 0, 'movements': []}
            elif path.endswith('/me/referral'):
                value = {'code': None, 'amounts': {'school': 1000, 'teacher': 100}, 'pendingKes': 0, 'paidKes': 0, 'rewards': [], 'events': []}
            else:
                value = {}
            route.fulfill(status=200, content_type='application/json', body=json.dumps(value))

        page.route('**/api/**', mock)
        page.goto(BASE + '/schemes/my', wait_until='domcontentloaded')
        page.wait_for_timeout(3000)
        page.get_by_role('button', name='New scheme of work').first.click()
        page.wait_for_timeout(1200)

        # School step
        page.locator('fieldset input').first.fill('Drafton Academy')
        page.wait_for_timeout(300)
        page.locator('button:has-text("Continue")').last.click()
        page.wait_for_timeout(700)
        # Level step -> Continue (pre-selected)
        page.locator('button:has-text("Continue")').last.click()
        page.wait_for_timeout(700)
        # Subject step
        page.locator('fieldset input').first.fill('Draftopathy')
        page.wait_for_timeout(1200)  # debounce autosave (600ms)

        stored = page.evaluate("localStorage.getItem('td:draft:scheme') || ''")
        if 'Draftopathy' not in stored or 'Drafton Academy' not in stored:
            failures.append(f'draft not autosaved: {stored[:200]}')
        else:
            print('draft autosaved to localStorage OK')

        # Reload and reopen: banner should offer the draft
        page.reload(wait_until='domcontentloaded')
        page.wait_for_timeout(3000)
        page.get_by_role('button', name='New scheme of work').first.click()
        page.wait_for_timeout(1200)
        if page.get_by_text('Resume draft').count() == 0:
            failures.append('resume banner missing after reload')
            page.screenshot(path='/home/user/doravo-offline/draft-missing.png')
        else:
            print('resume banner shown OK')
            page.get_by_text('Resume draft').click()
            page.wait_for_timeout(900)
            val = page.locator('fieldset input').first.input_value()
            if val != 'Draftopathy':
                failures.append(f'after resume subject input = {val!r}, expected Draftopathy')
            else:
                print('draft resumed: subject restored OK')
            page.screenshot(path='/home/user/doravo-offline/draft-resumed.png')

        # Discard path: reload, reopen, discard, storage empty
        page.reload(wait_until='domcontentloaded')
        page.wait_for_timeout(3000)
        page.get_by_role('button', name='New scheme of work').first.click()
        page.wait_for_timeout(1200)
        if page.get_by_role('button', name='Discard').count():
            page.get_by_role('button', name='Discard').click()
            page.wait_for_timeout(500)
            stored2 = page.evaluate("localStorage.getItem('td:draft:scheme') || ''")
            if stored2:
                failures.append(f'discard left a draft behind: {stored2[:120]}')
            else:
                print('discard cleared the draft OK')
        else:
            failures.append('discard button missing on second visit')

        errors = [m for m in messages if 'pageerror' in m]
        if errors:
            failures.append('page errors: ' + '; '.join(errors[:3]))
        browser.close()

    print()
    if failures:
        print('FAILURES:')
        for f in failures:
            print(' -', f)
        raise SystemExit(1)
    print('PASS: wizard draft autosaves, resumes after reload, and discards cleanly')


main()
