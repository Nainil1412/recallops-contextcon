from reportlab.pdfgen import canvas
from reportlab.lib.colors import HexColor
from reportlab.lib.utils import simpleSplit
from pathlib import Path
import json

root=Path(__file__).parent
out=root/'output/pdf';out.mkdir(parents=True,exist_ok=True)
c=canvas.Canvas(str(out/'recallops-pitch.pdf'),pagesize=(960,540))
c.setTitle('RecallOps - Verified collective memory for support teams')
c.setAuthor('Nainil Oza')
pages=[
 ('RecallOps','Solve it once.\nRemember it together.', 'Verified collective memory for support teams.\nContextCon / Agentic support / Nainil Oza'),
 ('The problem','A solved ticket should\nhelp the next agent', 'Fixes get trapped in conversations. Different agents repeat investigations or reuse advice that no longer applies. Support teams need memory with a source, a scope and a way to withdraw it.'),
 ('The workflow','Resolve. Review. Reuse.', 'Triage identifies the issue. The specialist proposes source-backed steps. The reviewer checks the current runbook. A human approves the learning. Meko retrieves it for the next support run.'),
 ('The trust boundary','Retrieved text cannot\napprove itself', 'A reusable fix must match the local approval registry, customer scope and product version. Expired and revoked memories are rejected. Every proposed step must match its authoritative source. Unsupported issues escalate.'),
 ('Meko at the core','One context layer\nacross resolution runs', 'Approved fixes: memory_add and context_search.\nRunbooks: searchable knowledge upload.\nTicket exchanges: stored conversations and traces.\nBenchmark report: content-addressed artifact.\nLogical agents share a service principal; team promotion is future work.'),
 ('Evaluation','Show the evidence', '30 synthetic tickets per arm, same inputs and sources.\nCompare source adherence, memory reuse, context size and latency.\nToken counts are bytes/4 estimates, not provider usage.\nDeterministic free mode: zero paid model API calls.\nThis is a fixture evaluation, not proof of production performance.'),
 ('Demonstration','A memory you can\ninspect and revoke', 'Resolve T-1001. Approve its proposed fix.\nResolve T-1007 and inspect the reused evidence.\nRevoke the learning. Resolve T-1013 and inspect rejection.\nRun npm test and npm run benchmark to reproduce.\nAll data is synthetic. No customer system is modified.'),
 ('Purpose','Less repeated work.\nMore accountable answers.', 'For small software support teams and internal help desks.\nFree prototype: local Node app plus Meko free allowance.\nNext: unseen-ticket evaluation, authenticated reviewers, stronger tenant isolation and a free local language model.\nNo paid subscriptions or compute are provisioned.'),
]
report=root/'results/benchmark.json'
if report.exists():
 data=json.loads(report.read_text());a,b=data['summaries']
 pages.insert(6,('Measured results','A reproducible comparison',f"{data['mode']}\nBaseline: {a['correct']}/{a['tasks']} source-correct; {a['reused']} memories reused.\nShared: {b['correct']}/{b['tasks']} source-correct; {b['reused']} memories reused.\nInput payload proxy: {a['inputTokenEstimate']:,} vs {b['inputTokenEstimate']:,} estimated tokens.\nMean task latency: {a['latencyMs']/a['tasks']/1000:.2f} s baseline / {b['latencyMs']/b['tasks']/1000:.2f} s shared.\nPaid model calls: zero. Raw rows and limitations accompany the source."))
for i,(label,title,body) in enumerate(pages):
 c.setFillColor(HexColor('#101510'));c.rect(0,0,960,540,fill=1,stroke=0)
 c.setFillColor(HexColor('#c6e6a7'));c.setFont('Helvetica',12);c.drawString(58,481,label.upper())
 c.setStrokeColor(HexColor('#39472f'));c.line(58,458,902,458)
 c.setFillColor(HexColor('#f0f2ea'));c.setFont('Helvetica',43)
 y=389
 for line in title.split('\n'):c.drawString(58,y,line);y-=53
 c.setFont('Helvetica',17);c.setFillColor(HexColor('#afbea4'));y=min(y-25,238)
 for paragraph in body.split('\n'):
  for line in simpleSplit(paragraph,'Helvetica',17,820):c.drawString(58,y,line);y-=27
 c.setFillColor(HexColor('#7a8e6d'));c.setFont('Helvetica',10);c.drawString(58,30,'RECALLOPS / CONTEXTCON / SYNTHETIC DATA');c.drawRightString(902,30,f'{i+1:02d} / {len(pages):02d}')
 c.showPage()
c.save()
print(out/'recallops-pitch.pdf')
