const { test, expect } = require('@playwright/test');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');

test.describe.configure({ mode: 'serial' });
test.setTimeout(180_000);

const root = path.resolve(__dirname, '..');
const projectId = 'demo-fj-website-384fd';
const authBase = 'http://127.0.0.1:9099';
const accountsBase = `${authBase}/emulator/v1/projects/${projectId}/accounts`;
let staticServer;
async function localSDK(page) {
  // Optional offline-only mirror of the pinned SDK, shared by every Firebase module import.
  if (process.env.FJ_BROWSER_SDK_DIRECTORY) {
    await page.route('https://www.gstatic.com/firebasejs/10.14.1/**',route=>{
      const name = new URL(route.request().url()).pathname.split('/').pop();
      return route.fulfill({ contentType:'text/javascript', headers:{'Access-Control-Allow-Origin':'*'}, body:fs.readFileSync(path.join(process.env.FJ_BROWSER_SDK_DIRECTORY,name)) });
    });
    return;
  }
  if (!process.env.FJ_BROWSER_SDK) return;
  await page.route('https://www.gstatic.com/firebasejs/10.14.1/**',route=>{
    const url = new URL(route.request().url());
    const body = url.pathname.endsWith('/firebase-app.js')
      ? fs.readFileSync(process.env.FJ_BROWSER_SDK,'utf8')
      : "export * from './firebase-app.js';";
    return route.fulfill({contentType:'text/javascript',headers:{'Access-Control-Allow-Origin':'*'},body});
  });
}
let origin;

