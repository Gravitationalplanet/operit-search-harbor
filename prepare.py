"""Fetch and verify only the pinned Operit 2 TypeScript declarations."""
from concurrent.futures import ThreadPoolExecutor
import hashlib
import json
from pathlib import Path
import re
import time
from urllib.request import urlopen

ROOT = Path(__file__).resolve().parent
LOCK = json.loads((ROOT / 'sdk.lock.json').read_text(encoding='utf-8'))
TARGET = ROOT / 'types'


def digest(data):
    return hashlib.sha256(data).hexdigest()


def fetch(item):
    name, expected = item
    if not re.fullmatch(r'[a-z0-9_.-]+\.d\.ts', name):
        raise ValueError(name)
    path = TARGET / name
    if path.is_symlink():
        raise ValueError(f'Unexpected link: {path}')
    if path.is_file() and digest(path.read_bytes()) == expected:
        return
    url = (f"https://raw.githubusercontent.com/AAswordman/Operit2/{LOCK['commit']}/"
           f'plugins/types/v201/{name}')
    for attempt in range(4):
        try:
            with urlopen(url, timeout=25) as response:
                data = response.read()
            if digest(data) != expected:
                raise ValueError(f'SHA-256 mismatch: {name}')
            path.write_bytes(data)
            return
        except OSError:
            if attempt == 3:
                raise
            time.sleep(2 ** attempt)


if __name__ == '__main__':
    if TARGET.is_symlink() or not re.fullmatch('[0-9a-f]{40}', LOCK['commit']):
        raise ValueError('Unexpected SDK directory or commit')
    TARGET.mkdir(exist_ok=True)
    extra = {path.name for path in TARGET.glob('*.d.ts')} - set(LOCK['files'])
    if extra:
        raise ValueError(f'Unexpected declarations: {sorted(extra)}')
    with ThreadPoolExecutor(max_workers=5) as pool:
        list(pool.map(fetch, LOCK['files'].items()))
    print(f"Verified {len(LOCK['files'])} Operit declarations at {LOCK['commit']}")
