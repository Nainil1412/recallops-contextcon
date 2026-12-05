from pathlib import Path
import json, shutil, zipfile

root=Path(__file__).parent
evidence=root/'output/evidence';evidence.mkdir(parents=True,exist_ok=True)
report=json.loads((root/'results/benchmark.json').read_text())
(evidence/'benchmark.json').write_text(json.dumps(report,indent=2))
private={'user_id','meko_datapack_id','datapack_id','conversation_id','conversation','session_id','run_id','message_id'}
def redact(value):
 if isinstance(value,dict):return {k:redact(v) for k,v in value.items() if k not in private}
 if isinstance(value,list):return [redact(v) for v in value]
 return value
traces=json.loads((root/'results/traces.json').read_text())
(evidence/'traces-redacted.json').write_text(json.dumps(redact(traces),indent=2))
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
