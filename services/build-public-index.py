#!/usr/bin/env python3
"""Build a licensed, standalone metadata snapshot from a local awesome-selfhosted-data checkout.

Run (no network is used by this script):
    python3 services/build-public-index.py /path/to/awesome-selfhosted-data
Upstream: https://github.com/awesome-selfhosted/awesome-selfhosted-data
Metadata adaptation: CC BY-SA 3.0; this is not a license change for FJ code.
"""
import argparse, json, pathlib, re, subprocess, shutil
from urllib.parse import urlsplit
import yaml

DEST = pathlib.Path(__file__).resolve().parent
REPO = "https://github.com/awesome-selfhosted/awesome-selfhosted-data"
CATEGORY_RULES = [
    ("communication", r"communication|groupware|conference|social networks|mailing lists|polls"),
    ("privacy", r"password managers|backup|archiving|remote access"),
    ("business", r"business|customer relationship|e-commerce|inventory|manufacturing|resource planning|human resources|money, budgeting|ticketing|community-supported"),
    ("language", r"localization"),
    ("learning", r"learning|e-books|integrated library|institutional repository|genealogy"),
    ("maps", r"maps|travel"),
    ("media", r"media streaming|media management|photo galleries|video surveillance"),
    ("documents", r"document management|office suites|pastebins|file transfer"),
    ("productivity", r"note-taking|knowledge management|task management|time tracking|calendar|booking|wikis|personal dashboards|bookmarks|feed readers"),
    ("web", r"content management|blogging|url shorteners|search engines"),
    ("development", r"software development|database management|automation|generative artificial intelligence"),
    ("data", r"analytics"),
    ("hosting", r"web servers|self-hosting|network utilities|proxy|dns|internet of things"),
    ("everyday", r"recipe|health and fitness|games|miscellaneous"),
]

def trusted_https(value):
    try:
        u = urlsplit(str(value or "").strip())
        # Public, ordinary HTTPS names only. Do not copy demo links, userinfo,
        # private IPs, localhost, unusual ports or ambiguous redirect schemes.
        host = u.hostname or ""
        if u.scheme != "https" or not host or "." not in host or u.username or u.password or u.port not in (None, 443):
            return None
        if host.endswith((".local", ".internal", ".invalid", ".test", ".localhost")) or re.fullmatch(r"[\d.]+", host):
            return None
        if any(c.isspace() or ord(c) < 32 for c in value) or "\\" in value:
            return None
        return u.geturl()
    except (ValueError, TypeError):
        return None

def main():
    args = argparse.ArgumentParser(description=__doc__)
    args.add_argument("upstream", type=pathlib.Path)
    folder = args.parse_args().upstream.resolve()
    commit = subprocess.check_output(["git", "-C", str(folder), "rev-parse", "HEAD"], text=True).strip()
    if not re.fullmatch(r"[a-f0-9]{40}", commit):
        raise SystemExit("Expected an exact upstream Git revision")
    snapshot_date = subprocess.check_output(["git", "-C", str(folder), "log", "-1", "--format=%cs"], text=True).strip()
    free = {item["identifier"]: item for item in yaml.safe_load((folder / "licenses.yml").read_text())}
    nonfree = {item["identifier"] for item in yaml.safe_load((folder / "licenses-nonfree.yml").read_text())}
    if set(free).intersection(nonfree):
        raise SystemExit("Upstream free/non-free license lists overlap")
    curated = json.loads((DEST / "web-index.json").read_text(encoding="utf-8"))["entries"]
    def name_key(value):
        return re.sub(r"[^a-z0-9]+", "", value.lower())
    curated_names = {name_key(item["title"]) for item in curated}
    curated_names.add("videolanclientvlc")  # VLC is already a curated download.
    curated_urls = {item["url"].rstrip("/") for item in curated}
    output, ids, urls = [], set(), set()
    for fp in sorted((folder / "software").glob("*.yml")):
        row = yaml.safe_load(fp.read_text())
        licenses = row.get("licenses") or []
        if not licenses or any(l not in free or l in nonfree for l in licenses) or row.get("archived") is True:
            continue
        source = trusted_https(row.get("source_code_url"))
        if source is None or source in urls:
            continue
        site = trusted_https(row.get("website_url")) or source
        tags = [str(x) for x in row.get("tags", [])]
        # Omit categories/content commonly associated with surveillance, abuse,
        # unauthorized content acquisition or regulated gambling. No demo links
        # are imported and no third-party service is ever invoked.
        if any(t in {"Video Surveillance", "File Transfer - Peer-to-peer Filesharing"} for t in tags):
            continue
        if re.search(r"\b(torrent|torrents|bittorrent|usenet|nzb|piracy|phishing|credential theft|password cracking|spyware|surveillance|pornography|adult media|gambling|casino|youtube|yt-dlp|youtube-dl|soundcloud import|location tracking|tracking devices)\b",
                     str(row.get("name", ""))+" "+str(row.get("description", "")), re.I):
            continue
        categories = []
        for tag in tags:
            cat = next((name for name, pattern in CATEGORY_RULES if re.search(pattern, tag, re.I)), "everyday")
            if cat not in categories:
                categories.append(cat)
        if not categories:
            categories = ["everyday"]
        ident = "self-" + fp.stem
        if ident in ids:
            continue
        title = str(row.get("name", "")).strip()
        if not title or name_key(title) in curated_names or site.rstrip("/") in curated_urls or source.rstrip("/") in curated_urls:
            # One entry per known service; a curated direct web tool/download
            # takes precedence over its separately listed upstream project.
            continue
        output.append({"id": ident, "title": title[:140], "url": site, "source": source, "kind": "software",
                       "categories": categories, "description": str(row.get("description", ""))[:360],
                       "tags": tags, "licenses": licenses,
                       "licenseUrls": {l: trusted_https(free[l].get("url")) for l in licenses if trusted_https(free[l].get("url"))}})
        ids.add(ident); urls.add(source)
    if not 100 <= len(output) <= 10000:
        raise SystemExit("Unexpected snapshot size")
    document = {"version":1,"snapshot":commit,"snapshotDate":snapshot_date,"source":REPO,
                "authors":f"{REPO}/blob/{commit}/AUTHORS","license":"CC BY-SA 3.0",
                "licenseUrl":f"{REPO}/blob/{commit}/LICENSE", "entries":output}
    (DEST / "selfhosted-index.json").write_text(json.dumps(document, ensure_ascii=False, separators=(",",":"))+"\n", encoding="utf-8")
    shutil.copyfile(folder / "LICENSE", DEST / "selfhosted-LICENSE.txt")
    print(f"Built {len(output)} eligible free-license software entries from {commit} ({snapshot_date})")
if __name__ == "__main__":
    main()
