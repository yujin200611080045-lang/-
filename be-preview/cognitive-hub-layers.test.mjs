import test from 'node:test';
import assert from 'node:assert/strict';
import {mountCognitiveHub} from './cognitive-hub.mjs';
import {CognitiveCore as core,StateStore} from './cognitive-core.mjs';
class Element{
 constructor(tag){this.tag=tag;this.children=[];this.attrs={};this.dataset={};this.classList={add:()=>{}};this.textContent='';this.isConnected=true}
 append(...children){this.children.push(...children)}
 prepend(...children){this.children.unshift(...children)}
 replaceChildren(...children){this.children=children}
 setAttribute(key,value){this.attrs[key]=value}
 add(child){this.append(child)}
 closest(){return null}
 addEventListener(){}
 querySelectorAll(){return flatten(this).filter(el=>['button','select','input','textarea'].includes(el.tag))}
}
const flatten=e=>[e,...e.children.flatMap(flatten)];
const content=e=>e.textContent+e.children.map(content).join('');
test('default archive is read only; edit saves then displays correction, logs are management-only',async()=>{
 const savedDoc=global.document,savedOption=global.Option,savedInterval=global.setInterval;
 global.document={createElement:tag=>new Element(tag)};
 global.Option=class extends Element{constructor(name,id){super('option');this.textContent=name;this.value=id}};
 let tick;global.setInterval=fn=>{tick=fn;return 0};
 try{
  const root=new Element('section'),scope={roleId:'r',maskId:'m',branchId:'b'},selected={roleId:'r',maskId:'m'};
  let hub=core.enable(null,scope,true);
  const b=StateStore.read(hub,scope);
  hub=StateStore.write(hub,scope,{...b,state:{...b.state,personality:[{eventId:'init',text:'安静',kind:'subjective'}]}});
  mountCognitiveHub(root,{roles:[{id:'r',name:'角色',prompt:'设定'}],masks:[{id:'m',name:'面具'}],selected,scopeFor:()=>scope,read:()=>hub,legacy:()=>[],pending:()=>0,reviseRecord:async(s,k,e,v)=>{hub=core.reviseRecord(hub,s,k,e,v)},editMemory:()=>{},reflectionStatus:()=>null});
  const click=label=>{const item=flatten(root).find(e=>e.tag==='button'&&content(e)===label);assert.ok(item,label);return item.onclick()};
  assert.equal(selected.layer,'display');assert.ok(content(root).includes('自我'));assert.ok(content(root).includes('社交'));assert.ok(!content(root).includes('核心人格'));assert.ok(!content(root).includes('认知日志'));assert.ok(!content(root).includes('立即反思'));
  click('自我');assert.ok(content(root).includes('安静'));assert.equal(flatten(root).filter(e=>e.tag==='textarea').length,0);
  click('编辑');assert.ok(content(root).includes('认知日志'));
  click('人格1 项›');const input=flatten(root).find(e=>e.tag==='textarea');input.value='活泼';await click('保存修订');
  assert.ok(content(root).includes('活泼'));click('认知档案');click('自我');assert.ok(content(root).includes('玩家修订'));assert.ok(content(root).includes('活泼'));assert.ok(content(root).includes('查看原始记录'));
  click('编辑');click('修订历史1 项›');assert.ok(content(root).includes('活泼'));assert.ok(content(root).includes('原始记录：安静'));assert.ok(content(root).includes('当前有效'));
  const search=flatten(root).find(e=>e.attrs['aria-label']==='搜索修订历史');search.value='不存在';search.oninput();assert.ok(content(root).includes('没有符合条件的修订'));
  click('认知档案');assert.ok(!content(root).includes('修订历史'));
  const before=StateStore.read(hub,scope);hub=StateStore.write(hub,scope,{...before,state:{...before.state,personality:[{eventId:'new',text:'自信'}]}});
  click('自我');assert.ok(content(root).includes('自信'));
  const changed=StateStore.read(hub,scope);hub=StateStore.write(hub,scope,{...changed,state:{...changed.state,personality:[{eventId:'newer',text:'沉稳'}]}});
  tick();assert.ok(content(root).includes('沉稳'));assert.ok(!content(root).includes('自信'));

 }finally{global.document=savedDoc;global.Option=savedOption;global.setInterval=savedInterval}
});
test('social peer overview presents current first-person feeling, stage and identity separately',()=>{
 const doc=global.document,option=global.Option,interval=global.setInterval;
 global.document={createElement:tag=>new Element(tag)};
 global.Option=class extends Element{constructor(name,id){super('option');this.value=id;this.textContent=name}};
 global.setInterval=()=>0;
 try{
  const root=new Element('section'),scope={roleId:'r',maskId:'m',branchId:'b'},selected={roleId:'r',maskId:'m',module:'social',layer:'display',peer:{type:'mask',id:'m'}};
  const hub=core.seedRelationship(null,scope,{id:'seed',time:'2026-12-16T00:00:00Z',stage:'恋人',values:{familiarity:25,trust:40,affection:60},feeling:'我和她相处很放松。'});
  mountCognitiveHub(root,{roles:[{id:'r',name:'角色',prompt:'设定',initialRelationships:{m:'普通朋友'}}],masks:[{id:'m',name:'面具'}],selected,scopeFor:()=>scope,read:()=>hub,legacy:()=>[],pending:()=>0,reflectionStatus:()=>null});
  const t=content(root);assert.ok(t.includes('当前关系身份'));assert.ok(t.includes('相处深度尚未评估'));assert.ok(t.includes('普通朋友'));assert.ok(!t.includes('恋人'));assert.ok(t.includes('我和她相处很放松。'));assert.ok(!t.includes('好感浓度'));assert.ok(!t.includes('60'));
 }finally{global.document=doc;global.Option=option;global.setInterval=interval}
});

