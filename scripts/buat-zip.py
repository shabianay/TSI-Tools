"""
Buat dist/tsi-tools.zip siap unggah ke hosting.
Pakai: npm run build  lalu  python scripts/buat-zip.py
Isi: kode + vendor PHP produksi + aset hasil build. TANPA .env, database, node_modules, tes.
"""
import fnmatch, os, shutil, subprocess, sys, tempfile, zipfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
EX_DIRS = {'node_modules', '.git', 'vendor', 'tests', '.impeccable', 'dist', '.idea', '.vscode', '.phpunit.cache', '.claude'}
EX_REL = ['.env', '.env.backup', '.env.production', '.phpunit.result.cache', 'phpunit.xml', 'public/hot',
          'database/database.sqlite*', 'storage/logs/*.log', 'storage/framework/sessions/*', 'storage/framework/views/*',
          'storage/framework/cache/data/*', 'storage/framework/testing/*', 'storage/app/backups*', 'bootstrap/cache/*.php',
          'public/page-cache*', 'public/.tsi-admin*', '*.pdf', 'PRODUCT.md']


def skip(rel):
    if rel.split('/')[0] in EX_DIRS:
        return True
    if rel.endswith('.gitignore'):
        return False
    return any(fnmatch.fnmatch(rel, p) for p in EX_REL)


if not os.path.isfile(os.path.join(ROOT, 'public', 'build', 'manifest.json')):
    sys.exit('Jalankan "npm run build" dulu.')

tmp = tempfile.mkdtemp()
app = os.path.join(tmp, 'tsi-tools')
for root, dirs, files in os.walk(ROOT):
    rel_root = os.path.relpath(root, ROOT).replace(os.sep, '/')
    rel_root = '' if rel_root == '.' else rel_root + '/'
    dirs[:] = [d for d in dirs if not skip(rel_root + d)]
    for f in files:
        rel = rel_root + f
        if not skip(rel):
            os.makedirs(os.path.join(app, os.path.dirname(rel)), exist_ok=True)
            shutil.copy2(os.path.join(root, f), os.path.join(app, rel))

print('Memasang dependency PHP produksi…')
subprocess.run('composer install --no-dev --optimize-autoloader --no-interaction --no-scripts --quiet',
               cwd=app, check=True, shell=True)

os.makedirs(os.path.join(ROOT, 'dist'), exist_ok=True)
out = os.path.join(ROOT, 'dist', 'tsi-tools.zip')
with zipfile.ZipFile(out, 'w', zipfile.ZIP_DEFLATED, compresslevel=6) as z:
    for root, dirs, files in os.walk(app):
        rel = os.path.relpath(root, app).replace(os.sep, '/')
        arc = 'tsi-tools' if rel == '.' else f'tsi-tools/{rel}'
        if not files and not dirs:
            z.writestr(arc + '/', '')
        for f in files:
            stored = f.endswith(('.gz', '.woff2', '.webp', '.jpg', '.png'))
            z.write(os.path.join(root, f), f'{arc}/{f}', compress_type=zipfile.ZIP_STORED if stored else zipfile.ZIP_DEFLATED)
shutil.rmtree(tmp, ignore_errors=True)
print(f'Selesai: {out} ({os.path.getsize(out) / 1048576:.1f} MB)')