test.beforeAll(async () => {
  staticServer = http.createServer((request, response) => {
    const pathname = new URL(request.url, 'http://127.0.0.1').pathname;
    const routeAliases={'/meet/':'meet.html','/gods/':'gods.html','/ground-zero/':'ground-zero.html','/qr/':'qr.html'};
    const localPath = routeAliases[pathname] || (pathname === '/' ? 'index.html' : pathname === '/coin-toss-07/coin-toss.js'
      ? 'coin-toss.js'
      : pathname === '/pip/' || pathname === '/pip'
      ? 'pip.html'
      : pathname === '/notes/' || pathname === '/notes'
        ? 'notes.html'
          : pathname === '/coin-toss-07/' || pathname === '/coin-toss-07'
            ? 'coin-toss.html'
        : pathname.replace(/^\/(?:pip|notes)\//, '/').replace(/^\/+/, ''));
    const file = path.resolve(root, localPath);
    if (!file.startsWith(`${root}${path.sep}`) || !fs.existsSync(file) || !fs.statSync(file).isFile()) {
      response.writeHead(404).end();
      return;
    }
    const types = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml' };
    response.writeHead(200, {
      'Content-Type': types[path.extname(file)] || 'application/octet-stream',
      'Cache-Control': 'no-store'
    });
    // The local harness must never send credentials to production.
    if (localPath === 'firebase-config.js') {
      const source=fs.readFileSync(file,'utf8');
      if(!source.includes('const emulatorHost =')) return response.end("throw Error('Missing local Firebase configuration')");
      return response.end(source.replace('const emulatorHost = typeof location !== "undefined" && location.hostname === "127.0.0.1";','const emulatorHost = true;').replace('authDomain: "fj-website-384fd.firebaseapp.com"','authDomain: "localhost"'));
    }
    if (localPath === 'app.js') {
      const source = fs.readFileSync(file, 'utf8');
      if (!source.includes('db = getFirestore(app);')) return response.end("throw Error('Missing local emulator wiring')");
      return response.end(source.replace('import { getAuth,','import { connectAuthEmulator, getAuth,')
        .replace('import { getFirestore,','import { connectFirestoreEmulator, getFirestore,')
        .replace('db = getFirestore(app);', 'db = getFirestore(app); connectAuthEmulator(auth, "http://127.0.0.1:9099", {disableWarnings:true}); connectFirestoreEmulator(db, "127.0.0.1", 8080);'));
    }
    if (localPath.endsWith('.html') && pathname !== '/' && !pathname.endsWith('.html')) {
      const html=fs.readFileSync(file,'utf8');
      return response.end(html.includes('<base href=')?html:html.replace('<head>','<head><base href="/">'));
    }
    fs.createReadStream(file).pipe(response);
  });
  await new Promise(resolve => staticServer.listen(0, '127.0.0.1', resolve));
  origin = `http://127.0.0.1:${staticServer.address().port}`;
});

test.afterAll(async () => {
  if (staticServer) await new Promise(resolve => staticServer.close(resolve));
});

test('CoinToss renders, tosses cryptographically, persists session history, and applies share settings', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  await page.goto(`${origin}/coin-toss-07/?heads=YES&tails=NO&theme=currency&speed=0&sound=off&motion=on`);
  await expect(page.locator('#coin-toss-button')).toBeVisible();
  await expect(page.locator('#heads-label')).toHaveValue('YES');
  await expect(page.locator('#tails-label')).toHaveValue('NO');
  await expect(page.locator('button[data-theme=currency]')).toHaveAttribute('aria-pressed', 'true');
  await page.locator('#coin-toss-button').click();
  await expect(page.locator('#coin-result')).not.toHaveText('FLIPPING');
  const resultText = await page.locator('#coin-result').textContent();
  expect(['YES', 'NO']).toContain(resultText);
  await expect(page.locator('#coin-history-list li')).toHaveCount(1);
  await expect(page.locator('#coin-clear-history')).toBeVisible();
  await page.locator('#coin-clear-history').click();
  await expect(page.locator('#coin-history-list li')).toHaveCount(0);
  await page.locator('.coin-settings summary').click();
  await page.locator('button[data-theme=emoji]').click();
  await expect(page.locator('button[data-theme=emoji]')).toHaveAttribute('aria-pressed', 'true');
  await page.locator('#coin-share').click();
  await expect(page.locator('#coin-share-status')).not.toHaveText('');
  await context.close();
});

test('QR-tech renders and independently decodes its exact destination at desktop and mobile sizes', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await context.newPage();
  await page.goto(`${origin}/qr.html`);
  const image = page.locator('#qr-tech-image');
  await expect(image).toBeVisible();
  expect(await image.getAttribute('alt')).toBe('QR code linking to https://en.wikipedia.org/wiki/Alain_Tourret');
  expect(await page.locator('main').evaluate(element => element.children.length)).toBe(1);

  const pythonDecoder = "import os,sys,tempfile; from qr_decoder import decode_qr_image; f=tempfile.NamedTemporaryFile(suffix='.png',delete=False); f.write(sys.stdin.buffer.read()); f.close(); print(decode_qr_image(f.name,version=6,ec_level='M')); os.unlink(f.name)";
  for (const viewport of [{ width: 1280, height: 900 }, { width: 390, height: 844 }, { width: 320, height: 640 }]) {
    await page.setViewportSize(viewport);
    const bounds = await image.boundingBox();
    expect(bounds).not.toBeNull();
    expect(Math.abs(bounds.width - bounds.height)).toBeLessThan(1);
    expect(bounds.width).toBeGreaterThan(200);
    const renderedPng = await image.screenshot();
    const decoded = execFileSync('python', ['-c', pythonDecoder], { input: renderedPng }).toString().trim();
    expect(decoded).toBe('https://en.wikipedia.org/wiki/Alain_Tourret');
  }
  await context.close();
});

test('Signed-out frequency routes stay readable, responsive and private', async ({ browser }) => {
  for (const width of [320,390,1280]) {
    const page = await browser.newPage({ viewport: { width, height: 844 } });
    await localSDK(page);
    await page.route('https://fj-api.jimyass.workers.dev/**', route=>route.abort());
    for (const [route,gate,restricted] of [
      ['/notes/','#notes-access','#notes-app'], ['/pip/','#pip-auth','#pip-notes'],
      ['/meet/','#frequency-access','#protected-content'], ['/gods/','#frequency-access','#protected-content'],
      ['/ground-zero/','#gz-access','.gz-page']
    ]) {
      await page.goto(origin+route);
      await expect(page).toHaveURL(origin+route);
      await expect(page.locator(gate)).toBeVisible();
      await expect(page.locator(restricted)).toBeHidden();
      const bounds=await page.evaluate(()=>({w:document.documentElement.scrollWidth,v:innerWidth}));
      expect(bounds.w).toBeLessThanOrEqual(bounds.v+1);
      if (route==='/notes/') await expect(page.locator('#notes-owner-password')).toBeVisible();
    }
    await page.close();
  }
});

