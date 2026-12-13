"""Optional smoke test. Run with Playwright Python and Chrome against Docker Compose."""
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    browser = pw.chromium.launch(channel="chrome", headless=True)
    context = browser.new_context(viewport={"width": 375, "height": 810})
    context.route("**/api/**", lambda route: route.fulfill(json={"enabled": False}))
    context.route("**/wa.me/**", lambda route: route.abort())
    page = context.new_page()
    page.add_init_script("window.open = () => null")
    page.set_default_timeout(8000)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.goto("http://localhost:8080/")

    def state():
        return page.evaluate("JSON.parse(localStorage.getItem('bolkar-fit-v1'))")

    def turn(text):
        page.fill("#transcript", text)
        page.press("#transcript", "Enter")
        page.wait_for_function("document.querySelector('#transcript').value === ''")

    page.click("#hear-steps")
    page.click("#sound")
    for width in [360, 1280, 375]:
        page.set_viewport_size({"width": width, "height": 810})
        for lang in ["te", "hi", "en"]:
            page.click("[data-lang=" + lang + "]")
            assert page.evaluate("document.documentElement.scrollWidth") <= width
    page.click("#speak-here")
    assert page.evaluate("document.activeElement.id") == "transcript"
    page.fill("#transcript", "Anita madam blouse, shoulder fourteen and a half, chest thirty-six, waist thirty, sleeve ten, delivery next Saturday, stitching charge eight hundred, advance three hundred.")
    page.wait_for_selector("#receipt")
    assert "₹500" in page.inner_text("#receipt")
    turn("advance inko 200")
    assert "₹300" in page.inner_text("#receipt")
    turn("undo")
    assert "₹500" in page.inner_text("#receipt")
    turn("sleeve half inch increase cheyyi")
    turn("waist 30 no 32")
    turn("delivery Saturday kaadu Monday")
    turn("advance 900")
    turn("9876543210")
    turn("save")
    assert page.is_visible("#order-review")
    turn("advance 400")
    turn("save")
    job = state()["jobs"][0]
    assert job["values"]["waist"] == 32 and job["values"]["sleeve"] == 10.5
    assert job["advance"] == 400 and job["unitPrice"] == 800
    assert page.locator("#customer-message a").get_attribute("href").startswith("https://wa.me/")
    page.reload()
    assert "₹400" in page.inner_text("#jobs")
    page.click("#jobs .job-actions button:first-child")
    turn("advance another 100")
    turn("save")
    assert len(state()["jobs"]) == 1 and state()["jobs"][0]["advance"] == 500
    page.click("#new")
    turn("Name Priya")
    turn("Shoulder fourteen and a quarter, bust 36, waist 30, sleeve 10")
    turn("increase sleeve by half an inch")
    turn("yes")
    assert state()["active"]["values"]["sleeve"] == 10.5
    turn("undo")
    turn("repeat")
    assert state()["active"]["values"]["sleeve"] == 10
    turn("no")
    turn("blouse length 15")
    turn("Phone 9876543211")
    turn("done")
    assert state()["active"]["savedAt"]
    turn("Show Anita's fitting")
    turn("Same measurements as last time")
    assert state()["active"]["customer"] == "Anita" and not state()["active"]["savedAt"]
    page.click("[data-unit=cm]")
    assert "cm" in page.inner_text("#measurements")
    page.evaluate("navigator.serviceWorker.ready")
    page.reload()
    context.set_offline(True)
    page.reload()
    assert page.is_visible("#transcript") and page.is_visible("#offline")
    assert state()["active"]["customer"] == "Anita"
    assert not errors, errors
    browser.close()
    print("Browser checks passed")
