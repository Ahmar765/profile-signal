from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
import json

root = Path(__file__).resolve().parents[1]
out = root / 'artifacts'
out.mkdir(exist_ok=True)
version = json.loads((root / 'extension' / 'manifest.json').read_text(encoding='utf-8'))['version']
target = out / f'profile-signal-{version}.zip'
with ZipFile(target, 'w', ZIP_DEFLATED) as archive:
    for file in sorted((root / 'extension').rglob('*')):
        if file.is_file():
            archive.write(file, file.relative_to(root / 'extension'))
    archive.write(root / 'README.md', 'README.md')
    # Keep the guide and referenced images alongside the public README.
    for file in sorted((root / 'docs').rglob('*')):
        if file.is_file():
            archive.write(file, file.relative_to(root))
    for name in ('CHANGELOG.md', 'CONTRIBUTING.md', 'SECURITY.md'):
        archive.write(root / name, name)
print(f'Packaged {target}')
