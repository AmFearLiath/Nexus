"""Browserabnahme in einem isolierten Datenverzeichnis. Keine KI-Anfragen."""
import json
from pathlib import Path
import subprocess
from playwright.sync_api import sync_playwright,expect

root=Path(__file__).resolve().parents[1]
artifacts=root/'.run'
proc=subprocess.Popen(['node','--experimental-sqlite','tests/browser-server.js'],cwd=root,stdin=subprocess.PIPE,stdout=subprocess.PIPE,text=True)
try:
    file=Path(proc.stdout.readline().strip())
    state=json.loads(file.read_text())
    with sync_playwright() as pw:
        browser=pw.chromium.launch(channel='msedge',headless=True)
        page=browser.new_page(viewport={"width":1440,"height":960})
        page.set_default_timeout(6000)
        errors=[]
        page.on('pageerror',lambda e: errors.append(str(e)))
        page.on('console',lambda m:errors.append(m.text[:160]) if m.type=='error' else None)
        page.on('dialog',lambda d:d.accept())
        page.goto(state['origin']+'/#access='+state['key'])
        expect(page.locator('#live')).to_contain_text('Live verbunden')
        assert state['key'] not in page.url
        def screenshot(name):
            page.wait_for_timeout(300)
            page.screenshot(path=str(artifacts/(name+'.png')))
        def goto(key):
            page.evaluate('(k)=>location.hash=k',key)
            page.wait_for_function('k=>document.querySelector("aside a.selected")?.hash==="#"+k',arg=key)
            page.wait_for_timeout(180)
        def click(action):
            page.locator('[data-action="'+action+'"]:visible').first.click()
        def submit():
            page.locator('dialog button[type=submit]').click()
            expect(page.locator('dialog')).not_to_be_visible()
        screenshot('desktop')
        targets=page.locator('aside a[href^="#"]').evaluate_all("aa=>Array.from(new Set(aa.map(a=>a.hash.slice(1))))")
        assert len(targets)==21
        for width,height in [(1440,960),(390,844)]:
            page.set_viewport_size({'width':width,'height':height})
            page.wait_for_timeout(350)
            for key in targets:
                goto(key)
                expect(page.locator('h1')).to_be_visible()
                assert page.evaluate('document.documentElement.scrollWidth <= innerWidth+1'),(key,width)
                if width==390 and key=='home':
                    screenshot('phone')
                    click('menu')
                    page.locator('nav a[href="#folder"]').click()
                    expect(page.locator('body')).not_to_have_class('menu')
                if key=='migrate' and page.locator('#inventoryFilter').count():
                    page.locator('#inventoryFilter [name=q]').fill('buildCatalog.js')
                    expect(page.locator('#inventoryRows')).to_contain_text('buildCatalog.js')
                    click('item-detail')
                    expect(page.locator('#dialog pre')).to_be_visible()
                    click('close')
                    if width==1440: screenshot('migration')
        page.set_viewport_size({'width':1366,'height':900})
        goto('home')
        if page.locator('.hero').count():
            click('task-form')
            page.locator('dialog [name=goal]').fill('Vertrag untersuchen / <img src=x onerror=alert(1)>')
            screenshot('task')
            submit()
            expect(page.locator('#taskRows')).to_contain_text('Vertrag untersuchen')
            assert page.locator('#taskRows img').count()==0
            click('task-detail')
            click('edit-form')
            page.locator('dialog [name=title]').fill('Geänderte Testaufgabe')
            submit()
            expect(page.locator('#taskRows')).to_contain_text('Geänderte Testaufgabe')
            goto('session')
            click('session-form')
            expect(page.locator('dialog [name=minutes]')).to_be_visible()
            click('close')
        goto('theme')
        page.locator('[data-theme="1"]').click()
        expect(page.locator('html')).to_have_attribute('data-theme-mode','light')
        page.locator('#themeName').fill('Tageslicht')
        click('theme-save')
        expect(page.locator('#toast')).to_have_text('Design gespeichert')
        screenshot('theme')
        goto('home')
        page.reload()
        expect(page.locator('html')).to_have_attribute('data-theme-mode','light')
        goto('theme')
        click('theme-reset')
        goto('chat')
        click('message-form')
        page.locator('dialog textarea').fill('Prüfung der Kommunikation')
        submit()
        expect(page.locator('#eventRows')).to_contain_text('Anweisung von')
        page.locator('#eventRows .mine').last.click()
        expect(page.locator('#dialog')).to_contain_text('Prüfung der Kommunikation')
        click('close')
        goto('activity')
        page.evaluate("()=>fetch('/api/message',{method:'POST',headers:{'X-Nexus':'1','Content-Type':'application/json'},body:JSON.stringify({text:'Live-Test'})})")
        expect(page.locator('#eventRows .row').first).to_contain_text('Anweisung von')
        click('emergency')
        expect(page.locator('.notice.red')).to_be_visible()
        click('unlock')
        expect(page.locator('.notice.red')).not_to_be_visible()
        page.keyboard.press('Control+k')
        page.locator('#quick').fill('Agenten')
        page.keyboard.press('Enter')
        expect(page.locator('h1')).to_have_text('Agenten')
        assert not errors,errors
        print('Browserprüfung bestanden. 21 Bereiche auf Desktop und Mobil, Formulare, Theme, Live, Not-Aus.')
        browser.close()
finally:
    if proc.poll() is None: proc.communicate(input='stop\n',timeout=30)
