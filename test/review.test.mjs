import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {Engine} from '../src/engine.mjs';
import {tickets} from '../src/fixtures.mjs';
import {createSqliteStore} from '../src/sqlite-store.mjs';
const custom={...tickets[0],id:'CUSTOM-review'};
test('human confirmation and rejection survive SQLite restart',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'recallops-review-'));const file=join(dir,'state.sqlite');let store=createSqliteStore(file);
 try{
 const engine=new Engine({state:await store.load(),persist:store.persist});
 const first=await engine.solve(custom);assert.equal(first.status,'proposed');
 await engine.confirmRun(first.id,'Reviewer');
 const second=await engine.solve({...tickets[1],id:'CUSTOM-reject'});
 await engine.rejectCandidate(second.candidateId,'Reviewer','The customer requires another diagnostic step');
 store.close();store=createSqliteStore(file);const state=await store.load();
 assert.equal(state.runs.find(r=>r.id===first.id).status,'resolved');
 assert.equal(state.runs.find(r=>r.id===first.id).confirmedBy,'Reviewer');
 assert.equal(state.runs.find(r=>r.id===second.id).status,'escalated');
 assert.equal(state.memories.find(m=>m.id===second.candidateId).status,'rejected');
 }finally{store.close();await rm(dir,{recursive:true,force:true});}
});
test('reused proposals cannot be confirmed after evidence is revoked',async()=>{
 const engine=new Engine({state:{memories:[],runs:[]}});const first=await engine.solve(custom);await engine.confirmRun(first.id,'Reviewer');
 const repeat=await engine.solve({...custom,id:'CUSTOM-repeat'});assert.equal(repeat.reused,first.candidateId);await engine.revoke(first.candidateId);
 await assert.rejects(engine.confirmRun(repeat.id,'Reviewer'),/no longer eligible/);
 assert.equal(engine.state.runs.find(r=>r.id===repeat.id).status,'proposed');
});
test('human escalation corrections are audited and remain unavailable until approved',async()=>{
 const engine=new Engine({state:{memories:[],runs:[]}});const run=await engine.solve({...custom,text:'Payment notifications stopped validating after we inserted middleware that decodes JSON before the handler.'});assert.equal(run.status,'escalated');
 await assert.rejects(engine.correctRun(run.id,'made-up','Reviewer','Manual diagnosis'),/current supported source/);
 const corrected=await engine.correctRun(run.id,'KB-101','Reviewer','Raw body handling breaks callback verification');
 assert.equal(corrected.status,'proposed');assert.equal(engine.state.memories.find(m=>m.id===corrected.candidateId).status,'pending');assert.equal(corrected.trace.at(-1).action,'Correct diagnosis');
 await engine.confirmRun(run.id,'Reviewer');assert.equal(engine.state.runs.find(r=>r.id===run.id).status,'resolved');const repeat=await engine.solve({...custom,id:'CUSTOM-after-correction'});assert.equal(repeat.reused,corrected.candidateId);
 await assert.rejects(engine.correctRun(run.id,'KB-103','Reviewer','Change confirmed diagnosis'),/Reviewable ticket/);
});
test('correction supersedes a pending candidate and requires reviewer evidence',async()=>{
 const engine=new Engine({state:{memories:[],runs:[]}});const run=await engine.solve(custom);
 await assert.rejects(engine.correctRun(run.id,'KB-101','Reviewer',''),/correction reason/);
 await assert.rejects(engine.confirmRun(run.id,''),/Reviewer/);
 const corrected=await engine.correctRun(run.id,'KB-101','Reviewer','Customer confirmed the callback failure');assert.notEqual(corrected.candidateId,run.candidateId);assert.equal(engine.state.memories.find(m=>m.id===run.candidateId).status,'rejected');
 await assert.rejects(engine.approve(run.candidateId,'Reviewer'),/Pending memory/);
});
