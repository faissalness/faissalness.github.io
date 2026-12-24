"""Browser regression over real file controls. Fixtures are synthetic silent/geometric test files."""
import os,sys,threading,functools,json
from pathlib import Path
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
FIX=Path(os.environ.get('FJ_CREATIVE_FIXTURES',ROOT/'.creative-deps/fixtures'))
class Handler(SimpleHTTPRequestHandler):
 def log_message(self,*a): pass
server=ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Handler,directory=str(ROOT)))
threading.Thread(target=server.serve_forever,daemon=True).start()
base=f'http://127.0.0.1:{server.server_port}'
failed=[];passed=[];skipped=[]
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ.get('FJ_CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox','--disable-dev-shm-usage'])
 context=b.new_context(viewport={'width':390,'height':844},accept_downloads=True)
 context.route('**/*',lambda route: route.continue_() if route.request.url.startswith(base) else route.abort())
 p=context.new_page()
 p.goto(base+'/services/',wait_until='domcontentloaded')
 p.wait_for_function("document.querySelector('#tool-count').textContent==='165 tools'")
 tools=p.evaluate("""async()=>{let m=await import('/services/creative.mjs');return m.creativeTools.map(t=>({id:t.id,title:t.title,fields:t.fields||[]}))}""")
 for w in [320,390,1280]:
  p.set_viewport_size({'width':w,'height':844})
  assert p.evaluate('document.documentElement.scrollWidth <= innerWidth'),f'overflow {w}'
 p.set_viewport_size({'width':390,'height':844})
 for t in tools:
  id=t['id']
  if id=='heic-jpg' and not (FIX/'sample.heic').exists():
   skipped.append(id+' (fixture absent)');continue
  try:
   p.evaluate("(h)=>location.hash=h",id)
   p.wait_for_function("(title)=>document.querySelector('#title').textContent===title",arg=t['title'])
   if id=='website-pdf':
    p.locator('.website-local input').set_input_files({'name':'test.html','mimeType':'text/html','buffer':b'<html><title>Synthetic website</title><main><h1>FJ test</h1><p>Reader PDF sample content</p></main></html>'})
    p.get_by_role('button',name='Convert HTML file').click()
   elif id=='pixel-studio':
    c=p.locator('.pixel-canvas');c.click(position={'x':40,'y':40})
    p.get_by_role('button',name='PNG',exact=True).click()
   elif id=='tileset-painter':
    p.locator('#creative-workspace input[type=file]').set_input_files(str(FIX/'frame.png'))
    p.wait_for_function("document.querySelector('#status').textContent.includes('Choose a tile')")
    p.locator('.tile-canvas').first.click(position={'x':5,'y':5})
    p.locator('.tile-canvas').last.click(position={'x':5,'y':5})
    p.get_by_role('button',name='CSV',exact=True).click()
   else:
    controls=p.locator('.creative-fields input,.creative-fields select,.creative-fields textarea')
    for j,f in enumerate(t['fields']):
     if f['type']=='file' and not f.get('optional'):
      if id=='heic-jpg': name='sample.heic'
      elif id=='webp-png': name='sample.webp'
      elif id in ('gif-resize','gif-frames'): name='sample.gif'
      elif id in ('pdf-merge','pdf-split','pdf-rotate','pdf-text'): name='sample.pdf'
      elif id=='pdf-ocr': name='sample.png'
      elif id in ('media-import','mp4-mp3') or f['accept']=='video/*': name='sample.mp4'
      elif f['accept']=='audio/*,video/*': name='sample.wav'
      else:name='sample.png'
      controls.nth(j).set_input_files(str(FIX/name))
     if id=='audio-trim' and f['label']=='End seconds':controls.nth(j).fill('1')
     if id=='sprite-slice' and f['label']=='Frame width':controls.nth(j).fill('128')
     if id=='sprite-slice' and f['label']=='Frame height':controls.nth(j).fill('120')
    p.locator('.creative-form button[type=submit]').click()
   p.wait_for_function("document.querySelector('.creative-result a[download]')||document.querySelector('#status.error')",timeout=90000 if id=='pdf-ocr' else 30000)
   s=p.locator('#status').inner_text()
   if p.locator('#status.error').count():raise RuntimeError(s)
   links=p.locator('.creative-result a[download]')
   assert links.count()>=1
   assert p.evaluate("""async()=>{let a=document.querySelector('.creative-result a[download]');return (await(await fetch(a.href)).blob()).size>0}""")
   # Wait for complete rather than switching while a multi-output tool is still running.
   p.wait_for_function("!document.querySelector('.creative-form button[type=submit]')?.disabled",timeout=90000)
   if p.locator('#status.error').count():raise RuntimeError(p.locator('#status').inner_text())
   if id=='pdf-ocr': assert 'HELLO FJ OCR' in p.locator('.creative-result pre').first.inner_text().upper()
   assert p.evaluate('document.documentElement.scrollWidth <= innerWidth')
   passed.append(id);print('PASS',id,flush=True)
  except Exception as e:
   failed.append((id,str(e)));print('FAIL',id,str(e)[:500],flush=True)
 # Existing Toolbox is embedded under the same Services route; test all six entry points and actual results.
 for mode in ['image','icon','pdf','extract','qr','text']:
  id='toolbox-'+mode
  try:
   p.evaluate("(h)=>location.hash=h",id)
   p.wait_for_function("(mode)=>document.querySelector('iframe.toolbox-frame')?.src.endsWith('#'+mode)",arg=mode)
   frame=p.frame_locator('iframe.toolbox-frame')
   frame.locator('#run').wait_for()
   if mode in ('qr','text'):frame.locator('#entry').fill('hello world')
   else:frame.locator('#files').set_input_files(str(FIX/('sample.pdf' if mode=='extract' else 'sample.png')))
   frame.locator('#run').click()
   frame.locator('#results .result a').first.wait_for(timeout=30000)
   assert p.evaluate('document.documentElement.scrollWidth <= innerWidth')
   passed.append(id);print('PASS',id,flush=True)
  except Exception as e:failed.append((id,str(e)));print('FAIL',id,str(e)[:500],flush=True)
 b.close()
server.shutdown()
print(json.dumps({'passed':len(passed),'failed':failed,'skipped':skipped},indent=2))
if failed:sys.exit(1)
