// Optional declarative archive puzzle: author supplies story and inference graph, not executable code.
const norm=v=>String(v??'').normalize('NFKC').trim().replace(/\s+/g,' ').toLowerCase();
function field(v,max,name){if(typeof v!=='string'||!v.trim()||v.length>max)throw Error('档案引擎：'+name+' 无效');return v.trim()}
function array(v,min,max,name){if(!Array.isArray(v)||v.length<min||v.length>max)throw Error('档案引擎：'+name+' 数量无效');return v}
export function validateArchive(input){
 if(!input||input.version!==1)throw Error('档案引擎：需要 version 1');
 const intro=field(input.intro,1600,'开场及检索规则'),label=field(input.label,40,'检索框名称');
 const records=array(input.records,3,24,'档案').map(r=>({
  id:field(r.id,32,'档案 ID'),key:field(r.key,100,'检索词'),title:field(r.title,100,'档案标题'),body:field(r.body,4000,'档案正文'),
  requires:array(r.requires,0,12,'前置档案').map(x=>field(x,32,'前置 ID')),
  hints:array(r.hints,r.requires.length?2:0,3,'提示').map(x=>field(x,240,'提示')),
  evidence:array(r.evidence,r.requires.length?1:0,12,'推理依据').map(e=>({from:field(e.from,32,'依据来源'),quote:field(e.quote,240,'依据原文')}))
 }));
 const by=new Map(),keys=new Set();
 for(const r of records){if(by.has(r.id)||keys.has(norm(r.key)))throw Error('档案引擎：重复 ID 或检索词');by.set(r.id,r);keys.add(norm(r.key))}
 for(const r of records){
  if(new Set(r.requires).size!==r.requires.length||r.requires.some(id=>!by.has(id)||id===r.id))throw Error('档案引擎：无效前置档案');
  if(r.evidence.some(e=>!r.requires.includes(e.from)||!by.get(e.from).body.includes(e.quote))||r.requires.some(id=>!r.evidence.some(e=>e.from===id)))throw Error('档案引擎：推理依据必须逐一引用前置档案原文');
 }
 const starters=records.filter(r=>!r.requires.length).map(r=>r.id);
 if(!starters.length||starters.length===records.length)throw Error('档案引擎：需要起始档案及隐藏档案');
 const reachable=new Set(starters);let changed=true;
 while(changed){changed=false;for(const r of records)if(!reachable.has(r.id)&&r.requires.every(id=>reachable.has(id))){reachable.add(r.id);changed=true}}
 if(reachable.size!==records.length)throw Error('档案引擎：存在循环或不可达档案');
 const f=input.final;if(!f)throw Error('档案引擎：缺少最终问题');
 const final={question:field(f.question,400,'最终问题'),answers:array(f.answers,1,12,'答案').map(x=>field(x,160,'答案')),requires:array(f.requires,1,24,'结局前置').map(x=>field(x,32,'结局前置 ID')),ending:field(f.ending,2500,'结局')};
 if(final.requires.some(id=>!by.has(id))||!final.requires.some(id=>!starters.includes(id)))throw Error('档案引擎：结局必须依赖有效隐藏档案');
 const palette=input.palette??{},color=(v,fallback)=>typeof v==='string'&&/^#[0-9a-f]{6}$/i.test(v)?v:fallback;
 const theme={background:color(palette.background,'#f6f3ed'),ink:color(palette.ink,'#242727'),accent:color(palette.accent,'#53685e'),font:['serif','sans-serif','monospace'].includes(palette.font)?palette.font:'serif'};
 return {version:1,intro,label,records,starters,final,theme};
}
// This self-contained function runs inside the existing opaque, offline workshop iframe.
function archiveRuntime(game){
 const norm=v=>String(v??'').normalize('NFKC').trim().replace(/\s+/g,' ').toLowerCase();
 const $=id=>document.getElementById(id),by=new Map(game.records.map(r=>[r.id,r])),buttons=new Map();
 let found=new Set(game.starters),active=game.starters[0],done=false,hintLevel=0,ready=false,saving=null,dirty=false,tab='read';
 const questions=game.final.questions??[],answers=[];
 if(questions.length){$('archive-answer').hidden=true;const host=$('archive-question');host.textContent=game.final.question;for(const q of questions){const label=document.createElement('label'),input=document.createElement('input');label.textContent=q.question;input.setAttribute('aria-label',q.question);input.autocomplete='off';input.maxLength=160;input.onchange=()=>{if(ready)void save()};input.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing)$('archive-submit').click()};label.append(input);$('archive-questions').append(label);answers.push(input)}}
 const status=t=>{$('archive-status').textContent=t};
 function switchTab(next){
  tab=next;for(const name of ['read','notes','final']){$('archive-pane-'+name).hidden=name!==next;$('archive-tab-'+name).setAttribute('aria-pressed',String(name===next))}
 }
 function render(){
  const list=$('archive-list');
  for(const r of game.records.filter(r=>found.has(r.id))){
   if(!buttons.has(r.id)){const b=document.createElement('button');b.type='button';b.textContent=game.version===2?r.key+' · '+r.title:r.title;b.onclick=()=>{active=r.id;render();switchTab('read')};buttons.set(r.id,b);list.append(b)}
   buttons.get(r.id).setAttribute('aria-pressed',String(active===r.id));
  }
  const record=by.get(active);if($('archive-title').textContent!==record?.title)$('archive-title').textContent=record?.title??'';if($('archive-body').textContent!==record?.body)$('archive-body').textContent=record?.body??'';
  $('archive-count').textContent='已发现 '+found.size+' / '+game.records.length;
  $('archive-ending').textContent=done?game.final.ending:'';
  $('archive-question').textContent=game.final.question;
  $('archive-answer').disabled=!ready||done;for(const input of answers)input.disabled=!ready||done;$('archive-submit').disabled=!ready||done;
  for(const id of ['archive-search','archive-find','archive-hint','archive-save'])$(id).disabled=!ready;
 }
 function save(){
  if(!ready)return Promise.resolve();dirty=true;
  if(saving)return saving;
  saving=(async()=>{while(dirty){dirty=false;try{await window.workshop.save({v:1,found:[...found],done,notes:$('archive-notes').value.slice(0,1000),...(questions.length?{answers:answers.map(a=>String(a.value).slice(0,160))}:{})});$('archive-save-state').textContent='已保存'}catch{$('archive-save-state').textContent='未保存 · 请在笔记页重试';break}}})().finally(()=>{saving=null});
  return saving;
 }
 $('archive-intro').textContent=game.intro+(game.version===2?'\n\n人物：'+game.people.map(p=>p.id+' '+p.name).join(' · ')+'\n地点：'+game.places.map(p=>p.id+' '+p.name).join(' · ')+(game.times?'\n时间：'+game.times.map(t=>t.id+' '+t.label).join(' · '):''):'');$('archive-search').placeholder=game.label;
 for(const name of ['read','notes','final'])$('archive-tab-'+name).onclick=()=>switchTab(name);
 $('archive-find').onclick=async()=>{
  if(!ready)return;const q=norm($('archive-search').value);
  const r=game.records.find(r=>norm(r.key)===q&&r.requires.every(id=>found.has(id)));
  if(!r){status('没有匹配档案，请检查检索规则与线索。');return}
  const fresh=!found.has(r.id);found.add(r.id);active=r.id;hintLevel=0;$('archive-hinttext').textContent='';render();switchTab('read');status('已打开档案');if(fresh)await save();
 };
 $('archive-search').onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing)$('archive-find').click()};
 $('archive-hint').onclick=()=>{
  const r=game.records.find(r=>!found.has(r.id)&&r.requires.every(id=>found.has(id)));
  if(!r){$('archive-hinttext').textContent='已没有待发现的可达档案，请检查最终问题。';return}
  $('archive-hinttext').textContent=r.hints[Math.min(hintLevel++,r.hints.length-1)];
 };
 $('archive-submit').onclick=async()=>{
  if(!ready||done)return;
  if(!game.final.requires.every(id=>found.has(id))){$('archive-verdict').textContent='目前掌握的档案还不足以得出结论。';return}
  if(questions.length?questions.some((q,i)=>!q.answers.some(a=>norm(a)===norm(answers[i].value))):!game.final.answers.some(a=>norm(a)===norm($('archive-answer').value))){$('archive-verdict').textContent='结论尚不正确，可以继续调查。';return}
  done=true;$('archive-verdict').textContent='调查完成';render();await save();
 };
 $('archive-answer').onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing)$('archive-submit').click()};
 $('archive-save').onclick=save;
 async function load(){
  try{
   const s=await window.workshop.load();
   if(s?.v===1&&Array.isArray(s.found)){
    const wanted=new Set(s.found);let more=true;
    while(more){more=false;for(const r of game.records)if(wanted.has(r.id)&&!found.has(r.id)&&r.requires.every(id=>found.has(id))){found.add(r.id);more=true}}
    done=s.done===true&&game.final.requires.every(id=>found.has(id));if(Array.isArray(s.answers))answers.forEach((a,i)=>a.value=typeof s.answers[i]==='string'?s.answers[i].slice(0,160):'');$('archive-notes').value=typeof s.notes==='string'?s.notes.slice(0,1000):'';
   }
   ready=true;$('archive-retry').hidden=true;status('');render();
  }catch{status('读取存档失败。请重试，避免覆盖原进度。');$('archive-retry').hidden=false}
 }
 $('archive-retry').onclick=load;switchTab('read');render();void load();
}
const archiveInterfaceCSS="/* Compact terminal layout. The author's validated palette remains the source of color. */\nhtml{min-height:100%;color-scheme:dark}body{min-height:100dvh;padding:14px 18px 32px;font-size:14px;line-height:1.65}\nbutton,input,textarea{-webkit-tap-highlight-color:transparent}button:focus,input:focus,textarea:focus{outline:none;box-shadow:none}button:focus-visible,input:focus-visible,textarea:focus-visible{outline:1px solid var(--accent);outline-offset:2px}\n.archive-mast{padding:0 0 12px;margin:0 0 10px;border-bottom:1px solid #8885}.archive-mast b{font:600 11px/1.5 system-ui;letter-spacing:.16em}.archive-mast small{font:11px/1.5 monospace;letter-spacing:.02em;opacity:.85}\n.archive-intro{margin:0 0 13px;padding:0 12px;border:1px solid #8885;border-radius:4px;opacity:1}.archive-intro summary{min-height:38px;font:13px/1.5 system-ui;display:list-item;padding:10px 0;opacity:.85}.archive-intro article{font:12px/1.8 system-ui;opacity:.82;padding:0 0 12px}\n.archive-row{gap:0;border:1px solid #8886;border-radius:4px;overflow:hidden}.archive-row input{font:16px/1.4 monospace;border-radius:0;padding:10px 12px;min-height:44px;background:#8880}.archive-row button{border-radius:0;font:12px/1.4 system-ui;min-height:44px;padding:10px 15px}\n.archive-status{min-height:0;margin:7px 0;font:11px/1.5 system-ui}.archive-status:empty{display:none}\n.archive-nav{margin:12px 0 0;padding:0;display:grid;gap:0;max-height:148px;overflow:auto;border:1px solid #8885;border-radius:4px}\n.archive-nav button{max-width:none;width:100%;text-align:left;min-height:36px;padding:8px 10px;font:12px/1.5 monospace;letter-spacing:0;border-radius:0;background:transparent;border-bottom:1px solid #8883}\n.archive-nav button:last-child{border-bottom:0}.archive-nav button[aria-pressed=true]{background:color-mix(in srgb,var(--accent) 23%,transparent);color:inherit;box-shadow:inset 2px 0 var(--accent);font-weight:600}\n.archive-tabs{position:sticky;top:0;z-index:2;gap:0;margin:13px 0 0;border-bottom:1px solid #8885;background:inherit}.archive-tabs button{border-radius:0;font:12px/1.5 system-ui;min-height:42px;padding:7px 2px}.archive-tabs button[aria-pressed=true]{background:transparent;box-shadow:inset 0 -2px var(--accent);font-weight:600}\n.archive-paper{padding:18px 0 24px;min-height:160px}.archive-paper>small{font:10px/1.5 monospace;opacity:.65;letter-spacing:.15em}.archive-paper h2{font:500 20px/1.4 system-ui;margin:9px 0 14px}.archive-paper article{border-top:1px solid #8884;padding:15px 0;font-size:14px;line-height:1.85}\n.archive-hint{border-top:1px solid #8884;width:100%;text-align:left;font-size:12px}\n#archive-pane-notes,#archive-pane-final{padding:16px 0}textarea{border:1px solid #8885;border-radius:4px}.archive-primary{border-radius:4px}.archive-save{margin-top:8px}\n/* Neutral archive terminal presentation, independent of the author's saved story palette. */\nhtml{background:#181818;color:#ededed;color-scheme:dark}body{--accent:#dedede;background:#181818;color:#ededed;padding:12px 18px 28px}\n.archive-mast{border-color:#ffffff20}.archive-intro,.archive-row,.archive-nav{border-color:#ffffff24;border-radius:3px}.archive-intro{padding:0 11px}.archive-row input{background:#202020;color:#ededed}.archive-row input::placeholder{color:#999}\n.archive-row button,.archive-primary{background:#e5e5e5;color:#171717;font-weight:500}\n.archive-nav{max-height:144px}.archive-nav button{border-color:#ffffff12;color:#bdbdbd;font-weight:400}.archive-nav button[aria-pressed=true]{background:#303030;color:#fff;box-shadow:inset 2px 0 #eee;font-weight:500}\n.archive-tabs{background:#181818;border-color:#ffffff20}.archive-tabs button{color:#aaa}.archive-tabs button[aria-pressed=true]{color:#fff;box-shadow:inset 0 -1.5px #eee}\n.archive-paper h2{font-weight:400;font-size:19px}.archive-paper article{color:#ddd;border-color:#ffffff20;line-height:1.9}.archive-hint{border-color:#ffffff20;color:#aaa}textarea{background:#202020;color:#ededed;border-color:#ffffff24}\n";
export function compileArchive(input){
 const game=input?.version===2?validateNarrativeArchive(input):validateArchive(input),t={...game.theme,background:'#181818',ink:'#ededed',accent:'#dedede'};
 const data=JSON.stringify(game).replace(/</g,'\\u003c').replace(/\u2028/g,'\\u2028').replace(/\u2029/g,'\\u2029');
 return '<style>html{background:'+t.background+';color:'+t.ink+'}body{--accent:'+t.accent+';background:'+t.background+';color:'+t.ink+';font:16px/1.75 '+t.font+';padding:22px 22px 32px;max-width:720px;margin:auto}*{box-sizing:border-box}[hidden]{display:none!important}button,input,textarea{font:inherit;color:inherit;border:0;background:transparent;min-height:44px}button{cursor:pointer;padding:8px 12px}button:disabled{opacity:.4}button:focus-visible,input:focus-visible,textarea:focus-visible{outline:2px solid var(--accent);outline-offset:2px}input,textarea{width:100%;min-width:0;padding:12px 14px;border-radius:12px;background:rgba(127,127,127,.09);font-size:16px}textarea{min-height:180px;resize:vertical}article{white-space:pre-wrap;overflow-wrap:anywhere}h2{font-size:23px;line-height:1.35;font-weight:500;margin:10px 0 20px}small,.archive-kicker{font:11px/1.5 system-ui,sans-serif;letter-spacing:.12em;opacity:.65}.archive-mast{display:flex;justify-content:space-between;align-items:center;gap:12px;margin-bottom:20px}.archive-mast b{font-weight:500;letter-spacing:.18em}.archive-intro{margin:0 0 18px;opacity:.8;font-size:14px;line-height:1.75}.archive-intro summary{cursor:pointer;min-height:44px;display:flex;align-items:center;font-size:13px}.archive-row{display:flex;gap:8px;align-items:center}.archive-row button,.archive-primary{flex:none;background:var(--accent);color:#fff;border-radius:12px;font:500 14px system-ui;padding:12px 18px}.archive-status{font-size:12px;opacity:.7;min-height:18px;margin:6px 0}.archive-nav{display:flex;gap:8px;overflow-x:auto;scrollbar-width:none;margin:4px -22px 18px;padding:0 22px 5px}.archive-nav button{flex:none;max-width:85%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font:13px system-ui;border-radius:18px;background:rgba(127,127,127,.07);min-height:40px}.archive-nav button[aria-pressed=true]{background:var(--accent);color:#fff}.archive-tabs{display:flex;gap:4px;justify-content:space-between;margin:14px 0 22px}.archive-tabs button{flex:1;font:13px system-ui;opacity:.6;border-radius:10px}.archive-tabs button[aria-pressed=true]{opacity:1;background:rgba(127,127,127,.1);font-weight:600}.archive-paper{padding:18px 0 26px;min-height:180px}.archive-paper article{line-height:1.95;font-size:16px}.archive-hint{font:13px system-ui;opacity:.8;padding-left:0}.archive-note{font-size:12px;opacity:.7}.archive-end{margin-top:20px;white-space:pre-wrap}.archive-save{display:flex;align-items:center;gap:12px;margin-top:10px}#archive-hinttext{font-size:14px;opacity:.8;white-space:pre-wrap}'+archiveInterfaceCSS+'#archive-questions label{display:grid;gap:8px;margin:16px 0;font-size:14px}#archive-questions input{border:1px solid #8885;border-radius:4px}#archive-questions:empty{display:none}</style>'+
 '<main><div class="archive-mast"><b class="archive-kicker">ARCHIVE / 档案室</b><small id="archive-count"></small></div><details class="archive-intro"><summary>调查说明</summary><article id="archive-intro"></article></details><div class="archive-row"><input id="archive-search" aria-label="档案检索" autocomplete="off"><button id="archive-find">检索</button></div><p class="archive-status" id="archive-status" role="status"></p><button id="archive-retry" hidden>重试读取存档</button><nav class="archive-nav" id="archive-list" aria-label="已发现档案"></nav><nav class="archive-tabs" aria-label="调查工具"><button id="archive-tab-read">档案阅读</button><button id="archive-tab-notes">调查笔记</button><button id="archive-tab-final">最终推理</button></nav><section id="archive-pane-read" class="archive-paper"><small>DOCUMENT / 阅读记录</small><h2 id="archive-title"></h2><article id="archive-body"></article><button class="archive-hint" id="archive-hint">查看线索提示 ↗</button><p id="archive-hinttext"></p></section><section id="archive-pane-notes" hidden><h2>调查笔记</h2><textarea id="archive-notes" aria-label="调查笔记" maxlength="1000" placeholder="记下日期、人物和线索…"></textarea><div class="archive-save"><button class="archive-primary" id="archive-save">保存笔记</button><small id="archive-save-state"></small></div></section><section id="archive-pane-final" hidden><small>CONCLUSION / 结论</small><h2 id="archive-question"></h2><div id="archive-questions"></div><div class="archive-row"><input id="archive-answer" aria-label="最终结论" autocomplete="off"><button id="archive-submit">提交</button></div><p id="archive-verdict" role="status"></p><article class="archive-end" id="archive-ending"></article></section></main>'+
 '<script>('+archiveRuntime.toString()+')('+data+');</script>';
}
// Only recognize the original engine's exact structural markers; never execute saved code.
export function refreshArchiveHTML(html){
 if(typeof html!=='string'||!html.endsWith(');</script>')||!html.includes('<script>(function archiveRuntime(game){'))return null;
 const legacy=html.startsWith('<style>body{background:')&&html.includes('<main><article id="archive-intro"></article>');
 const current=html.startsWith('<style>html{background:')&&html.includes('id="archive-pane-read"')&&html.includes('id="archive-search"');
 if(!legacy&&!current)return null;
 const i=html.lastIndexOf('})(');if(i<0)return null;
 try{const game=JSON.parse(html.slice(i+3,-11));
  if(game.version===2){const records=new Map(game.records.map(r=>[r.id,r]));return compileArchive({...game,palette:game.theme,scenes:game.scenes.map(scene=>({...records.get(scene.id),...scene}))})}
  return compileArchive({...game,palette:game.theme})
 }catch{return null}
}
// New works use a derived scene address, not authored keyword answers.
export function validateNarrativeArchive(input){
 if(input?.version!==2)throw Error('叙事推理引擎：新作品必须使用 version 2');
 const people=array(input.people,2,8,'人物').map(p=>({id:field(p.id,12,'人物编号'),name:field(p.name,60,'人物名称')}));
 const places=array(input.places,2,8,'地点').map(p=>({id:field(p.id,12,'地点编号'),name:field(p.name,60,'地点名称')}));
 for(const rows of [people,places])if(new Set(rows.map(p=>p.id)).size!==rows.length||rows.some(p=>!/^[A-Z0-9]+$/.test(p.id)))throw Error('编号必须唯一且为大写字母数字');
 const personIds=new Set(people.map(p=>p.id)),placeIds=new Set(places.map(p=>p.id)),occupied=new Set();
 const scenes=array(input.scenes,6,24,'场景'),records=scenes.map(r=>{
  const time=field(r.time,12,'时间编号'),place=field(r.place,12,'地点编号'),cast=array(r.cast,1,8,'在场人物').slice().sort();
  if(!/^\d{2,4}$/.test(time)||!placeIds.has(place)||new Set(cast).size!==cast.length||cast.some(p=>!personIds.has(p)))throw Error('无效的场景时间、地点或人物');
  for(const p of cast){const k=time+':'+p;if(occupied.has(k))throw Error('同一人物不能在同一时间出现在两个场景');occupied.add(k)}
  const key=[time,place,...cast].join('-');
  // Hints are presentation aids, not proof of solvability. Preserve author hints
  // when usable, and fall back to non-answer guidance derived from the evidence.
  const requires=r.requires;
  const supplied=(Array.isArray(r.hints)?r.hints:typeof r.hints==='string'?[r.hints]:[]).filter(h=>typeof h==='string'&&h.trim()).map(h=>h.trim().slice(0,240)).filter(h=>!h.toUpperCase().includes(key)).slice(0,3);
  const hints=Array.isArray(requires)&&requires.length?supplied.length>=2?supplied:[...supplied,...['重新阅读已经发现的相关场景，注意人物的约定和行动。','分别确定时间、地点及所有在场人物，再按编号规则组合文件名。'].slice(0,2-supplied.length)]:[];
  return {id:r.id,key,title:r.title,body:r.body,requires,hints,evidence:r.evidence,time,place,cast};
 });
 const game=validateArchive({version:1,intro:input.intro,label:'时间-地点-人物（按编号排序）',records,final:input.final,palette:input.palette});
 if(game.starters.length<2||!game.records.some(r=>r.requires.length>=2))throw Error('需要两个起始场景和至少一处交叉推理');
 const hidden=game.records.filter(r=>r.requires.length);
 for(const target of hidden){if(game.records.some(r=>r.id!==target.id&&r.body.toUpperCase().includes(target.key)))throw Error('正文不得直接给出隐藏场景的完整文件名');}
 return validateArchiveDepth(input,{...game,version:2,people,places,scenes:records.map(r=>({id:r.id,time:r.time,place:r.place,cast:r.cast}))});
}

