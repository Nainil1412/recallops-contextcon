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
 ('Meko at the core','One context layer\nacross resolution runs', 'Approved fixes: memory_add and context_search.\nRunbooks: searchable knowledge upload.\nTicket exchanges: stored conversations and traces.\nBenchmark report: content-addressed artifact.\nLocal AI: isolated workers and separate agent conversations.\nOne Meko service credential; team promotion is future work.'),
 ('Evaluation','Show the evidence', '30 synthetic tickets per arm, same inputs and sources.\nCompare source adherence, memory reuse, context size and latency.\nRules: bytes/4 context estimates, not model usage.\nLocal AI: measured llama.cpp usage; zero paid model APIs.\nThis is a fixture evaluation, not proof of production performance.'),
 ('Demonstration','A memory you can\ninspect and revoke', 'Resolve T-1001. Approve its proposed fix.\nResolve T-1007 and inspect the reused evidence.\nRevoke the learning. Resolve T-1013 and inspect rejection.\nRun npm test and npm run benchmark to reproduce.\nAll data is synthetic. No customer system is modified.'),
 ('Purpose','Less repeated work.\nMore accountable answers.', 'For small software support teams and internal help desks.\nFree prototype: local Node app plus Meko free allowance.\nAuthenticated reviewers, SQLite transactions and free local AI.\nNext: independent user feedback and production isolation.\nNo paid subscriptions or compute are provisioned.'),
]
report=root/'results/benchmark.json'
if report.exists():
 data=json.loads(report.read_text());a,b=data['summaries']
 pages.insert(6,('Measured results','A reproducible comparison',f"{data['mode']}\nBaseline: {a['correct']}/{a['tasks']} source-correct; {a['reused']} memories reused.\nShared: {b['correct']}/{b['tasks']} source-correct; {b['reused']} memories reused.\nInput payload proxy: {a['inputTokenEstimate']:,} vs {b['inputTokenEstimate']:,} estimated tokens.\nMean task latency: {a['latencyMs']/a['tasks']/1000:.2f} s baseline / {b['latencyMs']/b['tasks']/1000:.2f} s shared.\nPaid model calls: zero. Raw rows and limitations accompany the source."))
pages.insert(7,('Measured trade-off','Less context. More retrieval time.', 'Historical rules-mode Meko comparison. The shared arm reduced the input payload proxy while adding network latency. These are not model-token or production-speed claims.'))
pages.append(('Recorded workspace','Authenticated review workspace', 'Current Chrome capture using isolated authenticated rules fixtures. Operators propose; reviewers confirm, correct, reject and revoke. Model and Meko inference are measured separately in the recorded benchmark.'))
validation=root/'results/ten-pass-validation-v0.2.json'
if validation.exists():
 v=json.loads(validation.read_text());import re
 counts=[int(re.search(r'tests (\d+)',r['output']).group(1)) for r in v['rounds']]
 pages.insert(6,('Technical validation','Test the trust boundary',f"{len(counts)} complete passing rounds / {sum(counts)} test executions.\nHTTP role + tenant + CSRF checks; proposed fixes require review.\nSQLite confirmation/rejection survives restart and backup.\nHuman escalation corrections become reviewed learnings.\nChrome workflow + 390px responsive checks passed in rules mode.\nChecks do not establish absence of bugs or model accuracy."))
quality=root/'results/local-holdout.json'
if quality.exists():
 q=json.loads(quality.read_text());v=q['summary']
 pages.insert(7,('Local AI evaluation','Measure proposals,\nnot promised outcomes',f"Frozen authored synthetic holdout: {v['correct']} / {v['tasks']} correct.\nIncorrect positive proposals: {v.get('incorrectPositiveProposals',v.get('falseResolutions',0))}; execution errors: {v['errors']}.\nExpected labels are scorer-only; no paid model API.\nEvery AI output requires human confirmation before resolution.\nThis is not independent customer data or production accuracy."))
