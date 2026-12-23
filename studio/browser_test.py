"""Optional Chromium smoke test. Run with Python Playwright and local Chromium."""
from pathlib import Path
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from threading import Thread
from functools import partial
from playwright.sync_api import sync_playwright
import shutil, os

root = Path(__file__).resolve().parent.parent
server = ThreadingHTTPServer(("127.0.0.1",0),partial(SimpleHTTPRequestHandler,directory=str(root)))
Thread(target=server.serve_forever,daemon=True).start()
try:
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=os.getenv("FJ_CHROMIUM") or shutil.which("chromium") or shutil.which("google-chrome"), args=["--no-sandbox"])
        page = browser.new_page(viewport={"width":1280,"height":800},accept_downloads=True)
        errors=[]
        page.on("pageerror",lambda e: errors.append(str(e)))
        page.goto(f"http://127.0.0.1:{server.server_port}/studio/")
        assert page.locator("#name").input_value()=="Your brand"
        assert page.locator("#publish").is_disabled()
        assert page.locator("#same-origin-publishing").is_hidden()
        assert page.locator("#hosted-publish-top").is_visible()
        assert page.locator("#hosted-publish-top").get_attribute("href")=="https://fj-studio-commerce.jimyass.workers.dev/"
        assert page.locator("#hosted-publish").is_visible()
        assert page.locator("#theme-gallery button").count()==8
        assert page.locator("#industry-gallery button").count()==12
        page.locator("#theme-gallery").get_by_role("button",name="Neon").click()
        assert page.locator("#theme").input_value()=="neon"
        page.locator("#name").fill("Test studio")
        page.locator("#tagline").fill("Local design test")
        page.frame_locator("#preview").get_by_role("heading",name="Local design test").wait_for()
        page.locator("#add-block").click()
        assert page.locator("#blocks .block").count()==3
        page.locator("#blocks .block").last.get_by_role("button",name="Move section up").click()
        assert page.locator("#block-1-title").input_value()=="New section"
        page.locator("#mobile").click()
        assert page.locator("#preview").bounding_box()["width"] <= 390
        page.locator("#pages").fill("3")
        page.get_by_text("2 250 SEK",exact=True).wait_for()
        page.locator("summary").click()
        page.locator("#notes").fill("PRIVATE TEST")
        with page.expect_download() as downloaded:
            page.locator("#export").click()
        html=downloaded.value.path().read_text()
        assert "Local design test" in html and "PRIVATE TEST" not in html
        page.reload()
        assert page.locator("#name").input_value()=="Test studio"
        page.set_viewport_size({"width":390,"height":844})
        assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
        assert not errors,errors
        browser.close()
        print("Studio browser smoke: passed edit/preview, reorder, mobile, quote, export, persistence, no page errors.")
finally:
    server.shutdown()