test('Verified owner signs in on independent devices using the existing Firebase password; other accounts stay locked', async ({ browser }) => {
  // Emulator-only admin creation. No real account or data is touched.
  const ownerEmail = 'synthetic-owner@example.test', password = 'SyntheticOwnerPass123!';
  const fixture = await fetch(authBase+'/identitytoolkit.googleapis.com/v1/projects/'+projectId+'/accounts', {
    method:'POST', headers:{Authorization:'Bearer owner','Content-Type':'application/json'},
    body:JSON.stringify({localId:'hDbzbNTC7pOuU2UFCjFksopbgaG3',email:ownerEmail,password,emailVerified:true})
  });
  expect(fixture.ok).toBeTruthy();
  const ordinaryEmail='synthetic-ordinary@example.test';
  const ordinary = await fetch(authBase+'/identitytoolkit.googleapis.com/v1/projects/'+projectId+'/accounts', {
    method:'POST', headers:{Authorization:'Bearer owner','Content-Type':'application/json'},
    body:JSON.stringify({localId:'synthetic-ordinary',email:ordinaryEmail,password,emailVerified:true})
  });
  expect(ordinary.ok).toBeTruthy();
  async function newPage(width) {
    const p=await browser.newPage({viewport:{width,height:844}});
    await localSDK(p);
    await p.route('https://fj-api.jimyass.workers.dev/**',r=>r.abort());
    await p.goto(origin+'/notes/');
    await expect(p.locator('#notes-access-status')).toContainText('Enter your FJ account password');
    return p;
  }
  async function attempt(p,email,pass) {
    await p.locator('#notes-owner-email').fill(email);
    await p.locator('#notes-owner-password').fill(pass);
    await p.locator('#notes-owner-signin button').click();
  }
  const phone=await newPage(390);
  await attempt(phone,ownerEmail,'wrong-password');
  await expect(phone.locator('#notes-access-status')).toContainText('Could not sign in');
  await expect(phone.locator('#notes-app')).toBeHidden();
  await attempt(phone,ordinaryEmail,password);
  await expect(phone.locator('#notes-access-status')).toContainText('Owner access only');
  await expect(phone.locator('#notes-app')).toBeHidden();
  await attempt(phone,ownerEmail,password);
  await expect(phone.locator('#notes-app')).toBeVisible();
  await expect(phone.locator('#notes-access')).toBeHidden();
  const desktop=await newPage(1280);
  await attempt(desktop,ownerEmail,password);
  await expect(desktop.locator('#notes-app')).toBeVisible();
  await expect(desktop.locator('#notes-access')).toBeHidden();
  await desktop.reload();
  await expect(desktop.locator('#notes-app')).toBeVisible();
  await desktop.goto(origin+'/meet/');
  await expect(desktop.locator('#protected-content')).toBeVisible();
  await desktop.goto(origin+'/gods/');
  await expect(desktop.locator('#protected-content')).toBeVisible();
  await phone.close();
  await desktop.close();
});

