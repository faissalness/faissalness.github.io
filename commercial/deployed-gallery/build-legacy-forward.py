"""Keep old links usable; GitHub Pages is a compatibility entry, not FJ storefront."""
from pathlib import Path
import html, json, sys
ORIGIN = 'https://fj-studio-commerce.jimyass.workers.dev'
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
    url=ORIGIN+route
    code=json.dumps(url).replace('<','\\u003c')
    safe=html.escape(url,quote=True)
    page.write_text(f'''<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,follow"><link rel="canonical" href="{safe}"><title>FJ</title><script>location.replace({code}+location.search+location.hash)</script></head><body style="background:#080808;color:#eee;font:16px system-ui;display:grid;place-items:center;min-height:90vh"><main><a style="color:inherit" href="{safe}">Open FJ</a></main></body></html>''',encoding='utf-8')
    count+=1
assert count>=15
print(f'Legacy forwarding: {count} public HTML entries; Notes/PIP and legacy account recovery retained.')