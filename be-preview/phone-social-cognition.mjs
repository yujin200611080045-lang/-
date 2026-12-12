import {otherCategories,parseOtherOps,evolveOtherProfile,recallOtherProfile} from './cognitive-other.mjs?v=5';

// This store never reads the private chat hub. A peer in two rooms has two separate scopes.
const clip=(x,n)=>typeof x==='string'?x.trim().slice(0,n):'';
const idOk=x=>typeof x==='string'&&x.length>0&&x.length<=180;
const records=store=>store?.version===1&&store.branches&&typeof store.branches==='object'?store.branches:{};
const keyFor=({roleId,roomId,peerId})=>JSON.stringify([roleId,roomId,peerId]);
const blank=()=>({revision:0,observations:0,seen:[],otherProfile:[],memories:[],relationship:{trust:null,affection:null},events:[]});
const bounded=(n,min,max)=>Math.max(min,Math.min(max,n));
export function prepareSocialCognition(store,input){
 const {roleId,roomId,peerId,triggerId}=input;
 const quote=clip(input.triggerText,400);
 if(![roleId,roomId,peerId,triggerId].every(idOk)||!quote)return null;
 const key=keyFor(input),before=records(store)[key]||blank();
 return {key,roleId,roomId,peerId,peerName:clip(input.peerName,48),triggerId,quote,revision:before.revision,
  duplicate:before.seen.includes(triggerId),
  otherEvidence:[{id:triggerId,messages:[quote]}],
  otherProfile:before.otherProfile.filter(x=>x.status!=='resolved').slice(-24).map(({id,category,topic,text,kind,confidence,status})=>({id,category,topic,text,kind,confidence,status})),
  context:{observations:before.observations,relationship:before.relationship,impressions:recallOtherProfile(before.otherProfile,quote,6),
   memories:before.memories.slice(-4).map(({text,quote})=>({text,quote}))}};
}
export function parseSocialDecision(raw,plan){
 let r;try{r=JSON.parse(String(raw).trim())}catch{return null}
 if(!r||!['reply','silent'].includes(r.decision)||r.decision==='reply'&&!clip(r.text,500))return null;
 const reply=r.decision==='reply'?clip(r.text,500):null;
 if(!plan||plan.duplicate)return {reply,cognition:null};
 const evidence=q=>{const v=clip(q,160);return v&&plan.quote.includes(v)?v:''};
 const ops=parseOtherOps(r.other_cognition_ops,plan).slice(0,4);
 const memory=r.memory_candidate;const memoryQuote=evidence(memory?.quote);
 const memoryCandidate=memoryQuote&&clip(memory?.text,180)?{text:clip(memory.text,180),quote:memoryQuote}:null;
 const relationship=[];const used=new Set();
 for(const d of Array.isArray(r.relationship_delta)?r.relationship_delta.slice(0,4):[]){
  if(!d||!['trust','affection'].includes(d.axis)||used.has(d.axis)||!Number.isFinite(d.delta)||!Number.isInteger(d.delta))continue;
  const quote=evidence(d.quote),reason=clip(d.reason,160),delta=bounded(d.delta,-3,3);
  if(!quote||!reason||!delta)continue;
  used.add(d.axis);relationship.push({axis:d.axis,delta,quote,reason});
 }
 return {reply,cognition:{ops,memoryCandidate,relationship}};
}
export function applySocialCognition(store,plan,decision,outcome,now=new Date().toISOString()){
 if(!plan||!decision?.cognition||!['sent','silent'].includes(outcome)||plan.duplicate)return store;
 const all=records(store),previous=all[plan.key]||blank();
 if(previous.revision!==plan.revision||previous.seen.includes(plan.triggerId))return store;
 // Do not evict unrelated peers silently when the local store is full.
 if(!Object.hasOwn(all,plan.key)&&Object.keys(all).length>=100)return store;
 const eventId='social:'+plan.triggerId,c=decision.cognition;
 const otherProfile=evolveOtherProfile(previous.otherProfile,{id:eventId,time:now,otherOps:c.ops}).slice(-30);
 const memories=c.memoryCandidate?[...previous.memories,{...c.memoryCandidate,sourceId:plan.triggerId,time:now}].slice(-20):previous.memories;
 const relationship={...previous.relationship};
 for(const d of c.relationship){
  // Unknown is not a pre-existing positive bond: initial scores only reflect the first evidenced change.
  relationship[d.axis]=bounded((relationship[d.axis]??0)+d.delta,-100,100);
 }
 const next={...previous,roleId:plan.roleId,roomId:plan.roomId,peerId:plan.peerId,peerName:plan.peerName,
  revision:previous.revision+1,observations:previous.observations+1,seen:[...previous.seen,plan.triggerId].slice(-120),
  otherProfile,memories,relationship,updatedAt:now,
  events:[...previous.events,{id:eventId,time:now,quote:plan.quote,decision:outcome,changes:c.relationship,ops:c.ops.map(x=>({action:x.action,topic:x.topic}))}].slice(-30)};
 return {version:1,branches:{...all,[plan.key]:next}};
}
const node=(tag,text)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n};
const kindLabel={reported:'对方自述',observed:'观察到的表达',inferred:'暂时推测'};
export function mountSocialCognitionDialog({read,roles,roleId,roomId,onRemove}){
 const dialog=node('dialog');dialog.className='phone-panel';
 dialog.style.cssText='max-width:min(92vw,520px);max-height:80dvh;overflow:auto';
 function render(){
  dialog.replaceChildren(node('h2','联机认知'),node('p','本机独立档案 · 不与私人认知混合。数值代表角色主观评价，不代表对方真实感受或关系身份。'));
  const roleNames=new Map(roles().map(x=>[String(x.id),x.name]));
  const entries=Object.entries(records(read())).filter(([k,r])=>(!roleId||String(r.roleId)===String(roleId))&&(!roomId||r.roomId===roomId)&&roleNames.has(String(r.roleId))).sort((a,b)=>String(b[1].updatedAt).localeCompare(String(a[1].updatedAt)));
  if(!entries.length)dialog.append(node('p','暂无记录。开启联机角色自主回复后，符合条件的新消息会逐步形成认知。'));
  for(const [key,r] of entries){
   const d=node('details');d.open=entries.length===1;d.append(node('summary',(roleNames.get(String(r.roleId))||'角色')+' → '+(r.peerName||'交谈对象')));
   const score=x=>x==null?'未知':String(x);
   d.append(node('p','已处理交流事件 '+r.observations+' · 信任 '+score(r.relationship.trust)+' · 主观好感 '+score(r.relationship.affection)),node('h3','对他人的认识'));
   if(!r.otherProfile.length)d.append(node('p','证据不足，尚未形成明确认识。'));
   for(const x of r.otherProfile.slice().reverse()){
    const entry=node('details');entry.append(node('summary',(otherCategories[x.category]||x.category)+' · '+x.topic+' · '+(x.status==='contested'?'待核实':x.status==='resolved'?'已撤销':kindLabel[x.kind]||'未知')));
    entry.append(node('p',x.text),node('small','确信度 '+x.confidence+' / 100'));
    for(const e of x.evidence.slice(-3))entry.append(node('p','原话：'+e.quote));
    for(const v of x.revisions.slice(-2))entry.append(node('small','旧认识：'+v.text));
    d.append(entry);
   }
   d.append(node('h3','联机记忆候选'));
   for(const m of r.memories.slice().reverse())d.append(node('p',m.text),node('small','依据：'+m.quote));
   d.append(node('h3','最近认知变化'));
   for(const e of r.events.slice(-5).reverse()){d.append(node('p',e.quote+' · '+(e.decision==='silent'?'选择沉默':'已发送回复')));for(const c of e.changes)d.append(node('small',(c.axis==='trust'?'信任':'好感')+' '+(c.delta>0?'+':'')+c.delta+'：'+c.reason))}
   if(onRemove){const clear=node('button','删除此会话对象的认知');clear.type='button';clear.onclick=async()=>{if(!confirm('删除该角色对此会话对象的本地联机认知？不删除联机聊天。'))return;clear.disabled=true;try{await onRemove(key);render()}catch(e){alert(e.message);clear.disabled=false}};d.append(clear)}
   dialog.append(d);
  }
  const close=node('button','关闭');close.type='button';close.onclick=()=>dialog.close();dialog.append(close);
 }
 dialog.addEventListener('close',()=>dialog.remove(),{once:true});document.body.append(dialog);render();dialog.showModal();
}
export function removeSocialCognition(store,key){
 const branches={...records(store)};delete branches[key];return {version:1,branches};
}
export function removeSocialRole(store,roleId){
 return {version:1,branches:Object.fromEntries(Object.entries(records(store)).filter(([key,r])=>String(r.roleId)!==String(roleId)))};
}
