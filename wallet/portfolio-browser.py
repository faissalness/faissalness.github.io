"""Browser-only mainnet lookup mock; never contacts any real user address or wallet."""
from pathlib import Path
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright,expect
import os,json
root=Path(__file__).resolve().parents[1]
with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path=os.environ.get('FJ_CHROMIUM','/usr/bin/chromium'),headless=True,args=['--no-sandbox'])
 for width,height in [(320,720),(390,844),(1280,800)]:
  p=browser.new_page(viewport={'width':width,'height':height});calls=[];errors=[]
  p.on('pageerror',lambda e:errors.append(str(e)))
  def route(r):
   u=urlparse(r.request.url)
   if u.netloc=='ethereum-rpc.publicnode.com':
    if r.request.method=='OPTIONS':
     return r.fulfill(status=204,headers={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'content-type','Access-Control-Allow-Methods':'POST'})
    j=r.request.post_data_json;calls.append(j);assert j['method'] in ('eth_chainId','eth_getBalance')
    return r.fulfill(body=json.dumps({'jsonrpc':'2.0','id':j['id'],'result':'0x1' if j['method']=='eth_chainId' else '0xde0b6b3a7640001'}),headers={'Content-Type':'application/json','Access-Control-Allow-Origin':'*'})
   assert u.netloc=='wallet.test',u.netloc
   path=u.path.lstrip('/');path+='index.html' if path.endswith('/') else ''
   f=root/path;types={'.html':'text/html','.mjs':'text/javascript','.css':'text/css','.svg':'image/svg+xml'}
   if not f.is_file():return r.fulfill(status=404,body='not found')
   return r.fulfill(body=f.read_bytes(),content_type=types.get(f.suffix,'text/plain'))
  p.route('**/*',route);p.goto('https://wallet.test/wallet/');p.wait_for_load_state('domcontentloaded')
  assert not calls and p.evaluate('typeof ethereum')=='undefined'
  assert p.locator('#connect').is_hidden() and p.locator('#portfolio-read').is_disabled()
  p.locator('#portfolio-address').fill('0x'+'0'*40);assert p.locator('#portfolio-read').is_disabled()
  p.locator('#portfolio-consent').check();p.locator('#portfolio-read').click()
  expect(p.locator('#portfolio-balance')).to_have_text('1.000000000000000001 ETH')
  assert len(calls)==2 and p.locator('#portfolio-read').is_disabled()
  p.locator('#portfolio-clear').click();assert p.locator('#portfolio-result').is_hidden()
  p.locator('#portfolio-network').select_option('bitcoin');p.locator('#portfolio-address').fill('1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa')
  p.locator('#portfolio-consent').check();p.wait_for_timeout(3100);p.locator('#portfolio-read').click()
  expect(p.locator('#portfolio-explorer')).to_have_attribute('href','https://blockstream.info/address/1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa')
  assert len(calls)==2
  assert p.evaluate('document.documentElement.scrollWidth <= innerWidth') and not errors,errors
  print(f'PASS {width}x{height}: no extension, explicit consent, exact ETH, BTC handoff only, no overflow/error')
 browser.close()
