import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createBackup,readBackup,validateMain,portableMain,backupFormat} from './phone-backup.mjs';
import {serializePhoneSnapshot} from './phone-save-pack.mjs';
const main={cards:[{id:'c1',prompt:'角色设定'.repeat(100)},{id:'c2',prompt:'角色设定'.repeat(100)}],masks:[{id:'m1',name:'A'},{id:'m2',name:'B'}],presets:[{id:'p1',url:'https://example.test',savedKey:'sk-sensitive-1234567890',rememberKey:true}],history:[{text:'旧聊天'}],readingLibrary:{books:[{title:'书'}]},cognitiveHub:{state:{mood:2}}};
test('portable backup retains packed role data and auxiliary archives without credentials',async()=>{
 const raw=serializePhoneSnapshot(main);
 const backup=await createBackup({accountId:'A',main:raw,archives:{'be-network-library':[{key:'k',graph:{nodes:[1]}}],'be-dia-trace':[{id:1,authorization:'Bearer xyzabcdefgh',message:'sk-sensitive-1234567890'}]},secrets:[main.presets[0].savedKey]});
 assert.ok(!backup.includes('sk-sensitive'));assert.ok(!backup.includes('xyzabcdefgh'));
 const decoded=await readBackup(backup,'A');
 const value=validateMain(decoded.main);
 const d=value.data??value;
 assert.deepEqual(d.masks,main.masks);assert.deepEqual(d.history,main.history);assert.deepEqual(d.readingLibrary,main.readingLibrary);assert.deepEqual(d.cognitiveHub,main.cognitiveHub);
 assert.equal(decoded.archives['be-network-library'][0].key,'k');
 assert.equal(decoded.archives['be-dia-trace'][0].message,'[已移除]');
 assert.equal(decoded.legacy,false);
 assert.match(backup,new RegExp(backupFormat));
 await assert.rejects(readBackup(backup,'B'),/不属于当前账号/);
 const corrupt=JSON.parse(backup);corrupt.payload.createdAt='changed';
 await assert.rejects(readBackup(JSON.stringify(corrupt),'A'),/校验失败/);
});
test('legacy snapshot is explicit and credentials are only restored from matching current endpoint',async()=>{
 const raw=JSON.stringify(main),restored=await readBackup(raw,'A');
 assert.equal(restored.legacy,true);assert.ok(!restored.main.includes('savedKey'));
 assert.equal(JSON.parse(portableMain(restored.main,raw)).presets[0].savedKey,main.presets[0].savedKey);
 const changed=structuredClone(main);changed.presets[0].url='https://different.test';
 assert.ok(!portableMain(JSON.stringify(changed),raw).includes('savedKey'));
});
test('reject malformed archives, duplicated identities and cyclic references',async()=>{
 await assert.rejects(createBackup({accountId:'A',main:JSON.stringify(main),archives:{'be-dia-trace':[{id:1},{id:1}]}}),/重复/);
 assert.throws(()=>validateMain(JSON.stringify({...main,masks:[{id:'m1'},{id:'m1'}]})),/标识无效/);
 assert.throws(()=>validateMain(JSON.stringify({format:'be-pool-v1',data:{...main,history:[{$bePoolRefV1:0}]},pool:[{$bePoolRefV1:0}]})),/索引损坏/);
 await assert.rejects(readBackup('{"cards":[]}','A'),/有效/);
});
test('production boot never invokes personal cleanup; historical research requires opt-in',()=>{
 const boot=readFileSync(new URL('./phone-boot.mjs',import.meta.url),'utf8');
 const html=readFileSync(new URL('./lab.html',import.meta.url),'utf8');
 assert.doesNotMatch(boot,/await cleanupPersonalMasks\(/);
 assert.match(html,/function beDeveloperMode\(\)\{return db\.developerMode===true\}/);
 assert.match(html,/if\(key==='research'&&!beDeveloperMode\(\)\)return ''/);
 assert.match(html,/if\(!manual\|\|!beDeveloperMode\(\)\)return/);
 assert.match(boot,/await restoreArchives\(data.archives,auxName\);\s*await enqueue\(current=>\(\{\.\.\.current,raw,dirty:true\}\),\{backup:true\}\)/);
});

test('portable backup removes known secrets and credential fields from packed data and archives',async()=>{
 const secret='custom-secret-123456';
 const raw=JSON.stringify({format:'be-pool-v1',data:{...main,presets:[{id:'p1',url:'https://example.test',savedKey:secret,rememberKey:true}],history:[{raw:{$bePoolRefV1:0}}]},pool:[{text:'error '+secret,authorization:'Bearer abcdefghijk',note:'preserve me'}]});
 const backup=await createBackup({accountId:'A',main:raw,archives:{'be-dia-trace':[{id:1,text:secret}]}});
 assert.ok(!backup.includes(secret));assert.ok(!backup.includes('abcdefghijk'));
 const restored=JSON.parse((await readBackup(backup,'A')).main);
 assert.equal(restored.pool[0].note,'preserve me');assert.equal(restored.pool[0].text,'error [已移除]');assert.equal(restored.data.history[0].raw.$bePoolRefV1,0);
 assert.equal(JSON.parse(portableMain(JSON.stringify(restored),raw)).data.presets[0].savedKey,secret);
});
