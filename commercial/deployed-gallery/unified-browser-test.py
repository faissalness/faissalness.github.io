from pathlib import Path
import json,mimetypes,sys
from urllib.parse import urlparse,parse_qs,urlencode
from playwright.sync_api import sync_playwright
assets=Path(sys.argv[1]);host='https://fj-studio-commerce.jimyass.workers.dev';chrome=sys.argv[2]
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=chrome,headless=True,args=['--no-sandbox'])
 for width,height in [(390,844),(1280,800)]:
  c=b.new_context(viewport={'width':width,'height':height});p=c.new_page();p.set_default_timeout(10000);errors=[];dialogs=[];network=[]
  p.on('pageerror',lambda e:errors.append(str(e)));p.on('dialog',lambda d:(dialogs.append(d.type),d.dismiss()))
  def handle(r):
   u=urlparse(r.request.url);path=u.path
   def js(s):r.fulfill(content_type='application/javascript',body=s)
   def j(s):r.fulfill(content_type='application/json',body=json.dumps(s))
   if u.hostname=='www.gstatic.com':
    if 'firebase-app' in path:return js('export const getApps=()=>[],getApp=()=>({}),initializeApp=x=>x;')
    if 'firebase-auth' in path:return js("export const getAuth=()=>({});export const onAuthStateChanged=(a,cb)=>{queueMicrotask(()=>cb(null))};export const signInWithEmailAndPassword=async()=>({user:{emailVerified:true}});export const createUserWithEmailAndPassword=signInWithEmailAndPassword,sendPasswordResetEmail=async()=>{},signOut=async()=>{},sendEmailVerification=async()=>{};")
    if 'firebase-firestore' in path:return js("export const getFirestore=()=>({}),doc=()=>({}),setDoc=async()=>{},getDoc=async()=>({exists:()=>false}),collection=()=>({}),query=()=>({}),orderBy=()=>({}),onSnapshot=()=>()=>{},serverTimestamp=()=>0,updateDoc=async()=>{};")
   if u.hostname=='fj-api.jimyass.workers.dev' or path.startswith('/api/'):return j({'count':0})
   if not r.request.url.startswith(host+'/'):return r.abort()
   if path.startswith('/owner-content/'):return j({'item':None})
   if path=='/' and 'next' in parse_qs(u.query):return r.fulfill(status=302,headers={'Location':host+'/sign-in/?'+urlencode({'next':parse_qs(u.query)['next'][0]})})
   if path=='/starter/status':return j({'ready':False,'order':None,'terms':None,'isOwner':False})
   if r.request.method!='GET':network.append(path);return r.abort()
   rel=path.lstrip('/')+('index.html' if path.endswith('/') else '');f=assets/rel
   if not f.is_file():return r.fulfill(status=404,body='Not found')
   typ='application/javascript' if f.suffix in ('.js','.mjs') else mimetypes.guess_type(f)[0] or 'application/octet-stream'
   return r.fulfill(content_type=typ,body=f.read_bytes())
  p.route('**/*',handle);p.goto(host+'/');p.locator('#hub-title').wait_for();p.locator('.fj-bar').wait_for();assert p.get_by_role('link',name='FJ home').get_attribute('href')=='/'
  assert p.evaluate('document.documentElement.scrollWidth<=innerWidth+2')
  p.goto(host+'/sign-in/?next=%2Fstarter-pack%2F');p.locator('#buyer').wait_for();assert '/sign-in/' in p.url
  p.locator('#login').wait_for();assert p.locator('#buyer-register').get_attribute('href')=='/#account-access'
  p.fill('#email','synthetic@example.invalid');p.fill('#password','synthetic-only');p.click('#login button');p.wait_for_url(host+'/starter-pack/');assert p.locator('h1').is_visible()
  assert not network,network;assert not dialogs,dialogs;assert not errors,errors
  print(f'PASS {width}x{height}: packaged Home, unified shell, dedicated buyer link, local signup, synthetic sign-in returns product; no native dialogs/errors/overflow')
  c.close()
 b.close()