async function actionCode(email,type) {
  const response = await fetch(authBase+'/emulator/v1/projects/'+projectId+'/oobCodes');
  expect(response.ok).toBeTruthy();
  const data = await response.json();
  return data.oobCodes?.find(item=>item.email===email && item.requestType===type)?.oobCode;
}
async function signIn(page,email,password) {
  await page.locator('#sign-in-email').fill(email);
  await page.locator('#sign-in-password').fill(password);
  await page.locator('#sign-in-form button').click();
}
test('three independent shared accounts verify, require approval, persist, use PIP and reset passwords', async ({ browser, browserName }) => {
  const suffix = Date.now();
  const accounts = Array.from({ length: 3 }, (_, index) => ({
    email: `browser-${suffix}-${index + 1}fj@example.test`,
    password: `BrowserPass${index + 1}!`,
    name: `Browser User ${index + 1}`
  }));
  const uids = new Set();
  const pageErrors = [];
  const browserErrors = [];

  try {
    for (const [accountIndex, account] of accounts.entries()) {
      const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
      const page = await context.newPage();
      await localSDK(page);
      let storedPhoto = null;
      page.on('pageerror', error => pageErrors.push(error.message));
      page.on('console', message => { if (message.type() === 'error') browserErrors.push(message.text()); });
      await page.route('https://fj-api.jimyass.workers.dev/api/**', async route => {
        const request = route.request();
        const pathName = new URL(request.url()).pathname;
        const headers = {
          'Access-Control-Allow-Origin': origin,
          'Access-Control-Allow-Headers': 'Content-Type, Authorization',
          'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
          'Access-Control-Max-Age': '600',
          'Cache-Control': 'no-store'
        };
        if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers });
        if (/^\/api\/profiles\/[^/]+\/photo$/.test(pathName)) {
          if (request.method() === 'GET') {
            return storedPhoto
              ? route.fulfill({ status: 200, headers: { ...headers, 'Content-Type': 'image/png' }, body: storedPhoto })
              : route.fulfill({ status: 404, headers });
          }
          if (request.method() === 'POST') {
            storedPhoto = await request.postDataBuffer();
            expect(storedPhoto?.length).toBe(76);
            expect(storedPhoto.subarray(0,8).toString("hex")).toBe("89504e470d0a1a0a");
            return route.fulfill({ status: 200, headers: { ...headers, 'Content-Type': 'application/json' }, body: '{"success":true}' });
          }
          if (request.method() === 'DELETE') {
            storedPhoto = null;
            return route.fulfill({ status: 204, headers });
          }
        }
        const body = pathName.endsWith('/invitations') ? { invitations: [] }
          : pathName.endsWith('/pals') ? { pals: [] }
            : { success: true, status: 'active', pipStatus: 'active', notesStatus: 'active' };
        return route.fulfill({ status: 200, headers: { ...headers, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      });

      await page.goto(origin+'/');
      await expect(page.locator('#human-answer')).toBeVisible();
      const digits = (await page.locator('#human-question').innerText()).match(/\d+/g).map(Number);
      await page.locator('#human-answer').fill(String(digits[0]+digits[1]));
      await page.locator('#human-answer').press('Enter');
      await page.locator('.request-card .fj-auth-option summary').first().click();
      await page.locator('#request-email').fill(account.email);
      await page.locator('#request-password').fill(account.password);
      await page.locator('#request-form button').click();
      await expect(page.locator('#status')).toContainText('Request submitted', {timeout:15000});
      await signIn(page, account.email,account.password);
      await expect(page.locator('#status')).toContainText('Please verify your email');
      const code=await actionCode(account.email,'VERIFY_EMAIL');
      expect(code).toBeTruthy();
      await page.evaluate(async code=>{
        const {applyActionCode,getAuth}=await import('https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js');
        await applyActionCode(getAuth(),code);
      },code);
      await signIn(page, account.email,account.password);
      await expect(page.locator('#status')).toContainText('waiting for approval');
      await expect(page.locator('#private-home')).toBeHidden();
      const emulator = await fetch(authBase+'/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=fake-api-key',{
        method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:account.email,password:account.password,returnSecureToken:true})
      });
      const {localId}=await emulator.json();
      expect(localId).toBeTruthy();
      // Approve only this synthetic profile on the loopback Firestore emulator.
      const approved = await fetch('http://127.0.0.1:8080/v1/projects/'+projectId+'/databases/(default)/documents/users/'+localId+'?updateMask.fieldPaths=approved',{
        method:'PATCH',headers:{Authorization:'Bearer owner','Content-Type':'application/json'},body:JSON.stringify({fields:{approved:{booleanValue:true}}})
      });
      expect(approved.ok).toBeTruthy();
      await signIn(page, account.email,'WrongPassword!');
      await expect(page.locator('#status')).toContainText('Sign-in failed');
      await signIn(page, account.email,account.password);
      await expect(page.locator('#private-home')).toBeVisible();
      await page.goto(origin+'/pip/');
      await expect(page.locator('#pip-notes')).toBeVisible();

      const persistedUid = await page.evaluate(async () => {
        const { getApps } = await import('https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js');
        const { getAuth } = await import('https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js');
        return getAuth(getApps()[0]).currentUser.uid;
      });
      expect(persistedUid).toEqual(localId);
      expect(uids.has(persistedUid)).toBeFalsy();
      uids.add(persistedUid);

      if (uids.size === 1) {
        await page.locator('[data-pip-view="pals"]').click();
        await page.locator('.pip-profile-photo-panel summary').click();
        await expect(page.locator('#pip-profile-photo')).toBeVisible();
        const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAE0lEQVR4nGP8//8/AwMDEwMYAAAkBgMBXaJOiAAAAABJRU5ErkJggg==', 'base64');
        await page.locator('#pip-profile-photo').setInputFiles({
          name: 'avatar.png',
          mimeType: 'image/png',
          buffer: png
        });
        await expect(page.locator('#pip-profile-photo-status')).toHaveText('Preview ready. Save to publish your photo.');
        await expect(page.locator('#pip-save-profile-photo')).toBeEnabled();
        await page.locator('#pip-save-profile-photo').click();
        await expect(page.locator('#pip-profile-photo-status')).toHaveText('Profile photo saved.');
        await expect(page.locator('#pip-own-avatar img:not([hidden])')).toBeVisible();

        await page.reload();
        await expect(page.locator('#pip-notes')).toBeVisible();
        await page.locator('[data-pip-view="pals"]').click();
        await page.locator('.pip-profile-photo-panel summary').click();
        await expect(page.locator('#pip-own-avatar img:not([hidden])')).toBeVisible();
        await page.locator('#pip-remove-profile-photo').click();
        await expect(page.locator('#pip-profile-photo-status')).toHaveText('Profile photo removed.');
        await expect(page.locator('#pip-own-avatar .pip-avatar-fallback')).toBeVisible();
      }

      await page.reload();
      await expect(page.locator('#pip-notes')).toBeVisible();
      await page.locator('#pip-sign-out').click();
      await expect(page.locator('#pip-auth')).toBeVisible();
      await expect(page.locator('#pip-notes')).toBeHidden();
      await page.locator('#pip-auth a').click();
      await expect(page).toHaveURL(origin+'/#account-access');
      await expect(page.locator('#sign-in-form')).toBeVisible();
      await expect(page.locator('#private-home')).toBeHidden();
      await page.locator('#forgot-password-link').click();
      await page.locator('#reset-email').fill(account.email);
      await page.locator('#reset-form button').click();
      await expect(page.locator('#status')).toContainText('accepted the request');
      const resetCode = await actionCode(account.email,'PASSWORD_RESET');
      expect(resetCode).toBeTruthy();
      const previousPassword = account.password;
      account.password = `ResetBrowserPass${uids.size}!`;
      const resetEmail = await page.evaluate(async ({ code, password }) => {
        const { getApps } = await import('https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js');
        const { confirmPasswordReset, getAuth, verifyPasswordResetCode } = await import('https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js');
        const auth = getAuth(getApps()[0]);
        const email = await verifyPasswordResetCode(auth, code);
        await confirmPasswordReset(auth, code, password);
        return email;
      }, { code: resetCode, password: account.password });
      expect(resetEmail).toBe(account.email);
      await signIn(page,account.email,previousPassword);
      await expect(page.locator('#status')).toContainText('Sign-in failed');
      await signIn(page,account.email.toUpperCase(),account.password);
      await expect(page.locator('#private-home')).toBeVisible();
      await page.goto(origin+'/pip/');
      await expect(page.locator('#pip-notes')).toBeVisible();
      await context.close();
    }

    expect(uids.size).toBe(3);
    // WebKit can report a rejected loopback-only Firestore Listen connection while
    // tearing down the synthetic emulator tab. Keep every other application error
    // fatal; the explicit sign-in, persistence and avatar assertions above still run.
    const emulatorOnly=error=>browserName==='webkit'&&/^\/127\.0\.0\.1:8080\/google\.firestore\.v1\.Firestore\/Listen\/channel\?.+ due to access control checks\.$/.test(error);
    const loopbackWarnings=pageErrors.filter(emulatorOnly).length;
    if(loopbackWarnings)console.log(`WebKit loopback emulator Listen warnings: ${loopbackWarnings}`);
    expect(pageErrors.filter(error=>!emulatorOnly(error))).toEqual([]);
  } finally {
    await fetch(accountsBase, { method: 'DELETE' }).catch(() => {});
  }
});
