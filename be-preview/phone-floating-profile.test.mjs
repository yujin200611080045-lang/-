import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {profileStyles,normalizeFloatingProfile,resolveFloatingProfile,applyProfileStyle,floatingProfileMarkup,mountFloatingProfiles} from './phone-floating-profile.mjs';
import {normalizeDesktop,desktopSpan,gridFirst,captureDesktopPreset,editDesktopPreset,restoreDesktopPreset,desktopPresetDirty} from './phone-desktop.mjs';
const pic='data:image/png;base64,YWJj';
test('four distinct visual defaults, independent shadows and rectangular 4x2 placement',()=>{
 assert.equal(Object.keys(profileStyles).length,4);
 const [offset,double,image,glass]=Object.keys(profileStyles).map(style=>normalizeFloatingProfile({style}));
 assert.ok(offset.avatarY<double.avatarY);assert.ok(double.avatarSize>double.baseHeight);assert.ok(glass.opacity<offset.opacity);assert.ok(glass.blur>0);
 assert.match(floatingProfileMarkup(image),/beFPDefaultScene/);
 const custom=normalizeFloatingProfile({style:'double',baseShadow:.1,avatarShadow:.7,avatarRotation:40,baseRadius:-2,opacity:4});
 assert.equal(custom.baseShadow,.1);assert.equal(custom.avatarShadow,.7);assert.equal(custom.avatarRotation,15);assert.equal(custom.baseRadius,0);assert.equal(custom.opacity,1);
 assert.deepEqual(desktopSpan('floatingprofile-abc'),[4,2]);assert.deepEqual(gridFirst([],'floatingprofile-abc',2),{id:'floatingprofile-abc',row:0,col:0,cols:4,rows:2});
});
test('live mask and role fields show current name, avatar and scoped signature; custom overrides remain independent',()=>{
 const context={mask:{id:'mask',name:'当前面具',signature:'面具签名',avatar:pic},roles:[{id:'role',name:'指定角色',signature:'静态签名',avatar:pic}],roleSignature:()=> '动态签名'};
 assert.deepEqual(resolveFloatingProfile({},context),{name:'当前面具',signature:'面具签名',avatar:pic});
 assert.deepEqual(resolveFloatingProfile({source:'role',roleId:'role'},context),{name:'指定角色',signature:'动态签名',avatar:pic});
 context.mask.name='更新之后';assert.equal(resolveFloatingProfile({},context).name,'更新之后');
 assert.deepEqual(resolveFloatingProfile({source:'custom',name:'自定义',signature:'自定义签名',avatar:pic},context),{name:'自定义',signature:'自定义签名',avatar:pic});
 assert.equal(resolveFloatingProfile({source:'role',roleId:'missing'},context).name,'请选择角色');
 const switched=applyProfileStyle({style:'offset',source:'custom',name:'名字',signature:'签名',avatar:pic,background:pic,avatarShadow:.77},'glass');
 assert.equal(switched.style,'glass');assert.equal(switched.avatar,pic);assert.equal(switched.background,pic);assert.equal(switched.avatarShadow,.77);assert.equal(switched.name,'名字');
});
test('validated data image, escaped text and no injected inline style',()=>{
 const a=normalizeFloatingProfile({style:'<script>',color:'red;position:fixed',avatar:'https://untrusted.invalid',background:'data:image/svg+xml;base64,aaaa',source:'custom',name:'<script>alert(1)</script>',signature:'" onerror="x'});
 assert.equal(a.avatar,'');assert.equal(a.background,'');assert.equal(a.style,'double');
 const html=floatingProfileMarkup(a);assert.ok(!html.includes('<script>'));assert.ok(!html.includes('position:fixed'));assert.ok(html.includes('&lt;script&gt;'));assert.ok(html.includes('&quot; onerror=&quot;x'));
});
test('four instances coexist, retain identity and persist in complete desktop preset, deletion does not affect others',()=>{
 const entries=Object.fromEntries(Object.keys(profileStyles).map((style,i)=>['floatingprofile-'+i,{style,source:'custom',name:'name'+i,avatar:pic}]));
 const keys=Object.keys(entries);
 const state=normalizeDesktop({pages:[keys],floatingProfiles:entries,grid:keys.map((id,i)=>({id,page:i,row:0,col:0})),terrariums:{'terrarium-s-a':{}},photos:{'photo-h-a':{}}});
 assert.equal(Object.keys(state.floatingProfiles).length,4);
 assert.deepEqual(captureDesktopPreset(state,pic).desktop.floatingProfiles,state.floatingProfiles);
 const preset=editDesktopPreset(undefined,'create',{id:'profile',name:'名片桌面',desktop:state,wallpaper:pic});
 assert.equal(desktopPresetDirty(preset,state,pic),false);
 delete state.floatingProfiles[keys[1]];
 const next=normalizeDesktop(state);
 assert.equal(Object.keys(next.floatingProfiles).length,3);assert.ok(!next.pages.flat().includes(keys[1]));assert.ok(!next.grid.some(q=>q.id===keys[1]));
 assert.equal(Object.keys(restoreDesktopPreset(preset,'profile',next).desktop.floatingProfiles).length,4);
 assert.ok(next.terrariums['terrarium-s-a']);assert.ok(next.photos['photo-h-a']);
});
test('only long signatures are animated, no JS timers',()=>{
 const element=(w,sw)=>({clientWidth:w,firstElementChild:{scrollWidth:sw},dataset:{},style:{values:{},setProperty(k,v){this.values[k]=v}}});
 const short=element(80,45),long=element(80,160);
 mountFloatingProfiles({querySelectorAll:()=>[short,long]});
 assert.equal(short.dataset.fpOverflow,'false');assert.equal(long.dataset.fpOverflow,'true');assert.equal(long.style.values['--fp-travel'],'-80px');
});
test('production library adds each preset independently, edits and deletes each instance, source data is live',()=>{
 const html=readFileSync(new URL('./lab.html',import.meta.url),'utf8'),boot=readFileSync(new URL('./phone-boot.mjs',import.meta.url),'utf8');
 assert.match(boot,/window\.__beFloatingProfile=floatingProfile/);
 assert.match(html,/Object\.keys\(floatingProfileAPI\.profileStyles\)/);
 assert.match(html,/function beFloatingProfileEditor/);assert.match(html,/delete latest\.floatingProfiles\[id\]/);
 assert.match(html,/beFloatingProfileContext\(\)/);assert.match(html,/state\.floatingProfiles/);
});
test('the existing native color control is the source for the preview even if its event does not bubble',()=>{
 const html=readFileSync(new URL('./lab.html',import.meta.url),'utf8');
 const editor=html.slice(html.indexOf('function beFloatingProfileEditor('),html.indexOf('function beTerrariumEditor('));
 const block=editor.slice(editor.indexOf(' const colorFields='),editor.indexOf(' for(const b of f.querySelectorAll(\'[data-pick]\')'));
 assert.ok(block.includes('function readColors()'),'missing native color synchronization');
 const colors=['color','textColor','signatureColor'].map(name=>({name,type:'color',value:'#000000'}));
 const opacity={name:'opacity',type:'range',value:'1'};
 const style={name:'style',type:'select-one',value:'double'};
 const f={querySelectorAll(selector){return selector==='input[type=color]'?colors:[...colors,opacity,style]},querySelector(){return {hidden:false}}};
 const preview={innerHTML:'',querySelectorAll:()=>[]};
 const api={applyProfileStyle,floatingProfileMarkup,mountFloatingProfiles};
 // Run the real editor's event binding with simulated native control events.
 const run=new Function('f','p','api','beFloatingProfileContext','a',block+';sync();return {read:()=>a,readColors}');
 const controls=run(f,preview,api,()=>({}),normalizeFloatingProfile({style:'double',opacity:1}));
 assert.equal(colors[0].defaultValue,'#e3dae1');
 assert.equal(colors[0].value,'#e3dae1');
 assert.match(preview.innerHTML,/--fp-color:#e3dae1;.*?--fp-opacity:1;/);
 // The native picker changes the control value; no event bubbles to the form.
 colors[0].value='#ffffff';colors[0].onchange();
 assert.equal(controls.read().color,'#ffffff');
 assert.match(preview.innerHTML,/--fp-color:#ffffff;.*?--fp-opacity:1;/);
 colors[0].value='#ff0000';colors[0].oninput();
 assert.match(preview.innerHTML,/--fp-color:#ff0000;/);
 // A delayed/silent picker value is read on the next render, not lost.
 colors[0].value='#ffffff';f.oninput({target:opacity,type:'input'});
 assert.match(preview.innerHTML,/--fp-color:#ffffff;.*?--fp-opacity:1;/);
 // A no-op preset change must not reapply the pink defaults.
 f.onchange({target:style,type:'change'});
 assert.equal(controls.read().color,'#ffffff');
 // Even if no event occurred, the same read runs immediately before persistence.
 colors[0].value='#000000';controls.readColors();
 const saved=normalizeDesktop({pages:[['floatingprofile-color']],floatingProfiles:{'floatingprofile-color':controls.read()}});
 assert.equal(saved.floatingProfiles['floatingprofile-color'].color,'#000000');
 assert.equal(saved.floatingProfiles['floatingprofile-color'].opacity,1);
 assert.match(editor,/if\(!remove\)readColors\(\);/);
 assert.match(editor,/colorspace="limited-srgb"/);
 assert.doesNotMatch(editor,/data-fp-hex/);
});
