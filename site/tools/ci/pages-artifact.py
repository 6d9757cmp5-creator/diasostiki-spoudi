import os, sys, json, fnmatch, shutil, html, re
from pathlib import Path
from urllib.parse import unquote, urlsplit
src=Path(sys.argv[1]).resolve();out=Path(sys.argv[2]).resolve()
assert src.is_dir() and (src/'index.html').is_file() and (src/'_config.yml').is_file()
assert out!=src and src not in out.parents and out not in src.parents
out.mkdir(parents=True,exist_ok=True)
assert not any(out.iterdir()), 'Use an empty output directory'
skips=[]; in_exclude=False
for l in (src/'_config.yml').read_text().splitlines():
 if not l or l.lstrip().startswith('#'):continue
 if not l[0].isspace():in_exclude=(l.strip()=='exclude:');continue
 if in_exclude and l.lstrip().startswith('- '):skips.append(l.lstrip()[2:].strip("'\x22").rstrip('/'))
skips+=['_config.yml','automation-reports','node_modules','app/ui/architecture-routes.liquid']
# Heavy 3D anatomy data is published by the anatomy repository's site; pages read it from there
# (tools/anatomy-3d/data-root.mjs), so this bundle leaves it out.
anatomy=json.loads((src/'tools/ci/anatomy-pin.json').read_text(encoding='utf-8'))
def anatomy_data(path):return path.startswith(tuple(anatomy['data']['folders'])) and path.endswith(tuple(anatomy['data']['types']))
# docs/ holds working notes and audits: only the files the app uses are published (docs/public-docs.json).
public_docs=set(json.loads((src/'docs/public-docs.json').read_text(encoding='utf-8'))['public'])
def excluded(path):
 if any(part.startswith('.') for part in path.split('/')) and not (path=='.well-known' or path.startswith('.well-known/')):return True
 if anatomy_data(path):return True
 if any(path==ex or path.startswith(ex+'/') or fnmatch.fnmatch(path,ex) for ex in skips):return True
 if path.startswith('docs/'):return not (path in public_docs or any(p.startswith(path+'/') for p in public_docs))
 return False
size=files=0
for folder,dirs,entries in os.walk(src):
 path=Path(folder)
 dirs[:]=[d for d in dirs if not excluded((path/d).relative_to(src).as_posix())]
 for entry in entries:
  f=path/entry;r=f.relative_to(src)
  if excluded(r.as_posix()):continue
  if not f.is_file() or f.is_symlink():raise RuntimeError('Not a regular build input: '+r.as_posix())
  dest=out/r;dest.parent.mkdir(parents=True,exist_ok=True)
  shutil.copyfile(f,dest)
  size+=f.stat().st_size;files+=1
# A static review bundle bypasses Jekyll, so regenerate its catalog from the copied pages.
routes = sorted('/' + path.relative_to(out).as_posix() for path in out.rglob('*.html'))
catalog = out / 'architecture-routes.json'
catalog_existed = catalog.is_file()
size -= catalog.stat().st_size if catalog_existed else 0
titles = {}
for route in routes:
    source = (out / route[1:]).read_text(encoding="utf-8", errors="replace")
    title = re.search(r"<title>([^<]{1,200})</title>", source, re.I)
    if title:
        titles[route] = html.unescape(title.group(1)).strip()
catalog.write_text(json.dumps({'routes': routes, 'titles': titles}, ensure_ascii=False) + '\n', encoding='utf-8')
size += catalog.stat().st_size
files += int(not catalog_existed)
(out/'.nojekyll').touch()
# Point the anatomy pages at the data site (same origin, under its own path).
data_path=json.dumps(urlsplit(anatomy['dataSite']).path)
for name,local,published in (
  ('tools/anatomy-3d/data-root.mjs',"new URL('../../',import.meta.url).href",'new URL(%s,import.meta.url).href'),
  ('ui-tools/anatomy-3d/exploded/index.html',"new URL('../../../',location.href).href",'new URL(%s,location.href).href')):
 page=out/name
 text=page.read_bytes().decode('utf-8')
 if text.count(local)!=1:raise RuntimeError(name+' changed: update the data-root rewrite in pages-artifact.py')
 size-=page.stat().st_size
 page.write_bytes(text.replace(local,published % data_path).encode('utf-8'))
 size+=page.stat().st_size
limit = 1_000_000_000
if size > limit:
    raise RuntimeError(f'Pages bundle is {size:,} bytes, {size-limit:,} bytes over the {limit:,} byte limit')
if size > limit - 10_000_000:
    print(f'::warning::Only {limit-size:,} bytes available before README images and statistics')
# Check the actual published paths as well as the larger test tree.
sw = (out/'sw.js').read_text(encoding='utf-8')
start = sw.index('const ASSETS=') + len('const ASSETS=')
assets, _ = json.JSONDecoder().raw_decode(sw, start)
for asset in assets:
    path = unquote(urlsplit(asset).path)
    if not path.startswith('./') or '..' in Path(path).parts or not (out/path).exists():
        raise RuntimeError(f'Offline asset excluded from Pages: {path}')
assert (out/'.well-known/tdmrep.json').is_file()
print(json.dumps({'bytes':size,'files':files+1,'root_html':len(list(out.glob('*.html'))),'exclusions':skips},indent=2))
