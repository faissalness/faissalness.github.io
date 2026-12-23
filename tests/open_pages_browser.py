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
        expected = [('/toolbox/', '#tabs'), ('/studio/', '#preview'), ('/services/','#tools .tool'), ('/equb-08/', '#equb-planner'), ('/guide/','#cards a'), ('/museum/','#collection article')]
        for width in (320,390,1280):
            page.set_viewport_size({'width':width,'height':844})
            for route,selector in expected:
                page.goto(base+'/')
                assert page.locator('.fj-hub-grid a').count()==8
                assert page.locator('.fj-hub-grid a[href="https://fj-studio-commerce.jimyass.workers.dev/"]').count()==1
                assert page.locator('.fj-hub-grid a[href="https://fj-studio-commerce.jimyass.workers.dev/custom-sites/"]').count()==1
                assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'), (width,'home')
                page.locator('.fj-hub-grid a[href="'+route+'"]').click()
                page.locator(selector).first.wait_for()
                assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'), (width,route)
        assert page.locator('.exhibit').count()==18
        assert page.locator('.rent-frame').count()==3
        assert page.locator('#rental-spaces').get_by_text('Paid checkout is currently unavailable.', exact=False).count()==1
        assert page.locator('#licensed img').count()==8
        assert page.locator('#licensed img').evaluate_all('(imgs) => imgs.every(i => i.complete && i.naturalWidth > 0)')
        assert page.locator('#rental-spaces a[href="https://fj-studio-commerce.jimyass.workers.dev/museum/"]').count()==1
        assert page.locator('.exhibit .source[href^="https://"]').count()==18
        page.locator('#query').fill('Moo Deng')
        assert page.locator('.exhibit:visible').count()==1
        page.locator('.exhibit:visible .save').click()
        page.reload()
        page.locator('#savedOnly').check()
        assert page.locator('.exhibit:visible').count()==1
        page.locator('#surprise').click()
        assert page.locator('#moo-deng details[open]').count()==1
        page.locator('a[href="posters.html"]').first.click()
        page.locator('#gallery canvas').first.wait_for()
        assert page.locator('#gallery article').count()==6
        page.locator('[data-filter="work"]').click()
        assert page.locator('#gallery article').count()==3
        page.locator('[aria-label="Favorite The silent keynote"]').click()
        page.reload()
        page.locator('[data-filter="saved"]').click()
        assert page.locator('#gallery article').count()==1
        page.get_by_text('Add caption',exact=True).click()
        page.locator('#caption').fill('Offline since yesterday.')
        with page.expect_download() as image:
            page.locator('#save').click()
        assert image.value.path().read_bytes().startswith(bytes.fromhex('89504e470d0a1a0a'))
        page.goto(base+'/studio/')
        page.locator('#industry').select_option('food')
        page.once('dialog',lambda dialog:dialog.accept())
        page.locator('#generate').click()
        assert page.locator('#block-0-title').input_value()=='Signature dish'
        page.locator('#phone').fill('+251 911 000 000')
        page.locator('#contact').fill('test@example.org')
        page.locator('#action').select_option('Request a booking')
        page.locator('#hours').fill('Mon-Sat 09:00 EAT')
        with page.expect_download() as site:
            page.locator('#export').click()
        html=site.value.path().read_text()
        assert 'tel:+251911000000' in html and 'Request%20a%20booking' in html and '09:00 EAT' in html
        page.goto(base+'/guide/?topic=studio')
        assert page.locator('#answer a').first.get_attribute('href')=='/studio/'
        page.locator('#query').fill('convert image pdf')
        page.locator('#query').press('Enter')
        assert page.locator('#answer a').first.get_attribute('href')=='/toolbox/'
        page.goto(base+'/equb-08/')
        page.locator('#equb-auth').wait_for()
        assert page.locator('#equb-app').is_hidden()
        page.locator('#equb-planner > summary').click()
        page.locator('[name=members]').fill('A\nB\nC')
        page.locator('#planner-form [name=start]').fill('2028-01-31')
        page.locator('#planner-form [name=frequency]').select_option('monthly')
        page.locator('#planner-form button').click()
        assert page.locator('#planner-list tr:nth-child(2) td:nth-child(2)').text_content()=='2028-02-29'
        page.locator('#planner-list summary').first.click()
        page.locator('#planner-list [type=checkbox]').first.check()
        page.reload()
        assert page.locator('#planner-list summary').first.text_content()=='1 / 2 noted'
        page.locator('#equb-planner > summary').click()
        with page.expect_download() as download:
            page.locator('#planner-export').click()
        assert '"B","yes"' in download.value.path().read_text()
        page.once('dialog',lambda dialog:dialog.accept())
        page.locator('#planner-clear').click()
        page.reload()
        assert page.locator('#planner-output').is_hidden()
        assert not errors,errors
        print('PASS: artifact boundary, 6 local home links plus hosted publication and custom-quote links at 320/390/1280, Guide context/search, signed-out Equb, leap day, persistence, CSV and clear')
        browser.close()
finally:
    server.shutdown()
