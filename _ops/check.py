"""Read-only preflight for the publishable repository tree. Requires Python 3.11+."""
import json
import re
from datetime import date
from pathlib import Path
from urllib.parse import unquote

root = Path(__file__).resolve().parents[1]
seen = set()
referenced = set()
release_manifest = root / "_ops/release-pdfs.json"
release_pdfs = set()
if release_manifest.is_file():
    for entry in json.loads(release_manifest.read_text("utf-8-sig"))["assets"]:
        link = entry["pdf"]
        if not re.fullmatch(r"/media/[a-z0-9-]+/[^/]+\.pdf", link) or not re.fullmatch(r"[a-f0-9]{64}", entry["sha256"]):
            raise SystemExit(f"Invalid Release PDF entry: {link}")
        release_pdfs.add(link)
for name in ("index.html","app.js","style.css","mark.svg","plates.js","catalog.json","_config.yml","404.html"):
    if not (root/name).is_file():
        raise SystemExit(f"Missing website component: {name}")
for p in (root/"_materials").rglob("*.md"):
    try:
        start, header, body = p.read_text("utf-8").split("---\n",2)
        if start or p.is_symlink():
            raise ValueError("Invalid file or header")
        meta = {}
        for line in header.splitlines():
            key,value=line.split(":",1)
            if key in meta:
                raise ValueError("Duplicate field: "+key)
            meta[key]=json.loads(value)
        uid=meta["uid"]
        if not re.fullmatch(r"[a-z0-9][a-z0-9-]{0,70}",uid) or uid!=p.stem or uid in seen:
            raise ValueError("Invalid or duplicate ID")
        seen.add(uid)
        if meta["status"]!="published" or meta["kind"] not in ("note","textbook") or meta["area"] not in ("math","electives"):
            raise ValueError("Unknown publication status, type or collection")
        if not meta["title"].strip() or not meta["course"].strip() or meta["lang"] not in ("zh-CN","en"):
            raise ValueError("Missing title, course or language")
        for key in ("library_group", "library_group_zh", "library_section", "library_section_zh"):
            if key in meta:
                value = meta[key]
                if not isinstance(value, str) or value != value.strip() or any(c in value for c in "\r\n") or len(value.splitlines()) > 1:
                    raise ValueError(f"{key} must be single-line text without surrounding whitespace")
        if date.fromisoformat(meta.get("revised_on",meta["published_on"]))<date.fromisoformat(meta["published_on"]):
            raise ValueError("Invalid dates")
        if not body.strip() and not meta.get("pdf"):
            raise ValueError("Empty material")
        assets=re.findall(r"!\[[^\]]*\]\(([^)]+)\)",body)
        if meta.get("pdf") and meta["pdf"] not in release_pdfs:
            assets.append(meta["pdf"])
        for link in assets:
            link = unquote(link)
            if not re.fullmatch(r"/media/"+uid+r"/(?:[a-f0-9]{16}\.webp|[A-Za-z0-9][A-Za-z0-9 ,_-]*\.pdf)",link):
                raise ValueError("Invalid asset path: "+link)
            asset=root/link.lstrip("/")
            if not asset.is_file() or asset.is_symlink():
                raise ValueError("Missing asset: "+link)
            referenced.add(asset)
    except (ValueError,KeyError,TypeError,AttributeError) as e:
        raise SystemExit(f"{p.name}: {e}")
print(f"Verified {len(seen)} materials and {len(referenced)} referenced assets.")
