"""Run after npm run build with Python Playwright and Chrome installed."""
from pathlib import Path
from playwright.sync_api import sync_playwright
out = Path("work/check")
out.mkdir(exist_ok=True, parents=True)
with sync_playwright() as p:
    browser = p.chromium.launch(channel="chrome")
    errors = []
    for width in [1280, 320, 360, 390, 768, 640]:
        tab = browser.new_page(viewport=dict(width=width, height=850), reduced_motion="reduce")
        tab.on("pageerror", lambda e: errors.append(str(e)))
        tab.set_default_timeout(3000)
        tab.goto(Path("outputs/Last-Two-Pages.html").resolve().as_uri())
        def click(action):
            tab.locator(f'[data-act="{action}"]').first.click()
        def check():
            assert tab.evaluate("document.documentElement.scrollWidth<=innerWidth"),width
            assert not errors,errors
        check()
        tab.screenshot(path=out/f"{width}.png", full_page=True)
        if width <= 720:
            assert tab.locator('.mobile-kept').is_visible()
            assert tab.locator('[data-act="seal"]').bounding_box()['y'] < 850
        click("library")
        click("board-0")
        click("duo")
        click("B")
        if width <= 720:
            assert '7개' in tab.locator('.mobile-kept').inner_text()
        assert "2번" in tab.locator("#turn").inner_text()
        assert "신사임당" in tab.locator(".lost").all_inner_texts()
        click("undo")
        assert tab.locator(".lost").count()==0
        for a in "ACDF":
            tab.locator(f'[data-act="{a}"]').focus()
            tab.keyboard.press("Enter")
        click("seal")
        assert "10/10" in tab.locator("#score").inner_text().replace(" ","")
        check()
        click("next")
        for a in "ABDF": click(a)
        click("seal")
        for expected in ("13/14","11/12","13/14"):
            assert expected in tab.locator("#score").inner_text().replace(" ","")
            check()
            click("merge")
        click("pair-CD")
        assert "12/12" in tab.locator("#score").inner_text().replace(" ","")
        tab.screenshot(path=out/f"result{width}.png", full_page=True)
        click("reset")
        click("help")
        tab.keyboard.press("Escape")
        check()
        if width==1280:
            for i in range(3):
                tab.evaluate(f"startBoard({i})")
                for mode in ["student","teacher"]:
                    tab.evaluate(f"document.body.dataset.print='{mode}'")
                    tab.pdf(path=out/f"{mode}{i}.pdf", format="A4",prefer_css_page_size=True)
        if width==640:
            tab.evaluate("BOARDS[0].pages[0].items[0].name='아주긴표시이름을연속으로표시하는모바일조판실험';startBoard(0)")
            tab.add_style_tag(content="body {zoom:2}")
            check()
        tab.close()
    browser.close()
    print("Six viewports passed. No JS errors.")
