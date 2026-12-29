"""Install verified Release PDFs into the generated Jekyll site."""
import hashlib
import json
import shutil
import sys
from pathlib import Path
from urllib.parse import unquote
from urllib.request import urlopen

manifest = json.loads(Path('_ops/release-pdfs.json').read_text('utf-8-sig'))
repo = 'AkoasmKuro/AkoasmKuro.github.io'
with urlopen(f'https://api.github.com/repos/{repo}/releases/tags/{manifest["tag"]}', timeout=30) as response:
    release = json.load(response)
assets = {asset.get('digest'): asset for asset in release['assets'] if asset['state'] == 'uploaded'}
site = Path(sys.argv[1]).resolve()
for entry in manifest['assets']:
    digest = entry['sha256']
    asset = assets['sha256:' + digest]
    destination = (site / unquote(entry['pdf'].lstrip('/'))).resolve()
    if not destination.is_relative_to(site / 'media') or destination.suffix != '.pdf':
        raise ValueError(f'Invalid PDF path: {entry["pdf"]}')
    destination.parent.mkdir(parents=True, exist_ok=True)
    with urlopen(asset['browser_download_url'], timeout=60) as response, destination.open('wb') as output:
        shutil.copyfileobj(response, output)
    with destination.open('rb') as pdf:
        if hashlib.file_digest(pdf, 'sha256').hexdigest() != digest:
            raise ValueError(f'Release PDF digest mismatch: {destination.name}')
