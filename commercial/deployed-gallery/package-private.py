"""Generate private Worker module in a non-public isolated deployment workspace."""
import argparse, base64, hashlib, json
from pathlib import Path
p=argparse.ArgumentParser()
p.add_argument('zip',type=Path);p.add_argument('deployment',type=Path);a=p.parse_args()
target=a.deployment.resolve()
if not target.is_dir() or not (target/'starter.mjs').is_file() or not (target/'starter-private.mjs').is_file():raise SystemExit('Expected isolated commerce deployment root containing source stub')
if any((parent/'.git').exists() for parent in (target,*target.parents)):raise SystemExit('Refuse to generate paid payload inside any Git working tree')
b=a.zip.read_bytes()
if len(b)!=26389 or hashlib.sha256(b).hexdigest()!='835fde001e66134f0674d7495d7a82a7c0fd4ac459bff5c314dc06cfaa01a226':raise SystemExit('Unexpected ZIP contents')
f=target/'starter-private.mjs'
if f.is_symlink():raise SystemExit('Refuse symlink')
f.write_text('export default '+json.dumps(base64.b64encode(b).decode())+';\n',encoding='utf-8')
print('Exact ZIP verified and embedded in private Worker source. Do not copy to assets or public repo.')
