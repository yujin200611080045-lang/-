import {diningRoutes,diningCollection,diningLife,applyDining,startCook,changeCook} from './phone-couple-dining-life.mjs?v=1';
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const date=x=>Number.isFinite(Date.parse(x))?new Date(x).toLocaleDateString('zh-CN',{month:'long',day:'numeric'}):'';
const option=(x,v)=>'<option'+(x===v?' selected':'')+'>'+esc(x)+'</option>';
const groupKinds={recipes:['想做','做过','失败'],tastes:['喜欢','不喜欢','不确定'],fridge:['便签'],favorites:['想尝试','已尝试']};
const descriptions={recipes:'收藏食材、做法，以及成功或失败的尝试。',tastes:'在相处中慢慢了解彼此。记录可以修正。',fridge:'留一点今天想说的话。', 'food-favorites':'想吃的、吃过的，以及想一起去的地方。',kitchen:'从食材开始，亲手完成一顿虚拟料理。'};
export function mountDiningLife(host,{route,read,commit,roleName,maskName,mealEvidence,openHome,onChat,uid}){
 let editing=null,reply=null,preset=null,busy=false,error='';
 const name=a=>a==='assistant'?roleName:maskName;
 const mutate=async fn=>{if(busy)return;busy=true;error='';try{await commit(s=>{const next=fn(s);if(!next)throw Error('记录已变化或操作不符合当前状态，请刷新后重试');return next});editing=reply=preset=null}catch(e){error=e.message||'保存失败'}finally{busy=false;if(host.isConnected)render()}};
 const stamp=()=>({actor:'user',id:uid(),time:new Date().toISOString()});
 function card(x,rows,collection){
 const parent=x.parentId&&rows.find(n=>n.id===x.parentId),who=esc(name(x.actor)),label=collection==='tastes'?(x.subject==='partner'?'对另一方的观察':'自己的口味')+' · '+x.kind:collection==='fridge'?'':x.kind;
 return '<article class="beDiningLifeEntry" data-actor="'+x.actor+'"><div class="beDiningLifeMeta"><span>'+who+' · '+esc(date(x.time))+'</span><small>'+esc(label)+'</small></div>'+(parent?'<small class="beDiningReply">回复 '+esc(name(parent.actor))+'：'+esc(parent.title)+'</small>':'')+'<h2>'+esc(x.title)+'</h2><p>'+esc(x.content)+'</p>'+(x.ingredients?'<p><small>食材</small> '+esc(x.ingredients)+'</p>':'')+(x.method?'<p><small>做法</small> '+esc(x.method)+'</p>':'')+(x.basis?'<p class="beDiningEvidence">依据：'+esc(x.basis)+'</p>':'')+'<div class="beDiningLifeActions">'+(collection==='fridge'?'<button data-dining-reply="'+esc(x.id)+'">回复</button>':'')+(collection==='recipes'?'<button data-dining-cook="'+esc(x.id)+'">按此食谱做饭</button>':'')+(x.actor==='user'?'<button data-dining-edit="'+esc(x.id)+'">编辑</button><button data-dining-remove="'+esc(x.id)+'">移除</button>':'')+'</div></article>';
 }
 function evidence(){
 const rows=mealEvidence?.()||[];
 if(route==='tastes')return rows.filter(x=>x.kind!=='want').map(x=>'<article class="beDiningEvidenceItem"><small>'+esc(date(x.time))+' · 餐食记录</small><p>'+esc(x.food?x.food+' · '+(x.kind==='loved'?'特别好吃':'特别难吃')+'。'+x.detail:x.text)+'</p></article>').join('');
 if(route==='food-favorites')return rows.filter(x=>x.kind==='want').map(x=>'<article class="beDiningEvidenceItem"><small>角色想尝试 · '+esc(date(x.time))+'</small><p>'+esc(x.food)+' · '+esc(x.detail)+'</p><button data-evidence="'+esc(x.recordId)+'">加入我的收藏</button></article>').join('');
 return '';
 }
 function form(collection,rows){
 const x=editing?rows.find(n=>n.id===editing)||{}:preset||{},parent=reply&&rows.find(n=>n.id===reply);
 return '<form class="beDiningLifeForm"><h2>'+(editing?'编辑记录':parent?'回复 '+esc(name(parent.actor)):'新增'+(collection==='fridge'?'便签':'记录'))+'</h2><label>'+({recipes:'菜名',tastes:'食物或口味',fridge:'便签标题',favorites:'美食或餐厅'}[collection])+'<input name="title" maxlength="100" required value="'+esc(x.title||'')+'"></label>'+(collection!=='fridge'?'<label>状态<select name="kind">'+groupKinds[collection].map(v=>option(v,x.kind)).join('')+'</select></label>':'')+(collection==='tastes'?'<label>记录对象<select name="subject"><option value="self"'+(x.subject!=='partner'?' selected':'')+'>我的口味</option><option value="partner"'+(x.subject==='partner'?' selected':'')+'>对角色口味的观察</option></select></label><label>依据（观察他人时必填）<input name="basis" maxlength="300" value="'+esc(x.basis||'')+'" placeholder="对方说过什么、何时"></label>':'')+'<label>'+({recipes:'心得或想法',tastes:'具体感受',fridge:'留言',favorites:'为什么想尝试 / 尝试后的感受'}[collection])+'<textarea name="content" maxlength="1800" rows="3" required>'+esc(x.content||'')+'</textarea></label>'+(collection==='recipes'?'<label>食材<textarea name="ingredients" maxlength="400" rows="2">'+esc(x.ingredients||'')+'</textarea></label><label>做法<textarea name="method" maxlength="1200" rows="4">'+esc(x.method||'')+'</textarea></label>':'')+'<div class="beDiningLifeActions"><button type="submit">保存</button><button type="button" data-dining-cancel>取消</button></div></form>';
 }
 function kitchenWork(c,i){
 const choices=i===0?c.ingredients.split(/[、，,；;\n]+/).map(x=>x.trim()).filter(Boolean).slice(0,30):i===1?['小火慢煮','中火翻炒','大火快炒']:['简洁摆盘','两人分装','随意装盘'];
 const title=i===0?'点选已处理的食材':i===1?'选择火候': '选择装盘方式';
 return '<div class="beDiningWork" data-work="'+i+'"><div class="beDiningWorkIllustration" data-work-icon="'+i+'" aria-hidden="true"><span></span><i></i><b></b></div><small>'+title+'</small><div class="beDiningWorkOptions">'+choices.map((x,n)=>'<button type="button" data-work-choice="'+n+'" data-choice="'+esc(x)+'" aria-pressed="false">'+esc(x)+'</button>').join('')+'</div><button data-cook-step="'+i+'" disabled>完成'+esc(c.steps[i].label)+'</button></div>';
 }
 function kitchen(l){
 const active=l.cooks.find(x=>x.status==='active'),past=l.cooks.filter(x=>x.status!=='active').slice().reverse(),recipes=l.recipes;
 const progress=active?'<article class="beDiningCooking"><small>正在制作</small><h2>'+esc(active.title)+'</h2><p>'+esc(active.ingredients)+'</p>'+(active.method?'<p>'+esc(active.method)+'</p>':'')+active.steps.map((step,i)=>{const current=!step.doneAt&&active.steps.slice(0,i).every(x=>x.doneAt);return '<div class="beDiningCookStep" data-done="'+!!step.doneAt+'"><span>'+esc(step.label)+'</span><small>'+esc(name(step.actor))+' · '+(step.doneAt?'已完成':current?'待完成':'等待前一步')+'</small>'+(step.note?'<p>'+esc(step.note)+'</p>':'')+(current&&step.actor==='user'?kitchenWork(active,i):current?'<button data-cook-chat>去找'+esc(roleName)+'</button>':'')+'</div>'}).join('')+'<div class="beDiningLifeActions"><button data-cook-solo>我来完成剩余步骤</button><button data-cook-cancel>取消料理</button></div></article>':
 '<form class="beDiningLifeForm" data-cook-start><h2>今天做什么饭</h2>'+(recipes.length?'<label>从食谱选择<select name="recipe"><option value="">自由搭配</option>'+recipes.map(r=>'<option value="'+esc(r.id)+'">'+esc(r.title)+'</option>').join('')+'</select></label>':'')+'<label>料理名称<input name="title" maxlength="100" required value="'+esc(preset?.title||'')+'"></label><label>食材<textarea name="ingredients" maxlength="400" required rows="3" placeholder="自由选择，也可以点选下方食材">'+esc(preset?.ingredients||'')+'</textarea></label><div class="beDiningIngredientChoices">'+['鸡蛋','番茄','米饭','面条','土豆','青菜','蘑菇','豆腐','鸡肉'].map(n=>'<button type="button" data-ingredient="'+n+'">'+n+'</button>').join('')+'</div><label>做法（选填）<textarea name="method" maxlength="1200" rows="3">'+esc(preset?.method||'')+'</textarea></label><label class="beDiningCheck"><input type="checkbox" name="partner"> 和'+esc(roleName)+'分工（等对方自主完成烹饪步骤）</label><button type="submit">开始料理</button></form>';
 return progress+'<div class="beDiningHomeLink"><h2>家园厨房</h2><p>使用家园中实际摆放的炉灶制作家常料理。完成后这里会记录操作，不会把家园的通用料理冒充成上面的自定义食谱。</p><button data-dining-home>进入3D家园</button></div>'+(past.length||l.homeMeals.length?'<h2 class="beDiningHistoryTitle">料理记录</h2>':'')+past.map(c=>'<article class="beDiningLifeEntry"><small>'+esc(date(c.completedAt||c.time))+' · '+(c.status==='completed'?'完成':'已取消')+'</small><h2>'+esc(c.title)+'</h2><p>'+esc(c.ingredients)+'</p><p>'+c.steps.filter(x=>x.doneAt).map(x=>esc(name(x.actor)+' · '+x.label)).join(' / ')+'</p></article>').join('')+l.homeMeals.slice().reverse().map(c=>'<article class="beDiningLifeEntry"><small>'+esc(date(c.time))+' · 家园</small><h2>'+esc(name(c.actor))+'制作了一份家常料理</h2></article>').join('');
 }
 function render(){
 if(!host.isConnected)return;
 const s=read(),l=diningLife(s),collection=diningCollection(route),rows=l[collection]||[];
 const isForm=editing!==null||reply!==null||preset!==null;
 host.innerHTML='<section class="beDiningLife" data-dining-page="'+esc(route)+'"><header><small>OUR KITCHEN</small><h1>'+esc(diningRoutes[route])+'</h1><p>'+esc(descriptions[route])+'</p></header><p role="status" class="beDiningLifeStatus">'+esc(error)+'</p>'+(route==='kitchen'?kitchen(l):'<button class="beDiningAdd" data-dining-add>＋ '+(collection==='fridge'?'留便签':'新增记录')+'</button>'+(isForm?form(collection,rows):'')+(evidence()?'<section class="beDiningEvidenceList"><h2>来自餐食手账</h2>'+evidence()+'</section>':'')+rows.slice().reverse().map(x=>card(x,rows,collection)).join('')+(!rows.length&&!evidence()?'<p class="beDiningEmpty">暂时还没有记录。</p>':''))+'</section>';
 const q=k=>host.querySelector(k),each=(k,fn)=>host.querySelectorAll(k).forEach(b=>b.onclick=()=>fn(b));
 if(route==='kitchen'){
 const f=q('[data-cook-start]');
 if(f){const r=f.elements.recipe;if(r)r.onchange=()=>{const x=l.recipes.find(x=>x.id===r.value);if(x){f.elements.title.value=x.title;f.elements.ingredients.value=x.ingredients||'';f.elements.method.value=x.method||''}};
 each('[data-ingredient]',b=>{const el=f.elements.ingredients;el.value=[el.value.trim(),b.dataset.ingredient].filter(Boolean).join('、').slice(0,400)});
 f.onsubmit=e=>{e.preventDefault();const d=new FormData(f);mutate(s=>startCook(s,{...stamp(),title:d.get('title'),ingredients:d.get('ingredients'),method:d.get('method'),recipeId:d.get('recipe'),partner:d.has('partner')}))}}
 const active=l.cooks.find(x=>x.status==='active');
 each('[data-work-choice]',b=>{const work=b.closest('[data-work]'),i=Number(work.dataset.work),selected=b.getAttribute('aria-pressed')==='true';if(i!==0)work.querySelectorAll('[data-work-choice]').forEach(x=>x.setAttribute('aria-pressed','false'));b.setAttribute('aria-pressed',String(!selected||i!==0));const all=[...work.querySelectorAll('[data-work-choice]')],n=all.filter(x=>x.getAttribute('aria-pressed')==='true').length;work.querySelector('[data-cook-step]').disabled=i===0?n!==all.length:n===0;work.dataset.progress=String(n);});
 each('[data-cook-step]',b=>{if(b.disabled||!active)return;const work=b.closest('[data-work]'),i=Number(b.dataset.cookStep),choices=[...work.querySelectorAll('[data-work-choice][aria-pressed="true"]')].map(x=>x.dataset.choice);mutate(s=>applyDining(s,{type:'cook-step',id:active.id,step:i,content:choices.join('、')},stamp()))});
 each('[data-cook-solo]',()=>mutate(s=>changeCook(s,active.id,'solo',stamp().time)));
 each('[data-cook-cancel]',()=>{if(confirm('取消这次料理？'))mutate(s=>changeCook(s,active.id,'cancel',stamp().time))});
 each('[data-cook-chat]',()=>onChat?.());each('[data-dining-home]',()=>openHome?.());return;
 }
 each('[data-dining-add]',()=>{editing=reply=null;preset={};render();q('form input')?.focus()});
 each('[data-dining-cancel]',()=>{editing=reply=preset=null;render()});
 each('[data-dining-edit]',b=>{editing=b.dataset.diningEdit;reply=null;preset=null;render()});
 each('[data-dining-reply]',b=>{reply=b.dataset.diningReply;editing=null;preset={title:'回复：'+(rows.find(x=>x.id===reply)?.title||'')};render()});
 each('[data-dining-remove]',b=>{if(confirm('移除自己的这条记录？'))mutate(s=>applyDining(s,{type:'dining-remove',collection,id:b.dataset.diningRemove},stamp()))});
 each('[data-evidence]',b=>{const x=(mealEvidence?.()||[]).find(x=>x.recordId===b.dataset.evidence&&x.kind==='want');if(!x)return;editing=reply=null;preset={title:x.food,content:'看到'+roleName+'想尝试：'+x.detail,kind:'想尝试'};render()});
 each('[data-dining-cook]',b=>{const x=rows.find(x=>x.id===b.dataset.diningCook);if(!x)return;mutate(s=>startCook(s,{...stamp(),title:x.title,ingredients:x.ingredients,method:x.method,recipeId:x.id,partner:false})).then(()=>{if(!error&&host.isConnected)host.dispatchEvent(new CustomEvent('be-dining-open-kitchen',{bubbles:true}))})});
 const f=q('form');if(f)f.onsubmit=e=>{e.preventDefault();const d=Object.fromEntries(new FormData(f));const old=rows.find(x=>x.id===editing);mutate(s=>applyDining(s,{type:'dining-record',collection,...d,id:editing||undefined,parentId:reply||old?.parentId},stamp()))};
 }
 render();return {refresh:()=>{if(!busy&&editing===null&&reply===null&&preset===null)render()}};
}
