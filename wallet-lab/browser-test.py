"""Isolated synthetic-key browser test. Intercepts EVERY request; no live RPC or real wallet."""
from pathlib import Path
import json, os, subprocess
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright,expect
ROOT=Path(__file__).resolve().parent
LAB='https://fj-wallet-lab.jimyass.workers.dev'
RPC='https://ethereum-sepolia-rpc.publicnode.com'
PASSWORD='Synthetic disposable test passphrase 123!'
with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path=os.environ.get('FJ_CHROMIUM','/usr/bin/chromium'),headless=True,args=['--no-sandbox'])
 for width,height in [(320,720),(390,844),(1280,800)]:
  context=browser.new_context(viewport={'width':width,'height':height},accept_downloads=True)
  page=context.new_page();errors=[];calls=[];sent=[];receipts={}
  page.on('pageerror',lambda err:errors.append(str(err)))
  def route(r):
   u=urlparse(r.request.url)
   if r.request.url==RPC+'/':
    if r.request.method=='OPTIONS':
     r.fulfill(status=204,headers={'Access-Control-Allow-Origin':LAB,'Access-Control-Allow-Methods':'POST','Access-Control-Allow-Headers':'content-type'});return
    d=json.loads(r.request.post_data);m=d['method'];p=d['params'];calls.append(m)
    assert PASSWORD not in r.request.post_data
    values={'eth_chainId':'0xaa36a7','eth_getBalance':'0xde0b6b3a7640000','eth_getCode':'0x','eth_getTransactionCount':'0x0','eth_estimateGas':'0x5208','eth_maxPriorityFeePerGas':'0x3b9aca00','eth_getBlockByNumber':{'baseFeePerGas':'0x3b9aca00'}}
    if m=='eth_sendRawTransaction':
     result=subprocess.check_output(['node','--input-type=module','-e',"import {Transaction,keccak256} from './vendor/ethers-6.18.0.mjs';const raw=process.argv[1],t=Transaction.from(raw);if(t.chainId!==11155111n||t.type!==2||t.value!==10000000000000000n)process.exit(1);console.log(keccak256(raw))",p[0]],cwd=ROOT,text=True).strip()
     sent.append(result);receipts[result]={'transactionHash':result,'blockHash':'0x'+'b'*64,'blockNumber':'0x1','status':'0x1'}
    elif m=='eth_getTransactionReceipt':result=receipts.get(p[0])
    else:assert m in values,m;result=values[m]
    r.fulfill(body=json.dumps({'jsonrpc':'2.0','id':d['id'],'result':result}),headers={'Content-Type':'application/json','Access-Control-Allow-Origin':LAB});return
   assert u.netloc in ['fj-wallet-lab.jimyass.workers.dev','fj-studio-commerce.jimyass.workers.dev'],u.netloc
   path=u.path.lstrip('/') or 'index.html';f=ROOT/path
   if not f.is_file():r.fulfill(status=404,body='Not found');return
   types={'.html':'text/html','.mjs':'text/javascript','.css':'text/css','.svg':'image/svg+xml'}
   r.fulfill(body=f.read_bytes(),content_type=types.get(f.suffix,'text/plain'))
  page.route('**/*',route)
  page.goto('https://fj-studio-commerce.jimyass.workers.dev/');expect(page.locator('#blocked')).to_be_visible();assert page.evaluate('localStorage.length')==0
  page.goto(LAB);expect(page.locator('#create')).to_be_visible();assert not calls
  page.locator('#new-password').fill(PASSWORD);page.locator('#confirm-password').fill(PASSWORD);page.locator('#create').click()
  expect(page.locator('#unlock')).to_be_visible(timeout=20000)
  stored=page.evaluate("JSON.parse(localStorage.getItem('fj-lab-v1'))")
  assert stored['format']=='fj-sepolia-lab-v1' and stored['keystore']['Crypto']['kdfparams']['n']==131072
  assert PASSWORD not in json.dumps(stored)
  with page.expect_download() as downloaded:page.locator('#backup-locked').click()
  assert json.loads(Path(downloaded.value.path()).read_text())==stored
  page.locator('#unlock-password').fill(PASSWORD);page.locator('#unlock').click();expect(page.locator('#opened')).to_be_visible(timeout=20000)
  expect(page.locator('#review')).to_be_disabled();assert not calls
  assert page.locator('#address').inner_text().lower()=='0x'+stored['keystore']['address'].lower()
  page.locator('#refresh').click();expect(page.locator('#balance')).to_have_text('1')
  page.get_by_text('Public key, backup and recovery',exact=True).click();page.locator('#backup-confirm').check()
  page.locator('#to').fill('0x'+'2'*40);page.locator('#amount').fill('0.01');page.locator('#review').click()
  expect(page.locator('#review-panel')).to_be_visible();expect(page.locator('#send')).to_be_disabled();assert not sent
  page.locator('#confirm-send').check();page.locator('#send').click();expect(page.locator('#pending')).to_be_visible()
  expect(page.locator('#status')).to_contain_text('accepted transaction')
  assert len(sent)==1 and page.evaluate("JSON.parse(localStorage.getItem('fj-lab-pending-v1')).hash")==sent[0]
  page.locator('#check').click();expect(page.locator('#status')).to_contain_text('Included on Sepolia');assert page.evaluate("localStorage.getItem('fj-lab-pending-v1')") is None
  page.locator('#lock').click();expect(page.locator('#locked')).to_be_visible();expect(page.locator('#opened')).to_be_hidden()
  assert page.evaluate('document.documentElement.scrollWidth <= innerWidth');assert not errors,errors
  assert page.evaluate("Object.keys(localStorage).sort().join(',')==='fj-lab-v1'") and page.evaluate('sessionStorage.length===0')
  # New isolated browser origin storage: restore the encrypted backup only (not real seeds).
  context.close()
  print(f'PASS {width}x{height}: wrong origin denied, actual encrypted key/create/backup/unlock, no load RPC, mocked balance and chain-bound signed test transfer, one broadcast/status, lock, no overflow/error')
 browser.close()
