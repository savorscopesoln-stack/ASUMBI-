import json, os
from datetime import datetime, timedelta, timezone
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright

BASE = os.environ.get('DORAVO_BASE', 'http://127.0.0.1:5174')
BROWSER = os.environ.get('DORAVO_CHROMIUM') or ('/opt/playwright/browsers/chromium-1247/chrome-linux64/chrome' if os.path.exists('/opt/playwright/browsers/chromium-1247/chrome-linux64/chrome') else None)
NOW = datetime.now(timezone.utc)
ISO = lambda **kw: (NOW + timedelta(**kw)).isoformat().replace('+00:00', 'Z')

ROOM_LIVE = {
    'role': 'member', 'canJoin': True, 'waiting': False, 'videoReady': False, 'livekit': None,
    'me': {'name': 'Kevin', 'kind': 'student'},
    'room': {'id': 3, 'title': 'Physics', 'subject': 'Physics', 'ownerName': 'Mr Otieno', 'color': '#123456', 'settings': {'chat': True, 'studentCams': True}, 'lms': None},
    'session': {'id': 40, 'title': 'Waves', 'status': 'live', 'startsAt': ISO(minutes=-12), 'startedAt': ISO(minutes=-12), 'durationMin': 45, 'locked': False, 'hasRecap': False},
    'notes': [],
}

def room(next_obj):
    return {
        'public': [],
        'school': [{
            'id': 3, 'scope': 'school', 'title': 'Physics — Waves live', 'subject': 'Physics',
            'ownerName': 'Mr Otieno', 'color': '#1D4ED8', 'status': 'open', 'price': 0,
            'settings': {'studentCams': True, 'chat': True},
            'lms': {'courseId': 55, 'lessonId': 66, 'courseTitle': 'Physics F3', 'lessonTitle': 'Waves'},
            'next': next_obj,
        }],
    }

def open_page(browser, data_holder, extra_state=None):
    context = browser.new_context(viewport={'width': 1280, 'height': 900}, service_workers='block')
    page = context.new_page()
    state = {'token': 'school-token', 'user': {'id': 9, 'role': 'student', 'username': 'kevin', 'name': 'Kevin'}}
    if extra_state:
        state.update(extra_state)
    page.add_init_script(script='''const state = %s; for (const [k,v] of Object.entries(state)) localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v));''' % json.dumps(state))

    def mock(route):
        path = urlparse(route.request.url).path
        if path.endswith('/live/room/40'):
            value = ROOM_LIVE
        elif path.endswith('/live/my/classes'):
            value = data_holder['data']
        else:
            value = {'rooms': [], 'classes': [], 'notices': [], 'school': [], 'public': [], 'rows': []}
        route.fulfill(status=200, content_type='application/json', body=json.dumps(value))

    page.route('**/api/**', mock)
    return context, page

def scenario_ring(browser):
    holder = {'data': room({'id': 40, 'startsAt': ISO(minutes=-2), 'status': 'live', 'title': 'Waves'})}
    context, page = open_page(browser, holder)
    page.goto(BASE + '/student/live', wait_until='domcontentloaded')
    page.get_by_text('Live lesson starting').wait_for(timeout=30000)
    card = page.get_by_role('alertdialog')
    assert card.get_by_role('button', name='Join now').is_visible()
    card.get_by_role('button', name='Later').click()
    page.get_by_text('Live lesson starting').wait_for(state='detached', timeout=10000)
    rung = page.evaluate("localStorage.getItem('dv:live-rung')")
    assert rung and '40' in rung, rung
    page.reload(wait_until='domcontentloaded')
    page.wait_for_timeout(4000)
    assert page.get_by_text('Live lesson starting').count() == 0
    print('PASS live ringing (ring, later, remembered)')
    context.close()

def scenario_soon(browser):
    holder = {'data': room({'id': 41, 'startsAt': ISO(minutes=5), 'status': 'scheduled', 'title': 'Waves'})}
    context, page = open_page(browser, holder, {'dv:live-remind': {'41': 123456}})
    page.goto(BASE + '/student/live', wait_until='domcontentloaded')
    page.get_by_text('Lesson starting soon').wait_for(timeout=30000)
    card = page.get_by_role('alertdialog')
    assert card.get_by_role('button', name='Open waiting room').is_visible()
    card.get_by_role('button', name='Not now').click()
    page.get_by_text('Lesson starting soon').wait_for(state='detached', timeout=10000)
    rung = page.evaluate("localStorage.getItem('dv:live-rung')")
    assert rung and 'soon:41' in rung, rung
    page.reload(wait_until='domcontentloaded')
    page.wait_for_timeout(4000)
    assert page.get_by_text('Lesson starting soon').count() == 0
    print('PASS starting-soon reminder chime (shown once, remembered)')
    context.close()

def scenario_remind_button(browser):
    holder = {'data': room({'id': 42, 'startsAt': ISO(hours=2), 'status': 'scheduled', 'title': 'Waves'})}
    context, page = open_page(browser, holder)
    page.goto(BASE + '/student/live', wait_until='domcontentloaded')
    page.get_by_text('Coming up next').wait_for(timeout=30000)
    btn = page.get_by_role('button', name='Remind me').first
    btn.click()
    page.wait_for_timeout(500)
    stored = page.evaluate("localStorage.getItem('dv:live-remind')")
    assert stored and '42' in stored, stored
    assert page.get_by_role('button', name='Reminder on').first.is_visible()
    print('PASS Remind me button stores the reminder on this device')
    context.close()

def scenario_room_lobby(browser):
    holder = {'data': room({'id': 40, 'startsAt': ISO(minutes=-2), 'status': 'live', 'title': 'Waves'})}
    context, page = open_page(browser, holder)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(BASE + '/live/room/40', wait_until='domcontentloaded')
    page.get_by_text('Join the lesson').wait_for(timeout=30000)
    assert page.get_by_text('Share my camera in this lesson').is_visible()
    assert not errors, errors
    print('PASS live room lobby renders (no initialization crash)')
    context.close()

def main():
    launches = {'executable_path': BROWSER} if BROWSER else {}
    with sync_playwright() as pw:
        browser = pw.chromium.launch(**launches)
        scenario_ring(browser)
        scenario_soon(browser)
        scenario_remind_button(browser)
        scenario_room_lobby(browser)
        browser.close()

if __name__ == '__main__':
    main()
