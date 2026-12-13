"""Check page scrolling after dictation against the running Compose app."""
from playwright.sync_api import sync_playwright


def swipe(session, page, start, end):
    for step in range(11):
        session.send("Input.dispatchTouchEvent", {
            "type": "touchStart" if step == 0 else "touchMove",
            "touchPoints": [{"x": 130, "y": start + (end - start) * step / 10}]
        })
        page.wait_for_timeout(20)
    session.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})
    page.wait_for_timeout(450)


with sync_playwright() as pw:
    browser = pw.chromium.launch(channel="chrome")
    for width in (1280, 375, 320, 430, 760):
        mobile = width <= 760
        page = browser.new_page(viewport={"width": width, "height": 800},
                                is_mobile=mobile, has_touch=mobile, service_workers="block")
        page.route("**/api/**", lambda route: route.fulfill(json={"enabled": False}))
        page.goto("http://localhost:8080/")
        page.click("[data-lang=en]")
        page.click("#sound")
        page.fill("#transcript", "Anita blouse shoulder 14 chest 36 waist 30 sleeve 10 delivery tomorrow price 800 advance 300")
        page.wait_for_selector("#receipt")
        card = page.locator(".card-body")
        height = card.evaluate("el => [el.clientHeight, el.scrollHeight, getComputedStyle(el).overflowY]")
        print(width, height)
        if mobile:
            assert height[0] == height[1] and height[2] == "visible"
            session = page.context.new_cdp_session(page)
            card.evaluate("el => window.scrollBy(0, el.getBoundingClientRect().top + 100)")
            before = page.evaluate("scrollY")
            swipe(session, page, 350, 150)
            after = page.evaluate("scrollY")
            assert after > before and card.evaluate("el => el.scrollTop") == 0
            swipe(session, page, 150, 350)
            assert page.evaluate("scrollY") < after
            page.locator("#piece-switch button").last.click()
            page.locator("#order-review-fields summary").click()
            for language in ("en", "te", "hi"):
                page.click("[data-lang=" + language + "]")
                assert card.evaluate("el => el.scrollWidth <= el.clientWidth")
                assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        else:
            assert height[0] == 576 and height[2] == "auto"
        page.close()
    browser.close()
