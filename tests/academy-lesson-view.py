"""Local, isolated browser regression test; no credentials, cloud or paid APIs.
Run: python tests/academy-lesson-view.py (Playwright + Chromium installed).
"""
import functools, http.server, threading, os
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
ROOT=Path(__file__).resolve().parents[1]
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*args): pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(ROOT)))
threading.Thread(target=server.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{server.server_port}/index.html'
try:
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH') or None,args=['--no-sandbox'])
        for width,height in [(1280,900),(390,844)]:
            page=browser.new_page(viewport={'width':width,'height':height})
            errors=[]
            page.on('pageerror',lambda error: errors.append(str(error)))
            page.route('**/assets/cloud.*.js',lambda route: route.abort())
            page.route('**/assets/pwa.*.js',lambda route: route.abort())
            page.on('dialog',lambda dialog: dialog.accept('Wykonano i sprawdzono obwód.' if dialog.type=='prompt' else None))
            page.goto(url)
            page.evaluate("""() => {
              document.querySelector('#authGate').hidden=true;
              document.querySelector('#privateApp').hidden=false;
              const initial={lab:{progress:{'1.2':{status:'Opanowane samodzielnie',evidence:'retained'}}}};
              window.applyTestRemote=startTechLab(initial,s=>window.testState=JSON.parse(s),[],[{id:'plan-0',title:'Podstawowe obwody',status:'Planowany'}],{canMentor:()=>true,confirmed:()=>true,status:()=>'',retry:()=>{}});
            }""")
            def click(selector): page.locator(selector).first.click()
            def lesson(id): expect(page.locator(f'section[data-lesson="{id}"]')).to_be_visible()
            # Home continuation opens dedicated view and returns to Home.
            click('[data-nextlesson]'); expect(page.locator('section[data-lesson]')).to_be_visible()
            click('[data-lessonback]'); expect(page.locator('#labHome')).to_be_visible()
            page.evaluate("document.querySelector('[data-labnav=academy]').click()")
            expect(page.locator('[data-openlesson]')).to_have_count(141)
            page.locator('#lessonSearch').fill('1.1')
            row=page.locator('[data-openlesson="1.1"]')
            row.scroll_into_view_if_needed()
            page.evaluate("window.scrollBy(0, -70)")
            y=page.evaluate('scrollY')
            click('[data-openlesson="1.1"]'); lesson('1.1')
            expect(page.locator('[data-openlesson]')).to_have_count(0)
            # Guard against the global two-column article rule.
            detail=page.locator('.lessonDetail')
            assert detail.evaluate("el=>getComputedStyle(el).display") == 'block'
            boxes=[page.locator(selector).bounding_box() for selector in [
                '.lessonHeader','.lessonDetail h2','.lessonTabs','.lessonDetail .academy-material']]
            assert all(b and b['width'] >= detail.bounding_box()['width'] * .75 for b in boxes), boxes
            assert all(a['y']+a['height'] <= b['y']+2 for a,b in zip(boxes,boxes[1:])),boxes
            assert page.evaluate('document.documentElement.scrollWidth <= innerWidth+1')
            expect(page.locator('[data-lesson-panel=theory]')).to_be_visible()
            click('[data-lessontab=diagram]')
            expect(page.locator('[data-lesson-panel=diagram] svg').first).to_be_visible()
            click('[data-lessontab=quiz]')
            click('[data-quizanswer="1.1"][data-choice="0"]')
            click('[data-quiznext="1.1"]')
            expect(page.locator('[data-quizbox="1.1"]')).to_contain_text('Pytanie 2')
            click('[data-lessontab=report]')
            page.locator('[data-progress="1.1"] textarea[name=notes]').fill('niezapisany szkic')
            click('[data-lessontab=practice]')
            expect(page.locator('[data-academyproject="plan-0"]')).to_be_visible()
            click('[data-academyproject="plan-0"]')
            expect(page.locator('[data-bomback]')).to_have_text('Wróć do lekcji')
            click('[data-bomback]'); lesson('1.1')
            expect(page.locator('[data-lessontab=practice]')).to_have_attribute('aria-pressed','true')
            click('[data-lessontab=report]')
            expect(page.locator('[data-progress="1.1"] [name=notes]')).to_have_value('niezapisany szkic')
            click('[data-lessontab=quiz]')
            expect(page.locator('[data-quizbox="1.1"]')).to_contain_text('Pytanie 2')
            # Browser Back restores list filter + scroll and Forward restores lesson.
            page.go_back(); expect(page.locator('#lessonSearch')).to_have_value('1.1')
            page.wait_for_timeout(150)
            assert abs(page.evaluate('scrollY')-y)<5,(width,y,page.evaluate('scrollY'))
            page.go_forward(); lesson('1.1')
            expect(page.locator('[data-quizbox="1.1"]')).to_contain_text('Pytanie 2')
            click('[data-lessonnext]');lesson('1.2')
            expect(page.locator('[data-statuslabel="1.2"]')).to_contain_text('Opanowane samodzielnie')
            click('[data-lessonfinish]'); expect(page.locator('#lessonSearch')).to_have_value('1.1')
            assert page.evaluate("testState.lab.progress['1.2'].evidence.includes('retained')")
            assert page.evaluate("testState.lab.quizDrafts['1.1'].i") == 1
            # Open from project and return directly to it.
            page.locator('#lessonSearch').fill('1.1')
            click('[data-openlesson="1.1"]');click('[data-lessontab=practice]');click('[data-academyproject="plan-0"]')
            click('[data-planlesson]');expect(page.locator('section[data-lesson]')).to_be_visible()
            expect(page.locator('[data-lessonback]')).to_contain_text('Wróć do projektu')
            click('[data-lessonback]');expect(page.locator('[data-bomback]')).to_be_visible()
            assert not errors,errors
            assert page.evaluate('document.documentElement.scrollWidth <= innerWidth+1')
            print(f'PASS: {width}px — lesson, tabs, quiz draft, linked project, report draft, history, scroll, next, finish')
            page.close()
        browser.close()
finally:
    server.shutdown()
