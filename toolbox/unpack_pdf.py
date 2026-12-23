"""Extract only pinned PDF.js 5.6.205 font, color and character map resources."""
from pathlib import Path
from zipfile import ZipFile
from hashlib import sha256
import re
import sys

source = Path(__file__).parent / "vendor" / "pdf-resources.zip"
if sha256(source.read_bytes()).hexdigest() != "5f2a8fbb685d506672ae0aabca33bba7ea4ca13a327a99346c5ef649ad97fc97":
    raise ValueError("Unexpected PDF.js resources")
target = Path(sys.argv[1]) if len(sys.argv)>1 else source.parent
with ZipFile(source) as bundle:
    for name in bundle.namelist():
        if not re.fullmatch(r"(?:cmaps/(?:LICENSE|[\w-]+\.bcmap)|standard_fonts/(?:LICENSE_(?:FOXIT|LIBERATION)|[\w-]+\.(?:pfb|ttf))|iccs/(?:LICENSE|[\w-]+\.icc))", name):
            raise ValueError(f"Unapproved resource {name}")
        bundle.extract(name, target)