// Enhanced content contract is opt-in for stored v2 archives; newly generated
// archives request it explicitly. Keep the old save schema and scene IDs.
export function validateArchiveDepth(input,game){
 if(input.depth!==1)return game;
 if(game.records.length<10)throw Error('深度档案至少需要10份记录');
 if(new Set(game.records.map(r=>r.body.trim())).size!==game.records.length)throw Error('不同档案不得重复同一份正文');
 const by=new Map(game.records.map(r=>[r.id,r])),raw=new Map(input.scenes.map(r=>[r.id,r]));
 const times=array(input.times,4,24,'时间表').map(t=>({id:field(t.id,12,'时间编号'),label:field(t.label,80,'明确时间')}));
 if(times.some(t=>!/^\d{2,4}$/.test(t.id))||new Set(times.map(t=>t.id)).size!==times.length||new Set(times.map(t=>t.label)).size!==times.length||game.scenes.some(r=>!times.some(t=>t.id===r.time)))throw Error('时间表必须唯一并覆盖全部场景');
 const timeMap=new Map(times.map(t=>[t.id,t.label])),places=new Map(game.places.map(p=>[p.id,p.name])),people=new Map(game.people.map(p=>[p.id,p.name]));
 const scenes=game.scenes.map(scene=>{
  const source=raw.get(scene.id),record=by.get(scene.id);
  const length=record.body.replace(/\s/g,'').length;
  if(length<120)throw Error('档案 '+scene.id+' 正文过短（至少120字）');
  if(!record.body.includes('\n'))throw Error('档案 '+scene.id+' 需要分段原始记录');
  if(!record.requires.length)return {...scene,proof:[]};
  const proof=array(source.proof,3,16,'地址证据').map(p=>{
   const axis=field(p.axis,12,'证据维度'),value=field(p.value,12,'证据值'),from=field(p.from,32,'证据来源'),quote=field(p.quote,240,'证据原文'),reason=field(p.reason,200,'推导理由');
   const expected=axis==='time'?timeMap.get(value):axis==='place'?places.get(value):axis==='person'?people.get(value):null;
   if(!expected||!record.requires.includes(from)||!by.get(from)?.body.includes(quote))throw Error('档案 '+scene.id+' 地址证据引用无效');
   // Require literal grounding for the declared address component. This is
   // deliberately conservative, not a semantic proof of the story.
   if(!quote.includes(expected))throw Error('档案 '+scene.id+' 地址证据须包含明确的时间、地点或人物名称');
   if(axis==='time'&&value!==scene.time||axis==='place'&&value!==scene.place||axis==='person'&&!scene.cast.includes(value))throw Error('档案 '+scene.id+' 地址证据与目标不符');
   return {axis,value,from,quote,reason};
  });
  if(!proof.some(p=>p.axis==='time'&&p.value===scene.time)||!proof.some(p=>p.axis==='place'&&p.value===scene.place)||scene.cast.some(id=>!proof.some(p=>p.axis==='person'&&p.value===id)))throw Error('档案 '+scene.id+' 必须覆盖时间、地点和全部在场人物');
  return {...scene,proof};
 });
 if(scenes.filter(s=>new Set(s.proof.map(p=>p.from)).size>=2).length<3)throw Error('至少三份隐藏档案需要跨档案地址证据');
 const questions=array(input.final.questions,3,6,'最终推理分项').map(q=>{
  const question=field(q.question,400,'分项问题'),answers=array(q.answers,1,8,'分项答案').map(a=>field(a,160,'答案'));
  const evidence=array(q.evidence,2,8,'结论证据').map(e=>({from:field(e.from,32,'来源'),quote:field(e.quote,240,'原文')}));
  if(new Set(evidence.map(e=>e.from)).size<2||evidence.some(e=>!by.get(e.from)?.body.includes(e.quote)||!game.final.requires.includes(e.from)))throw Error('每项最终推理至少引用两份结局所需档案的真实原文');
  return {question,answers,evidence};
 });
 if(new Set(questions.map(q=>q.question)).size!==questions.length)throw Error('最终推理问题不得重复');
 if(game.final.ending.replace(/\s/g,'').length<240)throw Error('结局需要至少240字的完整因果复盘');
 return {...game,depth:1,times,scenes,final:{...game.final,questions}};
}
export const ARCHIVE_GUIDE= "内置叙事推理引擎：新作品只能使用 archive.version=2，不再使用关键词寻宝。先写完整因果故事及人物行动时间线，再拆成独立现场记录。每个文件的地址由引擎从时间编号、地点编号、在场人物编号（排序）推导；不能自行指定 key，也不能在正文直接给出隐藏文件完整地址或用【关键词】让玩家照抄。玩家依据不同现场的对话、约定、行动、缺席、时间差和矛盾交叉推断下一份记录。输出 title、description、creative、archive={version:2,intro:开场及如何使用编号规则,people:[{id:\"A\",name:\"人物名称\"}],places:[{id:\"ST\",name:\"地点名称\"}],scenes:[{id:\"唯一内部ID\",time:\"01\",place:\"ST\",cast:[\"A\",\"B\"],title:\"档案标题\",body:\"现场对话或原始记录\",requires:[\"前置场景ID\"],hints:[\"方向提示\",\"进一步提示\"],evidence:[{from:\"前置场景ID\",quote:\"该场景中真实的逐字线索\"}]}],final:{question:\"需要综合事件的最终问题\",answers:[\"可接受答案\"],requires:[\"结局所需场景ID\"],ending:\"结局正文\"},palette:{background:\"#f6f3ed\",ink:\"#242727\",accent:\"#53685e\",font:\"serif\"}}。旧版6至24个场景仅供兼容。新作必须额外输出 archive.depth:1，建议12至18个场景，至少10个。每份正文至少120个非空白字符并换行分段，核心档案建议300至600字，包含多轮对话或有时间戳的原始记录、人物各自语气、动作与物证；避免摘要式旁白及无意义凑字。先在本次生成内部确定唯一真相、逐时人物行动和物件流转、知情范围、证词可信度，检查时间顺序与因果，人物不得知道未见未闻之事。允许有依据的谎言、误会和红鲱鱼，结局必须解释矛盾。archive.times:[{id:\"01\",label:\"23:00\"}]，列出所有时间编号及唯一明确时间，跨日写明日期；玩家可见。每个隐藏场景额外提供 proof:[{axis:\"time|place|person\",value:\"对应编号\",from:\"前置ID\",quote:\"逐字原文\",reason:\"如何推导\"}]，覆盖时间、地点、每一个在场人物；引用必须包含时间表 label、地点名或人物名，且在前置正文中真实出现。起始场景 proof:[]。至少三份隐藏档案的地址证据来自两份以上前置档案。不要直接拼出完整地址；通过分散线索、行动约定与实际到场证据推断，不以猜编号代替推理。final 保留 question、answers、requires、ending，额外 questions:[{question:\"具体问题\",answers:[\"简明标准答案\",\"等价说法\"],evidence:[{from:\"档案ID\",quote:\"真实原文\"}]}]，3至6个不同问题，分别覆盖人物、时间、过程、动机或关键矛盾（依题材选择），每项引用至少两份 final.requires 中的档案；ending 至少240字，详细解释因果与误导。最终输出前在同一次请求内模拟从起点到结局的调查，确认每步地址唯一可推、没有未公开线索和无解释矛盾。起始场景 requires:[]、hints:[]、evidence:[]；隐藏场景必须提供全部前置的原文证据，hints 建议两条不直接揭露文件名的提示，缺少提示由引擎补充。至少两个起始场景，至少一个隐藏场景必须结合多个前置场景；每个前置引用真实原文。相同时间人物不能同时出现在不同地点。引擎自动生成文件地址，例如 01-ST-A-B。开场提供人物和地点编号规则，不公开隐藏场景组合。隐藏场景要能从原始对话推导出时间、地点、在场人物，而非随机猜测。逐步揭露故事，不把剧情写成提示词清单。自由HTML作品仍可用，但选择此引擎就必须输出 version 2。题材、人物、审美和难度由创作者决定。";
