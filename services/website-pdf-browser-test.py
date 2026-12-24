"""Synthetic website PDF workflow, browser-executed without real external traffic."""
import functools, threading, os
from pathlib import Path
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
class Handler(SimpleHTTPRequestHandler):
 def log_message(self,*a): pass
server=ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Handler,directory=str(ROOT)))
threading.Thread(target=server.serve_forever,daemon=True).start()
base=f'http://127.0.0.1:{server.server_port}'
external=[]
html='''<!doctype html><title>Synthetic website</title><main><h1>Test heading</h1><p>Reader PDF sample content</p><p>Greek: Ω Ελληνικά</p><img src="https://public.example.org/forbidden.png" alt="sample image"><script>window.injected=true;fetch('https://public.example.org/forbidden.js')</script><p hidden>Invisible content</p></main>'''
with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path=os.environ.get('FJ_CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox','--disable-dev-shm-usage'])
 context=browser.new_context(viewport={'width':390,'height':844},accept_downloads=True)
 def route(r):
  u=r.request.url
  if u.startswith(base):r.continue_()
  else:
   external.append(u)
   if u=='https://public.example.org/readable':r.fulfill(status=200,headers={'Access-Control-Allow-Origin':base,'Content-Type':'text/html; charset=utf-8'},body=html)
   else:r.abort()
 context.route('**/*',route)
 p=context.new_page();p.goto(base+'/services/')
 p.wait_for_function("document.querySelector('#tool-count').textContent==='165 tools'")
 p.locator('#search').fill('website pdf');p.get_by_role('button',name='Website to PDF').click()
 p.get_by_role('textbox',name='Public website URL').fill('https://public.example.org/readable')
 p.get_by_role('button',name='Create reader PDF').click()
 p.wait_for_function("document.querySelector('.creative-result a[download]')||document.querySelector('#status.error')")
 assert not p.locator('#status.error').count(),p.locator('#status').inner_text()
 # Verify actual generated PDF parse and text content, not a URL-only TXT file.
 def pdf_text(index):
  return p.evaluate('''async(index)=>{let a=document.querySelectorAll('.creative-result a[download]')[index];let b=await(await fetch(a.href)).arrayBuffer();let m=await import('/toolbox/vendor/pdf.min.mjs');m.GlobalWorkerOptions.workerSrc='/toolbox/vendor/pdf-render.min.mjs';let doc=await m.getDocument({data:new Uint8Array(b),isEvalSupported:false,useWasm:false,standardFontDataUrl:'/toolbox/vendor/standard_fonts/'}).promise;let page=await doc.getPage(1),text=(await page.getTextContent()).items.map(x=>x.str).join(' ');await doc.destroy();return text}''',index)
 text=pdf_text(0);assert 'Reader PDF sample content' in text and 'Test heading' in text and 'Invisible content' not in text, text
 assert p.locator('.website-original').get_attribute('href')=='https://public.example.org/readable'
 assert not p.evaluate('window.injected===true');assert external==['https://public.example.org/readable'],external
 with p.expect_download() as downloaded:p.locator('.creative-result a[download]').click()
 assert downloaded.value.suggested_filename=='public.example.org-reader.pdf'
 p.get_by_role('textbox',name='Public website URL').fill('https://public.example.org/blocked');p.get_by_role('button',name='Create reader PDF').click();p.wait_for_function("document.querySelector('#status.error')")
 assert 'Open original' in p.locator('#status').inner_text();assert p.locator('.website-original').get_attribute('href')=='https://public.example.org/blocked'
 p.get_by_role('textbox',name='Public website URL').fill('http://127.0.0.1');p.get_by_role('button',name='Create reader PDF').click();assert 'public website' in p.locator('#status').inner_text();assert not p.locator('.website-original').get_attribute('href')
 p.locator('.website-local input').set_input_files({'name':'test.html','mimeType':'text/html','buffer':html.encode()});p.get_by_role('button',name='Convert HTML file').click();p.wait_for_function("document.querySelectorAll('.creative-result a[download]').length===2")
 assert 'Reader PDF sample content' in pdf_text(1)
 assert external==['https://public.example.org/readable','https://public.example.org/blocked'],external
 for width in [320,390,1280]:
  p.set_viewport_size({'width':width,'height':844});assert p.evaluate('document.documentElement.scrollWidth <= innerWidth')
  assert p.locator('#workspace').evaluate('(e)=>getComputedStyle(e).backgroundColor')=='rgb(16, 16, 16)'
 browser.close()
server.shutdown()
print('PASS public URL-to-real-PDF, local HTML-to-PDF, direct download, blocked website fallback, private IP rejection, inert HTML, and 320/390/1280 matte-black layout')
