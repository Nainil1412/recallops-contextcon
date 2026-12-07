from pathlib import Path
import json, shutil, zipfile

root=Path(__file__).parent
evidence=root/'output/evidence';evidence.mkdir(parents=True,exist_ok=True)
# Historical evidence is already sanitized and versioned in the repository.
# Do not replace it with less-sanitized raw account responses.
assert (evidence/'benchmark.json').exists()
assert (evidence/'traces-redacted.json').exists()
dest=root/'output/recallops-source.zip'
allowed=['src','public','test','docs','evaluation','.github','output/evidence','output/pdf']
files=[root/x for x in ['README.md','LICENSE','package.json','.env.example','.gitignore','.gitattributes','scripts-pitch.py','scripts-package.py','scripts-video.py','package-lock.json','requirements-local.txt','model-manifest.json']]
for directory in allowed:files.extend(p for p in (root/directory).rglob('*') if p.is_file())
with zipfile.ZipFile(dest,'w',zipfile.ZIP_DEFLATED) as z:
 for p in files:
  assert p.name!='.env' and '.data' not in p.parts
  if '__pycache__' in p.parts or p.suffix=='.pyc':continue
  z.write(p,'recallops/'+str(p.relative_to(root)))
print(dest)
