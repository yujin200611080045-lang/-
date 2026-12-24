import {readPhoneSource} from './phone-core-source-fixture.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const html=readPhoneSource();
const source=html.slice(html.indexOf('async function beSaveScopedValue('),html.indexOf('async function beSaveAppValue('));
function fixture(){
 const role={id:'role',theme:'old'},db={cards:[role],masks:[]};
 let backup=false,fail=false,tail=Promise.resolve(),writes=0;
 const api=Function('db','window','beChatMutation','save',source+';return {beSaveUserValue,beUserEditMutation};')(db,{__beBackupBusy:()=>backup},fn=>{const p=tail.then(fn);tail=p.catch(()=>{});return p},async()=>{writes++;if(fail)throw Error('disk failure')});
 return {role,db,api,backup:v=>backup=v,fail:v=>fail=v,writes:()=>writes,hold:p=>{tail=p}};
}
test('ordinary user edits queue behind a write without checking unrelated model tasks',async()=>{
 const f=fixture();let release;f.hold(new Promise(r=>release=r));
 const work=f.api.beSaveUserValue(f.role,'theme','new');
 assert.equal(f.role.theme,'old');release();await work;
 assert.equal(f.role.theme,'new');assert.equal(f.writes(),1);
});
test('backup before or during queued edit prevents writes',async()=>{
 const f=fixture();f.backup(true);
 await assert.rejects(f.api.beSaveUserValue(f.role,'theme','new'),/备份或恢复/);
 f.backup(false);let release;f.hold(new Promise(r=>release=r));
 const work=f.api.beSaveUserValue(f.role,'theme','new');f.backup(true);release();
 await assert.rejects(work,/备份或恢复/);assert.equal(f.writes(),0);
});
test('conflicting edit and removed owner do not overwrite data; failed saves roll back',async()=>{
 const f=fixture(),first=f.api.beSaveUserValue(f.role,'theme','first'),second=f.api.beSaveUserValue(f.role,'theme','second');
 await first;await assert.rejects(second,/已更新/);assert.equal(f.role.theme,'first');
 f.fail(true);await assert.rejects(f.api.beSaveUserValue(f.role,'theme','bad'),/disk failure/);assert.equal(f.role.theme,'first');
 f.db.cards=[];await assert.rejects(f.api.beSaveUserValue(f.role,'theme','gone'),/已移除/);
});
