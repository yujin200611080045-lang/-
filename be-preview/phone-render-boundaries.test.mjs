import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const core=readFileSync(new URL('./phone-core-legacy.js',import.meta.url),'utf8');
test('render dispatch prepares resources before routing and preserves the private-chat fallback',()=>{
 const start=core.indexOf('function renderApp(){'),end=core.indexOf('function bePrepareAppRender(){',start);
 assert.ok(start>=0&&end>start);
 const events=[],ctx=vm.createContext({view:'home',bePrepareAppRender:()=>events.push('prepare'),beHomePage:()=>events.push('home'),beHomesteadPage:()=>events.push('homestead'),beOfflinePage:()=>events.push('offline'),beRenderPrivateChatPage:()=>events.push('chat')});
 vm.runInContext(core.slice(start,end),ctx);
 for(const [view,expected] of [['home','home'],['homestead','homestead'],['offlinechat','offline'],['chat','chat']]){
  events.length=0;ctx.view=view;ctx.renderApp();assert.deepEqual(events,['prepare',expected]);
 }
});
