import {CognitiveCore} from './cognitive-core.mjs?v=2';

const modules=[
 ['personality','人格','◈'],['memory','记忆','◇'],['emotion','情绪','∿'],['relationships','关系','∞'],
 ['motivation','动机','↗'],['self','自我认知','◎'],['subconscious','潜在认知','◐'],['log','认知日志','≡'],
];
const titles={fast:'快速认知',consolidate:'经历整合候选',reflect:'深层反思候选'};
const date=value=>value?new Date(value).toLocaleString('zh-CN'):'尚未形成';
const empty='尚未形成';
function node(tag,value,className){
 const el=document.createElement(tag);
 if(value)el.textContent=value;
 if(className)el.className=className;
 return el;
}
function button(value,fn){
 const el=node('button',value);el.type='button';el.onclick=fn;return el;
}
function picker(label,rows,value,fn){
 const wrap=node('label',label),select=node('select');
 for(const row of rows)select.add(new Option(row.name,row.id,false,row.id===value));
 select.onchange=()=>fn(select.value);
 wrap.append(select);return wrap;
}
function block(label,content){
 const section=node('section',null,'beCogCard');
 section.append(node('h3',label),...(typeof content==='string'?[node('p',content)]:content));
 return section;
}
function entries(rows,format){
 return rows.length?rows.slice().reverse().map(format):[node('p',empty)];
}
function evidence(row){
 return node('small','依据：'+row.basis+' · 事件 '+row.eventId);
}
function detail(row,summary){
 const item=node('article',null,'beCogEntry');
 item.append(node('strong',row.text),evidence(row));
 if(summary)item.append(node('p',summary));
 return item;
}
function axes(rows){
 return entries(rows,row=>{
  const item=node('article',null,'beCogEntry');
  item.append(node('strong',row.label+' '+(row.value>0?'+':'')+row.value),
   node('p',row.reason),node('small','事件 '+row.eventId));
  return item;
 });
}

export function mountCognitiveHub(root,{roles,masks,selected,scopeFor,read,legacy,toggle}){
 function paint(){
  const role=roles.find(item=>item.id===selected.roleId)??roles[0];
  const mask=masks.find(item=>item.id===selected.maskId)??masks[0];
  if(!role||!mask){root.replaceChildren(block('认知中枢','尚无可查看的角色或面具。'));return}
  const scope=scopeFor(role,mask),view=CognitiveCore.view(read(),scope,role.prompt);
  const head=node('div',null,'beCogPickers');
  head.append(picker('角色 / 分支',roles,role.id,id=>{selected.roleId=id;paint()}),
   picker('对话对象',masks,mask.id,id=>{selected.maskId=id;paint()}));
  if(selected.module){
   const [,label]=modules.find(([key])=>key===selected.module);
   const bar=node('div',null,'beCogDetailHead');
   bar.append(button('‹ 中枢',()=>{selected.module='';paint()}),node('h2',label));
   root.replaceChildren(head,bar,...sections(selected.module,view,role,mask,scope));
   return;
  }
  const hero=node('div',null,'beCogHero');
  const orb=node('div',null,'beCogOrb');
  orb.setAttribute('aria-hidden','true');
  orb.append(node('span','◈'));
  for(let index=0;index<modules.length;index++){
   const ray=node('i');
   ray.style.setProperty('--be-cog-ray',index*45+'deg');
   orb.append(ray);
  }
  hero.append(orb,node('h1','认知中枢'),node('p',view.state.updatedAt?'状态版本 '+view.version+' · '+date(view.state.updatedAt):'当前对话的认知状态尚未形成'));
  const status=node('p',null,'beCogStatus');status.setAttribute('role','status');
  const toggleButton=button(view.enabled?'关闭认知实验':'开启认知实验',async()=>{
   toggleButton.disabled=true;
   try{await toggle(scope,!view.enabled);if(root.isConnected)paint()}
   catch(error){status.textContent=error.message;toggleButton.disabled=false}
  });
  toggleButton.setAttribute('aria-pressed',String(view.enabled));
  const setting=block('N2 认知实验',[node('p','仅对所选角色分支和面具生效。使用同一次回复生成，现有正式提示词继续保留。'),toggleButton,status]);
  const links=node('nav',null,'beCogLinks');links.setAttribute('aria-label','认知模块');
  for(const [key,label,icon] of modules){
   const item=button('',()=>{selected.module=key;paint()});
   const glyph=node('span',icon);glyph.setAttribute('aria-hidden','true');
   item.append(glyph,node('span',label));links.append(item);
  }
  root.replaceChildren(head,hero,links,setting);
 }
 function sections(module,view,role,mask,scope){
  const {state}=view;
  if(module==='personality')return [block('角色基础设定',view.personality||empty),block('人格变更','核心人格沿用角色卡设定。')];
  if(module==='memory')return [block('事件关联记忆',entries(state.memory,row=>detail(row))),
   block('既有长期记忆',entries(legacy(scope),row=>node('p',row.text)))];
  if(module==='emotion')return [block('即时情绪',axes(state.emotion)),block('持续心境',axes(state.mood)),block('身体状态',state.body||empty)];
  if(module==='relationships')return [block('当前对象 · '+mask.name,axes(state.relationships)),block('状态范围','关系变化仅在这个角色分支与所选面具的对话中累积。')];
  if(module==='motivation')return [block('需求与目标',axes(state.motivation))];
  if(module==='self')return [block('自我认知候选',entries(state.self,row=>detail(row)))];
  if(module==='subconscious')return [block('潜在认知候选',entries(state.subconscious,row=>detail(row,
   '强度 '+row.strength+' · 置信 '+row.confidence+' · 自我察觉 '+row.awareness+' · '+(row.converted?'已转化':'待整合'))))];
  const index=new Map(view.events.map(event=>[event.id,event]));
  return [block('活跃 / 未解决事件',state.unresolved.length?state.unresolved.join(' · '):empty),
   block('事件与版本',entries(view.history,row=>{
    const e=index.get(row.eventId);
    if(!e)return node('p','事件档案不可用');
    const item=node('details',null,'beCogEntry');
    const changes=[['情绪',e.emotion],['心境',e.mood],['关系',e.relationship],['动机',e.motivation]]
     .flatMap(([label,rows])=>rows.map(change=>node('p',label+' · '+change.label+' '+(change.delta>0?'+':'')+change.delta+' · '+change.reason)));
    item.append(node('summary','V'+row.version+' · '+(e.source==='chat'?'聊天':e.source)+' · '+date(e.time)+(row.needsRecompute?' · 待重新计算':'')),
     node('p','事件 '+e.id+(e.closed?' · 已结束':' · 进行中')),
     ...e.observed.map(fact=>node('p',(fact.actor==='role'?role.name:fact.actor==='mask'?mask.name:'转述')+'：'+fact.text)),
     node('p','主观理解：'+(e.understanding||empty)),
     ...changes,
     ...(e.memory?[node('small','关联记忆 '+e.memory)]:[]),
     ...(e.importance!==null?[node('small','重要程度 '+e.importance)]:[]),
     node('small','关联消息：'+(e.messageIds.join(' · ')||'无')+' · 调度：'+row.queues.map(key=>titles[key]).join(' / ')));
    return item;
   }))];
 }
 paint();
}
