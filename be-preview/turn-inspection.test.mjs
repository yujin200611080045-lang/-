import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import test from 'node:test';
const src=readFileSync(new URL('./phone-core-legacy.js',import.meta.url),'utf8');
const helpers=src.slice(src.indexOf('const beTurnInspectors='),src.indexOf('function beVoiceMetricsMarkup'));
const inspect=new Function('esc',helpers+';return {beInspectStart,beInspectRequest,beInspectUsage,beInspectFinish,beInspectMarkup,beInspectTotal}') (String);
test('per-turn model counts and private preview isolation',()=>{
 const run=(roll,aux=[])=>{
 const metrics={},cog={context:{},replyCoverage:{roleSource:{persona:'private-persona'},inspectNames:['人格']}};
 inspect.beInspectStart(cog,metrics,roll);
 for(const kind of [...aux,'chat']){
 inspect.beInspectRequest(metrics,kind,[{role:'system',content:'【人格】private-persona\n【本轮认知上下文】\n'+JSON.stringify({personalLife:{shares:[{status:'pending'}]}})},{role:'user',content:[{type:'text',text:'private-user'},{type:'image_url',image_url:{url:'private-url'}}]}]);
 inspect.beInspectUsage(metrics,{usage:{prompt_tokens:10,completion_tokens:5}});
 }
 const message={};inspect.beInspectFinish(metrics,message,{parse:'ok',delta:{life_update:{share:{action:'keep'}}}});
 const d=message.turnInspection;
 assert.equal(d.persona,1);assert.equal(d.life[2],1);assert.equal(d.input,(aux.length+1)*10);assert.equal(inspect.beInspectTotal(metrics),aux.length+1);
 assert(!JSON.stringify(message).includes('private-'));
 return message;
 };
 const old=run(false),now=run(true,['chat-vision','chat-search-plan','chat','chat-phone-action']);
 assert.deepEqual(now.turnInspection.counts,[2,1,1,1]);assert.deepEqual(old.turnInspection.counts,[1,0,0,0]);
 const html=inspect.beInspectMarkup(now,{status:'failed'});assert.match(html,/未成功提交/);assert.match(html,/重 roll/);assert.match(html,/超出单次/);assert.match(html,/data-turn-preview/);
 assert.doesNotMatch(inspect.beInspectMarkup(structuredClone(now),{status:'partial'}),/data-turn-preview/);
 run(false);run(false);assert.doesNotMatch(inspect.beInspectMarkup(old,{status:'applied'}),/data-turn-preview/);
 assert.equal(inspect.beInspectMarkup({},{}),'');
});

test('request boundary counts auxiliary calls with no usage and renders media as text only',async()=>{
 const request=src.slice(src.indexOf('async function requestDirect('),src.indexOf('async function sendMessage('));
 const api=new Function('fetch','document',helpers+'\n'+request+
 '\nconst keys={},view="home",usageFor=()=>[],beChatMutation=f=>f(),save=async()=>{},styleLabUsage=()=>({}),styleLabRequestBody=(p,messages)=>({messages});return {requestDirect,beInspectStart,beInspectFinish,beBindTurnPreview}')(
 async()=>({ok:true,json:async()=>({choices:[{message:{content:'ok'}}]})}),{createElement:()=>({children:[],style:{},append(x){this.children.push(x)}})});
 const metrics={},m={},p={url:'https://example.invalid',model:'mock'};
 api.beInspectStart({context:{}},metrics,false);
 for(const kind of ['chat-vision','chat-search-plan','chat','chat-phone-action']){
  const opts=kind==='chat'?{metrics}:{turnOwner:metrics};
  await api.requestDirect(p,[{role:'user',content:[{type:'text',text:'<img>你好'},{type:'image_url',image_url:{url:'hidden'}}]}],kind,1,null,{...opts,chatScope:'pair',silent:true});
 }
 api.beInspectFinish(metrics,m,{parse:'ok'});
 assert.deepEqual(m.turnInspection.counts,[1,1,1,1]);assert.equal(m.turnInspection.usage,0);
 const box={open:true,children:[{}],append(x){this.children.push(x)}};
 api.beBindTurnPreview({querySelector:()=>box},m);box.ontoggle();
 const row=box.children[1];row.open=true;row.ontoggle();
 assert.equal(row.children[1].textContent,'<img>你好\n[媒体省略]');
});
