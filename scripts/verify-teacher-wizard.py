import json, os
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright

BASE = os.environ.get('DORAVO_BASE', 'http://127.0.0.1:5175')
BROWSER = os.environ.get('DORAVO_CHROMIUM') or ('/opt/playwright/browsers/chromium-1247/chrome-linux64/chrome' if os.path.exists('/opt/playwright/browsers/chromium-1247/chrome-linux64/chrome') else None)
META = json.load(open('/home/user/doravo-offline/tdocs-meta.json'))
ME = {'customer': {'id': 5, 'name': 'Jane Teacher', 'phone': '0712345678', 'email': '', 'schoolName': '', 'schoolType': 'primary', 'tscNo': ''}}
REFERRAL = {
    'code': {'id': 3, 'code': 'REF-T5', 'ownerType': 'teacher', 'ownerId': '5', 'ownerLabel': 'Jane Teacher',
             'targetPath': '/schemes', 'active': True, 'clicks': 2, 'signups': 1, 'conversions': 0},
    'amounts': {'school': 1000, 'teacher': 100}, 'pendingKes': 0, 'paidKes': 0, 'rewards': [], 'events': [],
}


def main():
    launches = {'executable_path': BROWSER} if BROWSER else {}
    failures = []
    with sync_playwright() as pw:
        browser = pw.chromium.launch(**launches)
        context = browser.new_context(viewport={'width': 1280, 'height': 1000}, service_workers='block')
        page = context.new_page()
        messages = []
        page.on('console', lambda m: messages.append(f'[{m.type}] {m.text}'))
        page.on('pageerror', lambda e: messages.append(f'[pageerror] {e}'))
        page.on('dialog', lambda d: d.accept())  # leaving the dirty scheme form asks first — accept in the walkthrough
        beacons = []
        page.add_init_script(script="localStorage.setItem('teacher_docs_token', 'test-token');")

        def mock(route):
            path = urlparse(route.request.url).path
            if path.endswith('/link-audit'):
                beacons.append(route.request.post_data or '')
                route.fulfill(status=202, content_type='application/json', body='{"ok":true}')
                return
            if path.endswith('/doc-shop/public/meta'):
                value = META
            elif path.endswith('/doc-shop/app/me/referral'):
                value = REFERRAL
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
            else:
                value = {}
            route.fulfill(status=200, content_type='application/json', body=json.dumps(value))

        page.route('**/api/**', mock)
        page.goto(BASE + '/schemes/my?ref=REF-FRIEND', wait_until='domcontentloaded')
        page.wait_for_timeout(3500)

        def inputs_on_screen():
            return page.locator('fieldset input:visible, fieldset select:visible, fieldset textarea:visible').count()

        def body_text():
            try:
                return page.locator('body').inner_text(timeout=3000)
            except Exception as e:
                return f'<no body: {e}>'

        # Open the scheme builder
        page.get_by_role('button', name='New scheme of work').first.click()
        page.wait_for_timeout(1200)
        steps_seen = []

        def snapshot(label):
            n = inputs_on_screen()
            text = body_text()
            head = ''
            for line in text.splitlines():
                if 'Step ' in line and 'of' in line:
                    head = line.strip()
                    break
            steps_seen.append((label, head, n))
            print(f'  step[{label}] {head} inputs={n}')
            if n > 3:
                failures.append(f'{label}: {n} visible inputs (>3)')

        snapshot('open')
        if 'School name' not in body_text():
            failures.append('first wizard screen is not the school name')
        cont = page.get_by_role('button', name='Continue')
        if not cont.is_disabled():
            failures.append('Continue is enabled before the school name is typed (screen can be skipped)')
        page.locator('fieldset input').first.fill('Hillside Academy')
        if cont.is_disabled():
            failures.append('Continue stayed disabled after typing the school name')

        def press_continue(label):
            page.get_by_role('button', name='Continue').first.click()
            page.wait_for_timeout(700)
            snapshot(label)

        press_continue('level')
        press_continue('subject')
        page.locator('fieldset input').first.fill('Mathematics')
        press_continue('class')
        page.locator('fieldset input').first.fill('Grade 7 East')
        press_continue('term')
        press_continue('weeks')
        press_continue('first')
        press_continue('last')
        # optional screens (header chunks / double / breaks / last dates / resources): keep pressing Continue
        for _ in range(8):
            text = body_text()
            if 'What to teach' in text or 'Blank (I fill it)' in text:
                break
            if page.get_by_role('button', name='Continue').count() == 0:
                break
            press_continue('optional')
        text = body_text()
        if 'Blank (I fill it)' not in text:
            failures.append('never reached the What-to-teach screen')
            print(text[:1500])
        else:
            page.get_by_text('Blank (I fill it)').first.click()
            page.wait_for_timeout(700)
            snapshot('teach-blank')
            page.get_by_role('button', name='Review & preview').click()
            page.wait_for_timeout(900)
            snapshot('review')
            text = body_text()
            for needle in ['Hillside Academy', 'Mathematics', 'Grade 7 East', 'Check everything, then preview']:
                if needle not in text:
                    failures.append(f'review screen is missing: {needle}')
            page.screenshot(path='/home/user/doravo-offline/wizard-review.png')

        # Lesson plan wizard quick pass
        page.get_by_text('New lesson plan').first.click()
        page.wait_for_timeout(1000)
        snapshot('plan-school')
        page.locator('fieldset input').first.fill('Hillside Academy')
        page.get_by_role('button', name='Continue').first.click()
        page.wait_for_timeout(600)
        snapshot('plan-level')
        page.screenshot(path='/home/user/doravo-offline/wizard-plan.png')

        # Account tab referral card
        page.get_by_text('Account', exact=True).first.click()
        page.wait_for_timeout(1500)
        text = body_text()
        if 'REF-T5' not in text or 'Refer a teacher' not in text:
            failures.append('referral card missing on Teacher Docs Account')
        else:
            print('  referral card OK (REF-T5 on Account tab)')

        page.wait_for_timeout(800)
        joined = '\n'.join(beacons)
        if 'page.view' in joined and 'REF-FRIEND' in joined:
            print('  link-audit beacon OK (page.view carries REF-FRIEND)')
        else:
            failures.append(f'link-audit beacon missing page.view/ref (got {len(beacons)} posts)')

        pageerrors = [m for m in messages if 'pageerror' in m]
        for m in pageerrors:
            print('PAGEERROR:', m)
        if pageerrors:
            failures.append(f'{len(pageerrors)} pageerror(s)')
        browser.close()

    print(f'\nsteps seen: {len(steps_seen)}')
    if failures:
        print('FAILURES:')
        for f in failures:
            print(' -', f)
        raise SystemExit(1)
    print('PASS: wizard walks one screen at a time (<=3 inputs), Continue gates unanswered screens, review summarises, beacons + referral card OK')


if __name__ == '__main__':
    main()
