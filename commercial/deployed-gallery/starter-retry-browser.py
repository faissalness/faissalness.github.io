from pathlib import Path
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright,expect
import os,json
root=Path(__file__).parent
host="https://fj-studio-commerce.jimyass.workers.dev"
old="11111111-2222-4333-8444-555555555555"
new="22222222-3333-4444-8555-666666666666"
with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH",r"C:\Program Files\Google\Chrome\Application\chrome.exe"),headless=True,args=["--no-sandbox"])
 for width,height in [(320,720),(390,844),(1280,800)]:
  p=browser.new_page(viewport={"width":width,"height":height});calls=[];errors=[];state={"mode":"expired"}
  p.on("pageerror",lambda e: errors.append(str(e)))
  def route(r):
   u=urlparse(r.request.url)
   if u.netloc=="www.gstatic.com":
    if u.path.endswith("firebase-app.js"):return r.fulfill(content_type="text/javascript",body="export function initializeApp(){return {}}; export function getApps(){return []};export function getApp(){return {}}")
    if u.path.endswith("firebase-auth.js"):return r.fulfill(content_type="text/javascript",body="export function getAuth(){return {}};export function onAuthStateChanged(a,cb){cb({uid:'synthetic',emailVerified:true,getIdToken:async()=> 'mock-token'})}")
   if u.netloc=="checkout.stripe.com":
    calls.append("redirect");return r.fulfill(content_type="text/html",body="<h1>Mock checkout. No payment.</h1>")
   assert u.netloc==urlparse(host).netloc,u.netloc
   if u.path=="/firebase-config.js":return r.fulfill(content_type="text/javascript",body="export const firebaseConfig={}")
   if u.path=="/starter/status":
    order={"id":old,"status":"expired","retryAllowed":True,"checkoutUrl":None} if state["mode"]=="expired" else {"id":new,"status":"pending","resumeAllowed":True,"checkoutUrl":None}
    return r.fulfill(json={"ready":True,"terms":{"version":"fixture-terms","text":"Synthetic terms only."},"order":order,"isOwner":False})
   if u.path=="/starter/checkout":
    calls.append(r.request.post_data_json);return r.fulfill(json={"order":{"id":new,"status":"pending","checkoutUrl":"https://checkout.stripe.com/c/pay/cs_live_fixture123456789"}})
   if u.path=="/starter/order":return r.fulfill(json={"order":{"id":old,"status":"expired","retryAllowed":True}})
   if u.path=="/starter-pack/":return r.fulfill(content_type="text/html",body=(root/"asset-overrides/starter-pack/index.html").read_bytes())
   if u.path=="/starter-pack/starter.mjs":return r.fulfill(content_type="text/javascript",body=(root/"asset-overrides/starter-pack/starter.mjs").read_bytes())
   if u.path.endswith(".mjs"):return r.fulfill(content_type="text/javascript",body="")
   return r.fulfill(status=404,body="not found")
  p.route("**/*",route);p.goto(host+"/starter-pack/")
  expect(p.locator("#checkout")).to_have_text("New checkout");expect(p.locator("#checkout")).to_be_disabled();assert not calls
  expect(p.locator("#status")).to_contain_text("Previous checkout expired")
  p.locator("#refresh").click();expect(p.locator("#checkout")).to_be_disabled();assert not calls
  p.locator("#consent").check();p.locator("#checkout").click();expect(p.get_by_text("Mock checkout. No payment.")).to_be_visible()
  assert calls==[{"accepted":True,"termsVersion":"fixture-terms","retryOrderId":old},"redirect"],calls
  assert errors==[],errors
  print(f"PASS {width}x{height}: browser expired retry requires explicit consent/click; one exact request and mock redirect")
  p.close()
 browser.close()
