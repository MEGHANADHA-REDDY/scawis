"""Verify both entry points against the three-shirt demo fitting."""
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    browser = pw.chromium.launch(channel="chrome")
    for reuse in [True, False]:
        page = browser.new_page(viewport={"width": 375, "height": 810}, service_workers="block")
        page.set_default_timeout(5500)
        page.set_default_navigation_timeout(30000)
        page.add_init_script("window.open = () => null")
        page.route("**/api/**", lambda route: route.fulfill(json={"enabled": True}))
        page.goto("http://localhost:8080/?demo")
        page.click("[data-lang=en]")
        page.click("#sound")
        state = "JSON.parse(localStorage.getItem('bolkar-fit-v1'))"
        before = page.evaluate(state)
        shirt = next(f for f in before["saved"] if f["id"] == "demo-ravi-shirt")
        entry = page.locator("#history details").filter(has_text="Ravi").filter(has_text="shirt")
        entry.locator("summary").click()
        if reuse:
            entry.locator("button").first.click()
            page.fill("#transcript", "two more shirts red and voilet")
        else:
            entry.locator("button").last.click()
            page.fill("#job-transcript", "2 more shirts, one red and one violet, delivery Saturday")
        page.wait_for_selector("#job-batch:not(:empty)")
        preview = page.inner_text("#job-batch").lower()
        assert "red" in preview and "violet" in preview and "800" in preview, preview
        if reuse:
            page.fill("#job-transcript", "delivery Saturday")
            page.press("#job-transcript", "Enter")
        assert page.input_value("#job-due")
        page.click("#job-editor button[type=submit]")
        page.reload()
        after = page.evaluate(state)
        added = after["jobs"][len(before["jobs"]):]
        assert len(added) == 2 and added[0]["orderId"] == added[1]["orderId"]
        assert all(j["quantity"] == 1 and j["values"] == shirt["values"] for j in added)
        assert "red" in added[0]["title"].lower() and "violet" in added[1]["title"].lower()
        assert after["jobs"][:len(before["jobs"])] == before["jobs"]
        assert shirt in after["saved"]
        print("Passed", "reuse" if reuse else "add job")
        page.close()
    browser.close()
