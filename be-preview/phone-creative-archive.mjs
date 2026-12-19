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
 const $=id=>document.getElementById(id),by=new Map(game.records.map(r=>[r.id,r]));
 let found=new Set(game.starters),active=game.starters[0],done=false,hintLevel=0,notes='',ready=false,busy=false;
 const status=t=>{$('archive-status').textContent=t};
 function render(){
  const list=$('archive-list');list.replaceChildren();
  for(const r of game.records.filter(r=>found.has(r.id))){const b=document.createElement('button');b.type='button';b.textContent=r.title;b.setAttribute('aria-pressed',String(active===r.id));b.onclick=()=>{active=r.id;render()};list.append(b)}
  const record=by.get(active);$('archive-title').textContent=record?.title??'';$('archive-body').textContent=record?.body??'';
  $('archive-count').textContent='已发现 '+found.size+' / '+game.records.length;
  $('archive-ending').textContent=done?game.final.ending:'';
  $('archive-question').textContent=game.final.question;
  $('archive-answer').disabled=!ready||busy||done;$('archive-submit').disabled=!ready||busy||done;
  for(const id of ['archive-search','archive-find','archive-hint','archive-save'])$(id).disabled=!ready||busy;
 }
 async function save(){
  if(!ready||busy)return;busy=true;render();
  try{await window.workshop.save({v:1,found:[...found],done,notes:$('archive-notes').value.slice(0,1000)});status('进度已保存')}
  catch{status('进度未保存，请稍后重试。')}
  finally{busy=false;render()}
 }
 $('archive-intro').textContent=game.intro;$('archive-search').placeholder=game.label;
 $('archive-find').onclick=async()=>{
  if(!ready||busy)return;const q=norm($('archive-search').value);
  const r=game.records.find(r=>norm(r.key)===q&&r.requires.every(id=>found.has(id)));
  if(!r){status('没有匹配档案，请检查检索规则与线索。');return}
  const fresh=!found.has(r.id);found.add(r.id);active=r.id;hintLevel=0;$('archive-hinttext').textContent='';render();status('已打开档案');if(fresh)await save();
 };
 $('archive-search').onkeydown=e=>{if(e.key==='Enter')$('archive-find').click()};
 $('archive-hint').onclick=()=>{
  const r=game.records.find(r=>!found.has(r.id)&&r.requires.every(id=>found.has(id)));
  if(!r){$('archive-hinttext').textContent='已没有待发现的可达档案，请检查最终问题。';return}
  $('archive-hinttext').textContent=r.hints[Math.min(hintLevel++,r.hints.length-1)];
 };
 $('archive-submit').onclick=async()=>{
  if(!ready||busy||done)return;
  if(!game.final.requires.every(id=>found.has(id))){status('目前掌握的档案还不足以得出结论。');return}
  if(!game.final.answers.some(a=>norm(a)===norm($('archive-answer').value))){status('结论尚不正确，可以继续调查。');return}
  done=true;render();await save();
 };
 $('archive-answer').onkeydown=e=>{if(e.key==='Enter')$('archive-submit').click()};
 $('archive-save').onclick=save;
 async function load(){
  try{
   const s=await window.workshop.load();
   if(s?.v===1&&Array.isArray(s.found)){
    const wanted=new Set(s.found);let more=true;
    while(more){more=false;for(const r of game.records)if(wanted.has(r.id)&&!found.has(r.id)&&r.requires.every(id=>found.has(id))){found.add(r.id);more=true}}
    done=s.done===true&&game.final.requires.every(id=>found.has(id));notes=typeof s.notes==='string'?s.notes.slice(0,1000):'';
   }
   $('archive-notes').value=notes;ready=true;$('archive-retry').hidden=true;status('');render();
  }catch{status('读取存档失败。请重试，避免覆盖原进度。');$('archive-retry').hidden=false}
 }
 $('archive-retry').onclick=load;render();void load();
}
export function compileArchive(input){
 const game=validateArchive(input),t=game.theme;
 const data=JSON.stringify(game).replace(/</g,'\\u003c').replace(/\u2028/g,'\\u2028').replace(/\u2029/g,'\\u2029');
 return '<style>body{background:'+t.background+';color:'+t.ink+';font:16px/1.7 '+t.font+';padding:20px;max-width:760px;margin:auto}h2{font-size:22px;font-weight:500}button,input,textarea{font:inherit;color:inherit;border:1px solid currentColor;border-radius:3px;background:transparent;padding:10px;min-height:44px}button{cursor:pointer}button:disabled{opacity:.45}input,textarea{width:100%;min-width:0}textarea{min-height:100px}article{white-space:pre-wrap;overflow-wrap:anywhere}section{margin:24px 0}nav{display:flex;flex-wrap:wrap;gap:8px}button[aria-pressed=true]{background:'+t.accent+';color:#fff}#archive-status,#archive-hinttext{font-size:14px;white-space:pre-wrap}#archive-ending{white-space:pre-wrap}.archive-row{display:flex;gap:8px;align-items:center}.archive-row button{flex:none}</style>'+
 '<main><article id="archive-intro"></article><section><small id="archive-count"></small><div class="archive-row"><input id="archive-search" aria-label="档案检索" autocomplete="off"><button id="archive-find">检索</button></div><p id="archive-status" role="status"></p><button id="archive-retry" hidden>重试读取存档</button><nav id="archive-list" aria-label="已发现档案"></nav></section><section><h2 id="archive-title"></h2><article id="archive-body"></article></section><section><button id="archive-hint">线索提示</button><p id="archive-hinttext"></p></section><section><label for="archive-notes">调查笔记</label><textarea id="archive-notes" maxlength="1000"></textarea><button id="archive-save">保存进度与笔记</button></section><section><h2>最终推理</h2><p id="archive-question"></p><div class="archive-row"><input id="archive-answer" aria-label="最终结论" autocomplete="off"><button id="archive-submit">提交</button></div><article id="archive-ending"></article></section></main>'+
 '<script>('+archiveRuntime.toString()+')('+data+');</script>';
}
export const ARCHIVE_GUIDE='可选档案推理引擎：适合 Type Help 式信息关联检索，但不是默认形式。若选择它，不输出 html，改为 archive 对象（仍输出 title、description、creative）。archive={version:1,intro:开场与明确的检索规则,label:检索字段提示,records:[{id:唯一内部ID,key:可由线索推导的检索词,title:档案名,body:完整档案正文,requires:[前置档案ID],hints:[逐级提示1,提示2],evidence:[{from:前置档案ID,quote:该档案正文中的逐字线索}]}],final:{question:最终推理问题,answers:[可接受答案],requires:[结局所需档案ID],ending:结局正文},palette:{background:"#f6f3ed",ink:"#242727",accent:"#53685e",font:"serif"}}。3至24个档案，requires为空的是开局自动开放档案，其他档案须有前置、至少两条逐级提示、每个前置档案的逐字证据引用；不得循环依赖。检索词支持空格分隔的组合字段，不区分大小写，输入须与规范格式一致；开场教会玩家格式，但不直接公布答案。最终问题必须依赖至少一个隐藏档案。先设计真实故事因果和线索交叉推理，再填档案；不是把完整检索词逐个直接给玩家，不靠猜随机密码，不把谜底写进简介。角色决定主题、检索语法、线索结构、叙事、难度和配色，允许自由HTML创作，不得把引擎当作固定人格模板。系统负责离线检索、依赖检查、提示和存档。';
