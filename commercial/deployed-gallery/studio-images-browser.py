from pathlib import Path
from playwright.sync_api import sync_playwright
import sys
ROOT=Path(__file__).parent
module=ROOT/'asset-overrides/studio/hosted-view.mjs'
with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path=sys.argv[1],headless=True,args=['--no-sandbox'])
 for width,height in [(320,780),(390,844),(1280,800)]:
  c=browser.new_context(viewport={'width':width,'height':height});p=c.new_page();errors=[]
  p.on('pageerror',lambda e:errors.append(str(e)))
  def route(r):
   if r.request.url=='https://test.invalid/':return r.fulfill(content_type='text/html',body='<html><body></body></html>')
   if r.request.url=='https://test.invalid/hosted-view.mjs':return r.fulfill(content_type='application/javascript',body=module.read_bytes())
   return r.abort()
  p.route('**/*',route);p.goto('https://test.invalid/')
  output=p.evaluate("""async()=>{
    const m=await import('/hosted-view.mjs');
    const canvas=document.createElement('canvas');canvas.width=640;canvas.height=360;
    const ctx=canvas.getContext('2d');const grad=ctx.createLinearGradient(0,0,640,360);grad.addColorStop(0,'#2c9');grad.addColorStop(1,'#359');ctx.fillStyle=grad;ctx.fillRect(0,0,640,360);
    const photo=canvas.toDataURL('image/jpeg',.65);
    const webp=canvas.toDataURL('image/webp',.65);canvas.width=80;canvas.height=80;ctx.fillStyle='#fe8';ctx.fillRect(0,0,80,80);const png=canvas.toDataURL('image/png');
    if(!['photo','logo'].every(x=>m.STUDIO_IMAGE_LIMITS[x]))throw Error('Missing limits');
    const checks=[m.studioImage(photo,'photo')===photo,m.studioImage(png,'photo')===png,m.studioImage(webp,'photo')===webp];
    canvas.width=180;canvas.height=180;ctx.fillStyle='#fe8';ctx.fillRect(0,0,180,180);const logo=canvas.toDataURL('image/png');
    checks.push(m.studioImage(logo,'logo')===logo);if(checks.some(x=>!x))throw Error('Canvas raster rejected '+JSON.stringify(checks));
    const project={name:'Test Cafe',industry:'personal',tagline:'Fresh coffee',description:'Original text',language:'en',theme:'orbit',blocks:[],contact:'',phone:'',whatsapp:'',hours:'',location:'',currency:'',action:'',photo,logo,botName:'Mira'};
    const iframe=document.createElement('iframe');iframe.style='display:block;width:100%;height:1000px;border:0';document.body.style='margin:0';document.body.append(iframe);iframe.srcdoc=m.render(project,'test-cafe');
    return await new Promise(resolve=>{iframe.onload=()=>{const doc=iframe.contentDocument;const imgs=[...doc.querySelectorAll('img')];const done=()=>resolve({checks,natural:imgs.map(i=>[i.naturalWidth,i.naturalHeight]),intrinsic:imgs.map(i=>[i.width,i.height]),text:doc.body.innerText,overflow:doc.documentElement.scrollWidth>iframe.clientWidth});Promise.all(imgs.map(i=>i.decode())).then(done,done)}});
  }""")
  assert output['natural']==[[180,180],[640,360]],output
  assert not output['overflow'],output
  assert 'No payment, login' not in output['text'] and 'User-generated website' not in output['text'] and 'personal' not in output['text'],output
  assert not errors,errors
  print(f'PASS {width}x{height}: browser Canvas JPEG, PNG, WebP accepted; intrinsic dimensions, CSP image decode, no overflow or injected text')
  c.close()
 browser.close()
