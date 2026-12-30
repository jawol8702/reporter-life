from pathlib import Path
from playwright.sync_api import sync_playwright
out=Path('work/check')
out.mkdir(exist_ok=True,parents=True)
with sync_playwright() as p:
    browser=p.chromium.launch(channel='chrome')
    for width in (360,1280):
        tab=browser.new_page(viewport={'width':width,'height':850},reduced_motion='reduce')
        errors=[]
        tab.on("pageerror",lambda e:errors.append(str(e)))
        tab.set_default_timeout(2500)
        tab.goto(Path('outputs/Last-Two-Pages.html').resolve().as_uri())
        def go(a):
            tab.locator('[data-act="'+a+'"]').first.click()
            assert not errors,errors
            assert tab.evaluate("document.documentElement.scrollWidth<=innerWidth")
        tab.screenshot(path=out/f'first{width}.png')
        assert tab.locator('[data-act="challenge"]').is_visible()
        go('library')
        go('board-0')
        assert '뺀 기록 0 / 4장' in tab.locator('aside').inner_text()
        assert not tab.locator('[data-act="challenge"]').count()
        for a in 'ACDF': go(a)
        go('seal')
        go('challenge')
        assert '4개' in tab.locator('dialog').inner_text()
        tab.screenshot(path=out/f'prompt{width}.png')
        tab.locator('#prediction').select_option('1')
        go(tab.locator('dialog .primary').get_attribute('data-act'))
        for a in 'ABDF': go(a)
        go('seal')
        assert '1개 차이' in tab.locator('.mission').inner_text()
        assert '내 예상 1개' in tab.locator('.mission').inner_text()
        if width==1280:
            tab.screenshot(path=out/'lesson.png')
        go('balance')
        for n in [4,1,0]:
            assert f'{n}개 차이' in tab.locator('dialog').inner_text()
        tab.screenshot(path=out/f'compare{width}.png')
        tab.locator('dialog [data-act="notes"]').click()
        tab.fill('#reason-note','<b>이름만으로는 판단할 수 없어요.</b>')
        for n in [1,2,0,3]:
            go('group-'+str(n))
            assert tab.input_value('#reason-note').startswith('<b>')
        assert tab.locator('#score').inner_text().replace(' ','')=='11/12'
        with tab.expect_download() as dl: go('save-note')
        text=dl.value.path().read_text(encoding='utf-8-sig')
        assert '두 쌍 모두 묶기' in text and '11/12' in text and '정약용' in text
        assert '내 예상 1개' in text and '/e/다산-정약용' in text
        if width==1280:
            tab.evaluate("() => {window.print=()=>{window.snapshot=document.getElementById('judgment').outerHTML}}")
            go('print-card')
            tab.evaluate("document.body.insertAdjacentHTML('beforeend',window.snapshot);document.body.dataset.print='card'")
            tab.pdf(path=out/'pledge-card.pdf',format='A4',prefer_css_page_size=True)
            tab.evaluate("document.getElementById('judgment').remove();document.body.dataset.print='student'")
        go('pair-CD')
        assert '12/12' in tab.locator('#score').inner_text()
        if width==1280:
            go('weeks')
            tab.screenshot(path=out/'timeline.png')
        go('next')
        go('pick')
        go('promise-2-0')
        tab.locator('#prediction').select_option('0')
        go(tab.locator('dialog .primary').get_attribute('data-act'))
        for a in 'ABCF': go(a)
        go('seal')
        go('balance')
        assert '내 예상 0개' in tab.locator('dialog').inner_text()
        assert '표기 쌍' not in tab.locator('dialog').inner_text()
        tab.locator('dialog [data-act="notes"]').click()
        assert tab.locator('#reason-note').is_visible()
        assert not errors
        print(width,'passed')
    browser.close()
