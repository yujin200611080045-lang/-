import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

// Exercise the exact migration routine with an in-memory transaction double.
const boot=fs.readFileSync(new URL('./phone-boot.mjs',import.meta.url),'utf8');
const fn=boot.slice(boot.indexOf(' async function upgradeOwner('),boot.indexOf(' async function signOut('));
function setup({destination,changed=false,failWrite=false}={}){
 const raw=JSON.stringify({presets:[],cards:[{id:'完整存档'}],data:'X'.repeat(1000000)});
 const old={id:'account:old',raw,localRevision:3,cloudRev:1,dirty:true};
 const records=new Map([[old.id,old]]);
 if(destination)records.set('account:new',{id:'account:new',raw:destination});
 if(changed)records.set(old.id,{...old,localRevision:4});
 const keys=new Map(),calls=[];
 let reloads=0;
 const conn={transaction(){
  let aborted=false;const writes=[];
  const tx={abort(){aborted=true;queueMicrotask(()=>tx.onabort())},objectStore(name){return {get(key){
   const req={result:name==='journal'?undefined:records.get(key)};
   queueMicrotask(()=>{if(aborted)return;req.onsuccess();if(name==='journal'&&key==='account:new'&&!aborted)queueMicrotask(()=>{if(failWrite){tx.error=new Error('QuotaExceededError');tx.abort();return;}for(const v of writes)records.set(v.id,v);tx.oncomplete()})});return req;
  },put(v){writes.push(v)}}}};
  return tx;
 }};
 const c={localOnly:false,user:{owner:true,id:'old'},busy:()=>false,upgradeInProgress:false,
  syncTimer:undefined,clearTimeout(){},syncJob:null,tail:Promise.resolve(),row:old,bothEdited:true,
  sync(){throw Error('local upgrade must not sync')},api(){throw Error('local upgrade must not read cloud')},
  getToken:()=> 'verified-old-proof',id:old.id,conn,AbortSignal,
  fetch:async(url,opts)=>{calls.push({url,opts});return {ok:true,json:async()=>url.endsWith('/health')?{version:23,ownerUpgrade:true,ownerMigrationTicket:true}:{legacyStorageId:'old',id:'new',token:'a'.repeat(64),uid:'12345678'}}},
  localStorage:{setItem:(k,v)=>keys.set(k,v)},location:{reload:()=>reloads++}};
 // Run the production helper alongside the extracted migration; trace calls are tracked separately.
 const traces=[];c.pageTrace={mark:(...args)=>traces.push(args)};
 const start=boot.indexOf('const reloadPage='),end=boot.indexOf('const main=',start);assert.ok(start>=0&&end>start);
 const reloadHelper=boot.slice(start,end);
 c.window={__beRequestPageReload:(reason,action,options)=>{assert.equal(options.manual,true);c.pageTrace.mark('reload-request',reason);action();return true}};
 vm.createContext(c);vm.runInContext(reloadHelper+'\n'+fn,c);
 return {c,old,records,keys,calls,traces,reloads:()=>reloads};
}
test('oversize dirty local save migrates without reading or uploading cloud, leaves original untouched',async()=>{
 const x=setup();await x.c.upgradeOwner('test','password','local');
 assert.equal(x.calls.length,2);
 const payload=JSON.parse(x.calls[1].opts.body);assert.deepEqual(payload,{proof:'verified-old-proof',username:'test',password:'password'});
 assert.equal(x.records.get('account:old'),x.old);
 assert.equal(x.records.get('account:new').raw,x.old.raw);
 assert.equal(x.keys.get('be-phone-account-mode-v1'),'authorized');assert.equal(x.reloads(),1);assert.equal(x.traces[0][0],'reload-request');
});
test('different destination prevents overwrite and account switch',async()=>{
 const x=setup({destination:'different'});await assert.rejects(x.c.upgradeOwner('test','password','local'),/已有不同存档/);
 assert.equal(x.records.get('account:new').raw,'different');assert.equal(x.keys.size,0);assert.equal(x.reloads(),0);
});
test('changed source prevents migration',async()=>{
 const x=setup({changed:true});await assert.rejects(x.c.upgradeOwner('test','password','local'),/旧存档已变化/);
 assert.equal(x.records.has('account:new'),false);assert.equal(x.keys.size,0);
});
test('storage quota failure never switches login',async()=>{
 const x=setup({failWrite:true});await assert.rejects(x.c.upgradeOwner('test','password','local'),/储存空间不足/);
 assert.equal(x.records.get('account:old'),x.old);assert.equal(x.records.has('account:new'),false);assert.equal(x.keys.size,0);
});

test('admin-authorized fallback sends only the bound ticket and no old session proof',async()=>{
 const x=setup();await x.c.upgradeOwner('test','password','local','a'.repeat(32));
 assert.deepEqual(JSON.parse(x.calls[1].opts.body),{ticket:'a'.repeat(32),legacyId:'old',username:'test',password:'password'});
 assert.equal(x.records.get('account:new').raw,x.old.raw);
});
