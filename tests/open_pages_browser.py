"""Exercise only the built public artifact. Never contact production accounts or APIs."""
import os
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import sys
from threading import Thread
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright

root = Path(sys.argv[1] if len(sys.argv)>1 else 'dist').resolve()
assert (root/'toolbox/index.html').is_file()
assert not (root/'.git').exists()
for path in root.rglob('*'):
    name = path.relative_to(root).as_posix().lower()
    assert not path.is_symlink()
    assert not any(token in name for token in (
        'commercial/', 'backend/', 'worker', 'serviceaccount', 'test', '.map',
        '.bak', 'backup', '.env', '.pem', '.zip', '.py', '.sql', 'wrangler', '.md',
    )), name
vip = (root/'vip-09/index.html').read_text()
assert 'Cancel renewal' in vip
assert all(x not in vip for x in ('checkout.stripe.com','js.stripe.com', 'actions.confirm', "location.assign", "'/inline'"))
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass
server = ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(root)))
Thread(target=server.serve_forever,daemon=True).start()
base = f'http://127.0.0.1:{server.server_port}'
try:
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv('FJ_CHROMIUM'))
        page = browser.new_page(accept_downloads=True, reduced_motion='reduce')
        page.set_default_timeout(5000)
        errors = []
        page.on('pageerror',lambda e: errors.append(str(e)))
        page.on('response', lambda r: errors.append(f'{r.url}: {r.status}') if r.status>=400 else None)
        def local_only(route):
            url = route.request.url
            if url.startswith(base+'/') or urlparse(url).scheme in ('blob','data'):
                return route.continue_()
            if url.startswith('https://www.gstatic.com/firebasejs/') and '/equb-08/' in page.url:
                stub = ('export const initializeApp=()=>({});' if url.endswith('/firebase-app.js')
                        else 'export const getAuth=()=>({}),onAuthStateChanged=(a,cb)=>cb(null);')
                return route.fulfill(content_type='application/javascript',body=stub)
            return route.abort()
        page.route('**/*',local_only)
        expected = [('/toolbox/', '#tabs'), ('/studio/', '#preview'), ('/equb-08/#equb-planner', '#planner-form'), ('/guide/','#cards a')]
        for width in (320,390,1280):
            page.set_viewport_size({'width':width,'height':844})
            for route,selector in expected:
                page.goto(base+'/')
                assert page.locator('.fj-hub-grid a').count()==4
                assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'), (width,'home')
                page.locator('.fj-hub-grid a[href="'+route+'"]').click()
                page.locator(selector).first.wait_for()
                assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'), (width,route)
        page.goto(base+'/guide/?topic=studio')
        assert page.locator('#answer a').first.get_attribute('href')=='/studio/'
        page.locator('#query').fill('convert image pdf')
        page.locator('#query').press('Enter')
        assert page.locator('#answer a').first.get_attribute('href')=='/toolbox/'
        page.goto(base+'/equb-08/')
        page.locator('#equb-auth').wait_for()
        assert page.locator('#equb-app').is_hidden()
        page.locator('[name=members]').fill('A\nB\nC')
        page.locator('#planner-form [name=start]').fill('2028-01-31')
        page.locator('#planner-form [name=frequency]').select_option('monthly')
        page.locator('#planner-form button').click()
        assert page.locator('#planner-list tr:nth-child(2) td:nth-child(2)').text_content()=='2028-02-29'
        page.locator('summary').first.click()
        page.locator('[type=checkbox]').first.check()
        page.reload()
        assert page.locator('summary').first.text_content()=='1 / 2 noted'
        with page.expect_download() as download:
            page.locator('#planner-export').click()
        assert '"B","yes"' in download.value.path().read_text()
        page.once('dialog',lambda dialog:dialog.accept())
        page.locator('#planner-clear').click()
        page.reload()
        assert page.locator('#planner-output').is_hidden()
        assert not errors,errors
        print('PASS: artifact boundary, 4 home links at 320/390/1280, Guide context/search, signed-out Equb, leap day, persistence, CSV and clear')
        browser.close()
finally:
    server.shutdown()
