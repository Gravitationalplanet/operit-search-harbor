"""Build Search Harbor and optionally check the reference package."""
import argparse
import hashlib
import json
from pathlib import Path
import subprocess
import sys

ROOT = Path(__file__).resolve().parent
PLUGIN = ROOT / 'search_harbor'


def build(verify):
    if not __debug__:
        raise SystemExit('Run without Python optimization so checks stay enabled.')
    subprocess.run([sys.executable, '-B', 'prepare.py'], cwd=ROOT, check=True)
    subprocess.run([sys.executable, '-B', 'build.py'], cwd=PLUGIN, check=True)
    manifest = json.loads((PLUGIN / 'manifest.json').read_text(encoding='utf-8'))
    package = ROOT / 'artifacts' / f"search_harbor-{manifest['version']}.toolpkg"
    actual = hashlib.sha256(package.read_bytes()).hexdigest()
    print(f'{actual}  {package.name}')
    if verify:
        expected, name = (ROOT / 'SHA256SUMS').read_text().split()
        if (actual, package.name) != (expected, name):
            raise SystemExit('Package differs from SHA256SUMS')
        print('Reference build verified')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--verify', action='store_true', help='compare against SHA256SUMS')
    build(parser.parse_args().verify)
