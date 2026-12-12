import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import * as api from './phone-desktop.mjs';
import {serializePhoneSnapshot} from './phone-save-pack.mjs';

const image='data:image/png;base64,'+'ABCD'.repeat(1000);
const base=()=>api.normalizeDesktop({
 pages:[['snowflake-a','photo-h-a','peaceapple-a','candy-a','strip-a','weather','todo','courses','weatherorb','portraitfade'],['social']],
 style:'vellum',grid:[{id:'photo-h-a',page:0,row:0,col:0,cols:2,rows:1}],dock:['social'],
 photos:{'photo-h-a':{photo:image,opacity:.35,radius:7}},strips:{'strip-a':{photo:image,fade:'both',text:'冬天'}},
 snowflakes:{'snowflake-a':{photo:image,thickness:18}},peaceApples:{'peaceapple-a':{photo:image,tint:'#123456'}},
 candies:{'candy-a':{sides:[{photo:image,color:'#aaaaaa'},{photo:image}]}},candyPresets:[{name:'共享',style:{a:1}}],
 weatherEffects:{weatherorb:{color:'#abcdef',density:.3}},mountainColors:{far:'#123456'},
 portraitAppearance:{portraitfade:{photo:image,title:'冬天'}},todoAppearance:{},courseAppearance:{},todoSide:'right',note:'自定义桌面文字'
});
test('captures every normalized visual setting including images, exact layout and widget instances, independently of edits',()=>{
 const current=base();
 let state=api.editDesktopPreset(undefined,'create',{id:'winter',name:'冬日',desktop:current,wallpaper:image});
 assert.equal(state.activeId,'winter');assert.equal(api.desktopPresetDirty(state,current,image),false);
 assert.equal(state.presets[0].wallpaper,image);
 const {candyPresets,...expected}=current;
 assert.deepEqual(state.presets[0].desktop,expected);
 current.candies['candy-a'].sides[0].color='#000000';
 current.photos['photo-h-a'].opacity=.9;current.grid[0].row=2;current.pages[0].reverse();
 assert.equal(api.desktopPresetDirty(state,current,image),true);
 assert.equal(state.presets[0].desktop.candies['candy-a'].sides[0].color,'#aaaaaa');
 assert.equal(state.presets[0].desktop.photos['photo-h-a'].opacity,.35);
 assert.equal(state.presets[0].desktop.grid[0].row,0);
 state=api.editDesktopPreset(state,'create',{id:'other',name:'另一个桌面',desktop:{style:'whitefog'},wallpaper:''});
 const restored=api.restoreDesktopPreset(state,'winter',{...current,candyPresets:[{name:'共享新方案'}]});
 assert.equal(restored.desktopWallpaper,image);
 assert.equal(restored.desktopPresets.activeId,'winter');
 assert.equal(restored.desktop.style,'vellum');
 assert.deepEqual(restored.desktop.pages,expected.pages.map((p,i)=>i===0?[...p].reverse():p)); // current was reversed, snapshot was not
 assert.deepEqual(restored.desktop.candyPresets,[{name:'共享新方案'}]);
 restored.desktop.candies['candy-a'].sides[0].color='#111111';
 assert.equal(restored.desktopPresets.presets[0].desktop.candies['candy-a'].sides[0].color,'#aaaaaa');
 const second=api.restoreDesktopPreset(state,'other',current);
 assert.equal(second.desktopWallpaper,'');assert.equal(second.desktop.style,'whitefog');
 assert.deepEqual(second.desktop.photos,{});
 assert.equal(api.desktopPresetDirty(second.desktopPresets,second.desktop,second.desktopWallpaper),false);
});
test('rename, update, delete, invalid inputs and old save',()=>{
 const current=base();
 assert.deepEqual(api.desktopPresetState(undefined),{version:1,activeId:null,presets:[]});
 let state=api.editDesktopPreset(undefined,'create',{id:'one',name:'  第一套  ',desktop:current,wallpaper:image});
 state=api.editDesktopPreset(state,'rename',{id:'one',name:'新名字'});
 assert.equal(state.presets[0].name,'新名字');
 state=api.editDesktopPreset(state,'update',{id:'one',desktop:{...current,style:'smoked'},wallpaper:''});
 assert.equal(state.presets[0].desktop.style,'smoked');assert.equal(state.presets[0].wallpaper,'');
 assert.throws(()=>api.editDesktopPreset(state,'create',{id:'one',name:'重复'}));
 assert.throws(()=>api.restoreDesktopPreset(state,'missing',current));
 assert.throws(()=>api.editDesktopPreset(state,'rename',{id:'one',name:' '}));
 state=api.editDesktopPreset(state,'delete',{id:'one'});
 assert.equal(state.activeId,null);assert.equal(state.presets.length,0);
 assert.equal(current.style,'vellum');assert.equal(api.desktopPresetDirty(state,current,image),true);
});
test('production persistence is one atomic save, rollback preserves existing state and actual app data',async()=>{
 const html=fs.readFileSync(new URL('./lab.html',import.meta.url),'utf8');
 const source=html.slice(html.indexOf('async function bePersistDesktopPreset('),html.indexOf('function beDesktopPresetName('));
 const db={desktop:base(),desktopWallpaper:image,courseSchedule:[{id:'course'}],todoTasks:[{id:'todo'}],history:[{id:'chat'}]};
 let fail=true,calls=0;
 const ctx=vm.createContext({db,experimentBusy:()=>'',save:async()=>{calls++;if(fail)throw Error('save failed')}});
 vm.runInContext(source,ctx);const original=db.desktop;
 const state=api.editDesktopPreset(undefined,'create',{id:'other',name:'另一套',desktop:{style:'stamp'},wallpaper:''});
 const patch=api.restoreDesktopPreset(state,'other',db.desktop);
 await assert.rejects(ctx.bePersistDesktopPreset(patch));assert.equal(db.desktop,original);assert.equal(db.desktopWallpaper,image);assert.ok(!Object.hasOwn(db,'desktopPresets'));
 fail=false;await ctx.bePersistDesktopPreset(patch);
 assert.equal(calls,2);assert.equal(db.desktop.style,'stamp');assert.equal(db.desktopWallpaper,'');assert.deepEqual(db.courseSchedule,[{id:'course'}]);assert.deepEqual(db.todoTasks,[{id:'todo'}]);assert.deepEqual(db.history,[{id:'chat'}]);
 assert.match(html,/data-studio-jump="beStudioPresets"/);assert.match(html,/data-preset-action="create"/);assert.match(html,/api.restoreDesktopPreset\(latest,id,db.desktop\)/);
});
test('many desktop presets deduplicate identical image data in normal save format and rehydrate exactly',()=>{
 const desktop=base();
 let state;
 for(let i=0;i<4;i++)state=api.editDesktopPreset(state,'create',{id:'p'+i,name:'预设'+i,desktop,wallpaper:image});
 const data={desktop,desktopWallpaper:image,desktopPresets:state,cards:[],presets:[],history:[]},raw=serializePhoneSnapshot(data),packed=JSON.parse(raw);
 assert.equal(packed.format,'be-pool-v1');
 assert.equal(packed.pool.filter(v=>v===image).length,1);
 assert.ok(raw.length<JSON.stringify(data).length/3);
 const decode=x=>!x||typeof x!=='object'?x:Object.hasOwn(x,'$bePoolRefV1')?decode(packed.pool[x.$bePoolRefV1]):Array.isArray(x)?x.map(decode):Object.fromEntries(Object.entries(x).map(([k,v])=>[k,decode(v)]));
 assert.deepEqual(decode(packed.data),data);
});