test('role chooser follows only the live chat mask and renders relationship graph without changing chat selection',()=>{
 const doc=global.document,interval=global.setInterval,option=global.Option;
 global.document={createElement:tag=>new Element(tag),createElementNS:(_ns,tag)=>new Element(tag)};
 global.Option=class extends Element{constructor(name,id){super('option');this.value=id;this.textContent=name}};
 let tick;global.setInterval=fn=>{tick=fn;return 0};
 try{
  const root=new Element('section'),selected={roleId:null,maskId:'m2'},roles=[{id:'r',name:'角色甲',prompt:'设定'},{id:'s',name:'角色乙',prompt:'设定'}],masks=[{id:'m',name:'正在聊天的面具'},{id:'m2',name:'其他面具'}];
  let activeMask='m',shown=null;const scopeFor=(r,m)=>({roleId:r.id,maskId:m.id,branchId:r.id+m.id});
  const hub=core.seedRelationship(null,scopeFor(roles[0],masks[1]),{id:'seed',time:'2026-12-16T00:00:00Z',stage:'恋人',values:{familiarity:25,trust:40,affection:60}});
  mountCognitiveHub(root,{roles,masks,selected,scopeFor,read:()=>hub,legacy:()=>[],readMaskId:()=>activeMask,onRoleView:r=>{shown=r?.id??null}});
  assert.equal(shown,null);assert.equal(selected.roleId,null);assert.equal(selected.maskId,'m');assert.ok(content(root).includes('选择角色'));assert.ok(content(root).includes('角色乙'));
  flatten(root).find(e=>e.attrs['aria-label']==='查看 角色甲 的认知').onclick();
  assert.equal(shown,'r');assert.equal(selected.maskId,'m');assert.equal(flatten(root).filter(e=>e.tag==='select').length,0);
  flatten(root).find(e=>e.tag==='button'&&content(e)==='社交').onclick();
  assert.ok(flatten(root).some(e=>e.attrs['aria-label']==='角色社会关系图'));
  assert.ok(!content(root).includes('其他面具'));assert.ok(!content(root).includes('恋人'));
  activeMask='m2';tick();assert.equal(selected.maskId,'m2');assert.ok(content(root).includes('其他面具'));
  assert.ok(!content(root).includes('正在聊天的面具'));assert.equal(activeMask,'m2');
 }finally{global.document=doc;global.setInterval=interval;global.Option=option}
});
