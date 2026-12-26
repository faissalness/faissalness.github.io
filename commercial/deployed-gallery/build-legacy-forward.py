"""Keep old links usable; GitHub Pages is a compatibility entry, not FJ storefront."""
from pathlib import Path
import html, json, sys
ORIGIN = 'https://jimyass.com'
LEGACY = 'https://fj-studio-commerce.jimyass.workers.dev'
REDIRECT_JS = "/* Fixed-host compatibility navigation; never forward credentials or arbitrary redirect URLs. */\nconst current=new URL(location.href), live='https://jimyass.com', legacy='https://fj-studio-commerce.jimyass.workers.dev';\nconst path=typeof FJ_PATH==='string'?FJ_PATH:current.pathname;\nconst safePath=path.startsWith('/')&&!path.startsWith('//')&&!/[\\\\\\x00-\\x1f]/.test(path)?path:'/';\nconst protectedPath=/^\\/(?:vip-09|order|orders|starter-pack|sign-in|legacy-account|notes|pip|ground-zero)(?:[/.]|$)|^\\/studio\\/external\\/(?:oauth|callback)(?:\\/|$)/.test(safePath);\nconst recovery=safePath==='/'&&(current.searchParams.has('next')||current.hash==='#account-access');\nconst target=new URL((protectedPath||recovery?legacy:live)+safePath);\nconst allowed=new Set(['slot','lang','locale','page','tab','category','theme','filter','ref','utm_source','utm_medium','utm_campaign','utm_term','utm_content']);\nfor(const [k,v] of current.searchParams){if(allowed.has(k)&&/^[A-Za-z0-9 _.-]{1,120}$/.test(v)&&!target.searchParams.has(k))target.searchParams.append(k,v);}\n// Preserve only exact known local login return paths and provider session return fields on the old host.\nif(recovery){const n=current.searchParams.get('next');if(n&&/^\\/[a-z0-9][a-z0-9/_-]{0,100}\\/?$/.test(n)&&!n.includes('//'))target.searchParams.set('next',n);}\nif(protectedPath){for(const k of ['session_id','sessionId','order','order_id','rental','rentalId','success','cancelled']){const v=current.searchParams.get(k);if(v&&/^[A-Za-z0-9_-]{1,200}$/.test(v))target.searchParams.set(k,v);}}\nif(/^#[A-Za-z][A-Za-z0-9_-]{0,79}$/.test(current.hash))target.hash=current.hash;\nlocation.replace(target.href);\n"
root = Path(sys.argv[1]).resolve()
assert root.is_dir() and (root/'index.html').is_file() and (root/'notes/index.html').is_file()
# Preserve original, origin-local private Notes/PIP access and account sign-in for recovery.
# No user's browser storage is moved, copied, reset or read by the redirect build.
recovery = root/'legacy-account'
assert not recovery.exists()
recovery.mkdir()
original = (root/'index.html').read_text(encoding='utf-8')
original = original.replace('<head>', '<head><base href="/"><meta name="robots" content="noindex,nofollow"><style>.fj-hub{display:none!important}</style>', 1)
(recovery/'index.html').write_text(original, encoding='utf-8')
private = {'notes.html','notes/index.html','pip.html','pip/index.html'}
for relative in private:
    page = root/relative
    if page.is_file():
        data = page.read_text(encoding='utf-8').replace('href="/#account-access"', 'href="/legacy-account/#account-access"')
        page.write_text(data, encoding='utf-8')
# Museum's verified legacy forward already handles historical archive anchors and guest slot queries.
keep = private | {'legacy-account/index.html','museum/index.html'}
alias = {'meet.html':'/meet/','gods.html':'/gods/','qr.html':'/qr/','coin-toss.html':'/coin-toss-07/','ground-zero.html':'/ground-zero/'}
# These commercial/custody-free learning tools are hosted only on the canonical origin.
# Publish a compatibility entry, never wallet or contract code, on GitHub Pages.
for route in ('wallet','coin'):
    folder = root/route
    folder.mkdir(exist_ok=True)
    entry = folder/'index.html'
    if not entry.exists():
        entry.write_text('<!doctype html><title>FJ</title>',encoding='utf-8')
count=0
for page in root.rglob('*.html'):
    rel = page.relative_to(root).as_posix()
    if rel in keep:
        continue
    if rel in alias:
        route=alias[rel]
    elif rel=='index.html':
        route='/'
    elif rel.endswith('/index.html'):
        route='/'+rel.removesuffix('index.html')
    else:
        route='/'+rel
    assert route.startswith('/') and not route.startswith('//') and '..' not in route
    private_route=route.split('/')[1] in {'vip-09','order','orders','starter-pack','sign-in','legacy-account','notes','pip','ground-zero'} or route.startswith('/studio/external/')
    url=(LEGACY if private_route else ORIGIN)+route
    code=json.dumps(url).replace('<','\\u003c')
    safe=html.escape(url,quote=True)
    page.write_text(f'''<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,follow"><link rel="canonical" href="{safe}"><title>FJ</title><meta name="referrer" content="no-referrer"><script>const FJ_PATH={json.dumps(route)};{REDIRECT_JS}</script></head><body style="background:#080808;color:#eee;font:16px system-ui;display:grid;place-items:center;min-height:90vh"><main><a style="color:inherit" href="{safe}">Open FJ</a></main></body></html>''',encoding='utf-8')
    count+=1
assert count>=15
print(f'Legacy forwarding: {count} public HTML entries; Notes/PIP and legacy account recovery retained.')