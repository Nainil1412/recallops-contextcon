import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm,readFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createStore} from '../src/store.mjs';
import {createSqliteStore} from '../src/sqlite-store.mjs';
import {migrateLegacy} from '../src/migrate-store.mjs';
import {Engine} from '../src/engine.mjs';
import {tickets} from '../src/fixtures.mjs';
test('legacy migration preserves the original file and never overwrites an existing database',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'recallops-migration-'));let sqlite;
 try{const legacy=createStore(dir);const engine=new Engine({state:await legacy.load(),persist:legacy.persist});await engine.solve(tickets[0]);const before=await readFile(join(dir,'state.json'),'utf8');sqlite=createSqliteStore(join(dir,'state.sqlite'));const migrated=await migrateLegacy(sqlite,dir);assert.equal(migrated.runs.length,1);assert.equal(migrated._revision,1);assert.equal(await readFile(join(dir,'state.json'),'utf8'),before);await legacy.persist({runs:[],memories:[]});assert.equal((await migrateLegacy(sqlite,dir)).runs.length,1);
 }finally{sqlite?.close();await rm(dir,{recursive:true,force:true});}
});
