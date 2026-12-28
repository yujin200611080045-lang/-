import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=name=>readFileSync(new URL(name,import.meta.url),'utf8');
test('hub and offstage share boot module URLs for cognition and offline',()=>{
 const boot=read('phone-boot.mjs');
 for(const [parent,child] of [['cognitive-hub','cognitive-core'],['phone-offstage','phone-offline']]){
  const spec=source=>source.match(new RegExp("from ['\"](\\./"+child+"\\.mjs[^'\"]*)['\"]"))?.[1];
  assert.ok(spec(boot),child);
  assert.equal(spec(read(parent+'.mjs')),spec(boot));
 }
});
test('optional UI entry points stay outside static boot imports',()=>{
 const boot=read('phone-boot.mjs');
 for(const page of ['phone-profile-page','phone-chat-settings-page','phone-settings-page','phone-games-page','phone-video-settings','phone-image-settings','phone-couple-pet-ui','cognitive-hub']){
  assert.ok(boot.includes("import('./"+page+".mjs?"),page);
  assert.ok(!boot.includes("from './"+page+".mjs"),page);
 }
});

import vm from 'node:vm';
test('chat settings loading screen preserves draft on back and ignores stale completion after re-entry',async()=>{
 const core=read('phone-core-legacy.js');
 const fn=name=>core.slice(core.indexOf('function '+name+'('),core.indexOf('\n}',core.indexOf('function '+name+'('))+2);
 let mounted=0,resolve;
 const job=new Promise(r=>resolve=r);
 const input={value:'草稿'};
 const shell={replaceChildren(root){if(this.root)this.root.isConnected=false;this.root=root;root.isConnected=true}};
 const ctx=vm.createContext({shell,document:{createElement:()=>({})},view:'chat',socialSwitchSaving:false,db:{cid:'c',mid:'m'},$:()=>input});
 ctx.openApp=v=>{ctx.view=v;input.value='';shell.replaceChildren({})};
 vm.runInContext([fn('openChatSettings'),fn('closeChatSettings'),fn('beLoadOptionalPage')].join('\n'),ctx);
 ctx.load=()=>job;ctx.render=()=>mounted++;
 const enter=()=>vm.runInContext("openChatSettings();beLoadOptionalPage('chatsettings','聊天设置',load,render)",ctx);
 enter();assert.match(shell.root.innerHTML,/closeChatSettings\(\)/);
 ctx.closeChatSettings();assert.equal(input.value,'草稿');
 enter();resolve();await new Promise(r=>setImmediate(r));
 assert.equal(mounted,1);
 ctx.db.mid='other';ctx.closeChatSettings();assert.equal(input.value,'');
});

test('desktop waits for the chosen app, drops stale taps and retains synchronous motion permission',async()=>{
 const core=read('phone-core-legacy.js');
 let ready,press,timer,loads=0;
 const job=new Promise(resolve=>ready=resolve);
 const root={isConnected:true,addEventListener:(name,fn)=>{if(name==='pointerdown')press=fn}};
 const ctx={window:{__beLoadGames:()=>{loads++;return job}},view:'home',setTimeout:fn=>timer=fn,clearTimeout:()=>{}};
 const launch=vm.runInNewContext(core.slice(core.indexOf('function beDesktopLaunch('),core.indexOf('function beHomePage()'))+'beDesktopLaunch',ctx)(root);
 const button=beApp=>({dataset:{beApp},style:{},setAttribute(){},removeAttribute(){}});
 const game=button('game'),calls=[];
 press({target:{closest:()=>game}});
 assert.equal(loads,1);
 launch(game,()=>calls.push('stale'));
 assert.deepEqual(calls,[]);
 launch(button('homestead'),()=>calls.push('motion'));
 assert.deepEqual(calls,['motion']);
 launch(game,()=>calls.push('game'));
 ready();await job;timer();
 assert.deepEqual(calls,['motion','game']);
 launch(game,()=>calls.push('slow'));timer();await job;
 assert.deepEqual(calls,['motion','game','slow']);
 root.isConnected=false;
 launch(game,()=>calls.push('gone'));await job;
 assert.equal(calls.length,3);
});
