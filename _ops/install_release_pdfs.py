"""Install verified Release PDFs into the generated Jekyll site."""
import hashlib
import json
import shutil
import subprocess
import sys
from pathlib import Path
from urllib.parse import quote, unquote
from urllib.request import urlopen

manifest = json.loads(Path('_ops/release-pdfs.json').read_text('utf-8-sig'))
repo = 'AkoasmKuro/AkoasmKuro.github.io'
download_base = f'https://github.com/{repo}/releases/download/{quote(manifest["tag"], safe="")}'
site = Path(sys.argv[1]).resolve()
for entry in manifest['assets']:
    digest = entry['sha256']
    asset_url = f'{download_base}/{quote(entry["asset"], safe="")}'
    destination = (site / unquote(entry['pdf'].lstrip('/'))).resolve()
    if not destination.is_relative_to(site / 'media') or destination.suffix != '.pdf':
        raise ValueError(f'Invalid PDF path: {entry["pdf"]}')
    destination.parent.mkdir(parents=True, exist_ok=True)
    with urlopen(asset_url, timeout=60) as response, destination.open('wb') as output:
        shutil.copyfileobj(response, output)
    with destination.open('rb') as pdf:
        if hashlib.file_digest(pdf, 'sha256').hexdigest() != digest:
            raise ValueError(f'Release PDF digest mismatch: {destination.name}')
    if entry.get('linearize'):
        subprocess.run(['qpdf', '--linearize', str(destination), str(destination.parent / 'reader.pdf')], check=True)