paired=root/'results/benchmark-local-final-policy-analysis.json'
if paired.exists():
 b=json.loads(paired.read_text());baseline_stats,shared_stats=b['summaries'];count=b['matchedTasksPerArm']
 pages.insert(8,('Local AI + Meko','Measured calls. Replayed guard.',f"{baseline_stats['attemptedTasks']} authored tasks per arm; recorded concurrency 3.\nCorrect proposals: {baseline_stats['correctProposals']}/{baseline_stats['attemptedTasks']} baseline; {shared_stats['correctProposals']}/{shared_stats['attemptedTasks']} shared.\nMatched completions: {count}; measured input tokens {baseline_stats['matchedInputTokens']:,} / {shared_stats['matchedInputTokens']:,}.\nMatched mean latency: {baseline_stats['matchedMeanLatencyMs']/1000:.2f}s / {shared_stats['matchedMeanLatencyMs']/1000:.2f}s.\nCorrect shared reuses: {shared_stats['correctReusedProposals']}; task errors: {len(baseline_stats['taskErrors'])} / {len(shared_stats['taskErrors'])}.\nFinal guard replay; original measured timing retained."))
(out/'narration.txt').write_text('\n\n'.join(title.replace('\n',' ')+'. '+body.replace('\n',' ') for _,title,body in pages))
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
 if label=='Recorded workspace':
  image=root/'output/evidence/07-authenticated-review-workspace.jpg'
  if image.exists():
   c.setFillColor(HexColor('#101510'));c.rect(0,70,960,405,fill=1,stroke=0)
   c.drawImage(str(image),28,70,width=904,height=405,preserveAspectRatio=True,anchor='c',mask='auto')
   c.setFillColor(HexColor('#afbea4'));c.setFont('Helvetica',12);c.drawString(58,56,'Current authenticated rules fixture UI. Local-model quality and live Meko results are reported separately.')
 if label=='The workflow':
  labels=['Triage','Meko context','Specialist','Reviewer','Human approval']
  for j,text in enumerate(labels):
   x=58+j*171;c.setFillColor(HexColor('#21321c'));c.roundRect(x,100,152,47,8,fill=1,stroke=0);c.setFillColor(HexColor('#c6e6a7'));c.setFont('Helvetica',14);c.drawCentredString(x+76,118,text)
   if j<4:c.setStrokeColor(HexColor('#6f8a5b'));c.line(x+152,123,x+171,123)
 if label=='Measured trade-off' and report.exists():
  source=json.loads(report.read_text());base,shared=source['summaries']
  groups=[(58,'Estimated input tokens (bytes / 4)',base['inputTokenEstimate'],shared['inputTokenEstimate']),(510,'Mean task latency, seconds',base['latencyMs']/base['tasks']/1000,shared['latencyMs']/shared['tasks']/1000)]
  for x,caption,first,second in groups:
   c.setFont('Helvetica',13);c.setFillColor(HexColor('#afbea4'));c.drawString(x,170,caption)
   for j,(name,value,color) in enumerate([('Baseline',first,'#5c7050'),('Shared',second,'#c6e6a7')]):
    y=115-j*58;c.setFillColor(HexColor('#afbea4'));c.setFont('Helvetica',12);c.drawString(x,y+25,name);c.setFillColor(HexColor(color));c.rect(x,y,290*value/max(first,second),15,fill=1,stroke=0);c.setFillColor(HexColor('#f0f2ea'));c.setFont('Helvetica',13);c.drawRightString(x+390,y+2,f'{value:,.2f}' if x>100 else f'{value:,}')
 c.setFillColor(HexColor('#7a8e6d'));c.setFont('Helvetica',10);c.drawString(58,30,'RECALLOPS / CONTEXTCON / SYNTHETIC DATA');c.drawRightString(902,30,f'{i+1:02d} / {len(pages):02d}')
 c.showPage()
c.save()
print(out/'recallops-pitch.pdf')
