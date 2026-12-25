"""Isolated browser UI with injected RPC mock; no network, wallet, or transaction."""
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
ROOT=Path(__file__).resolve().parents[1]
MOCK=r"""
window.mock={chain:'0x1',account:'0x'+'1'.repeat(40),calls:[],hooks:{},status:100};
window.ethereum={on:(e,f)=>mock.hooks[e]=f,removeListener:(e,f)=>{if(mock.hooks[e]===f)delete mock.hooks[e]},request:async({method,params})=>{
 mock.calls.push({method,params});
 switch(method){
 case 'eth_chainId':return mock.chain;
 case 'eth_requestAccounts':case 'eth_accounts':return [mock.account];
 case 'eth_getBalance':return '0xde0b6b3a7640000';
 case 'wallet_getCapabilities':return {'0xaa36a7':{}};
 case 'eth_getCode':return params[0]==='0x'+'3'.repeat(40)?'0x01':'0x';
 case 'eth_call':return '0x'+(params[0].data==='0x313ce567'?6n:1234567n).toString(16).padStart(64,'0');
 case 'eth_estimateGas':return '0x5208';
 case 'eth_gasPrice':return '0x3b9aca00';
 case 'wallet_sendCalls':return {id:'0x'+'a'.repeat(64)};
 case 'wallet_getCallsStatus':return {id:'0x'+'a'.repeat(64),chainId:mock.chain,status:mock.status,receipts:[{status:'0x1',transactionHash:'0x'+'b'.repeat(64)}]};
 default:throw Error('Forbidden mock RPC '+method);
 }
}};
"""
with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path=__import__('os').environ.get('FJ_CHROMIUM','/usr/bin/chromium'),headless=True,args=['--no-sandbox'])
 for width,height in [(320,720),(390,844),(1280,800)]:
  page=browser.new_page(viewport={'width':width,'height':height});errors=[];requests=[]
  page.on('pageerror',lambda err:errors.append(str(err)))
  page.add_init_script(MOCK)
  def route(r):
   from urllib.parse import urlparse
   u=urlparse(r.request.url)
   if u.netloc=='api.frankfurter.dev':
    import json, datetime
    assert u.path=='/v2/rate/eth/usd' and not u.query and r.request.method=='GET'
    requests.append('reference')
    r.fulfill(body=json.dumps({'date':datetime.datetime.now(datetime.timezone.utc).date().isoformat(),'base':'ETH','quote':'USD','rate':1541.4}),headers={'Content-Type':'application/json','Access-Control-Allow-Origin':'*'})
    return
   assert u.netloc=='wallet.test',u.netloc
   requests.append(u.path)
   path=u.path.lstrip('/')
   if path.endswith('/'):path+='index.html'
   f=ROOT/path
   if not f.is_file():r.fulfill(status=404,body='Not found');return
   types={'.html':'text/html','.mjs':'text/javascript','.css':'text/css','.svg':'image/svg+xml'}
   r.fulfill(body=f.read_bytes(),content_type=types.get(f.suffix,'text/plain'))
  page.route('**/*',route);page.goto('https://wallet.test/wallet/');page.wait_for_load_state('domcontentloaded')
  page.locator('.extension-tools > summary').click()
  assert page.locator('#review').is_disabled()
  assert page.evaluate('mock.calls.length')==0
  page.locator('#connect').click();expect(page.locator('#network')).to_have_text('Ethereum Mainnet')
  assert page.locator('#balance').inner_text()=='1';assert page.locator('#review').is_disabled()
  assert page.locator('#address-explorer').get_attribute('href').startswith('https://etherscan.io/address/')
  assert page.locator('.wallet-actions button').nth(0).is_disabled() and page.locator('.wallet-actions button').nth(1).is_disabled()
  page.locator('[data-wallet-action=savings]').click();assert page.locator('#send-panel').is_hidden()
  page.locator('#goal').fill('2');assert '50%' in page.locator('#goal-result').inner_text();assert page.locator('#goal-progress').is_visible()
  page.locator('[data-wallet-action=exchange]').click();assert page.locator('#savings-panel').is_hidden()
  page.locator('#estimate-balance').click();assert page.locator('#estimate-amount').input_value()=='1'
  assert 'reference' not in requests
  page.locator('#get-rate').click();expect(page.locator('#estimate-total')).to_have_text('1541.40 USD')
  assert requests.count('reference')==1 and 'Frankfurter' in page.locator('#rate-source').inner_text()
  page.locator('#exchange-panel details summary').click();page.locator('#manual-rate').fill('1000');page.locator('#use-rate').click();assert page.locator('#estimate-total').inner_text()=='1000.00 USD';assert 'Manual rate' in page.locator('#rate-source').inner_text()
  page.locator('[data-wallet-action=receive]').click();page.locator('summary').filter(has_text='View an ETH-compatible token').click();page.locator('#token-contract').fill('0x'+'3'*40);page.locator('#token-read').click()
  expect(page.locator('#token-status')).to_contain_text('1.234567 units')
  assert 'Unverified Ethereum Mainnet' in page.locator('#token-status').inner_text()
  page.locator('[data-wallet-action=send]').click()

  page.evaluate("mock.chain='0xaa36a7';mock.hooks.chainChanged(mock.chain)")
  assert page.locator('#review').is_disabled();page.locator('#refresh').click()
  expect(page.locator('#review')).to_be_enabled()
  page.locator('#recipient').fill('0x'+'2'*40);page.locator('#amount').fill('0.01');page.locator('#review').click()
  expect(page.locator('#review-panel')).to_be_visible()
  assert page.locator('#send').is_disabled();assert page.locator('#fee').inner_text()=='0.000021 test ETH';assert page.evaluate("mock.calls.filter(x=>x.method==='wallet_sendCalls').length")==0
  page.locator('#confirm').check();page.locator('#send').click();expect(page.locator('#pending')).to_be_visible()
  assert page.evaluate("mock.calls.filter(x=>x.method==='wallet_sendCalls').length")==1
  assert page.evaluate("mock.calls.find(x=>x.method==='wallet_sendCalls').params[0].chainId")=='0xaa36a7'
  assert page.locator('#review').is_disabled()
  page.locator('#check-status').click();expect(page.locator('#transfer-status')).to_contain_text('pending')
  page.evaluate("mock.status=200");page.locator('#check-status').click();expect(page.locator('#tx-explorer')).to_be_visible()
  assert page.locator('#tx-explorer').get_attribute('href').startswith('https://sepolia.etherscan.io/tx/')
  assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
  assert page.evaluate("Object.keys(localStorage).length===0 && Object.keys(sessionStorage).length===0")
  assert not errors,errors
  print(f'PASS {width}x{height}: no RPC/rate on load, Mainnet read-only, goal, reference/manual estimate, token read only, compact action tabs, explicit Sepolia mock transfer/status, no overflow/storage/errors')
  page.close()
 browser.close()
