import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {chooseEntry,activeRoles,cycle,roomSlots,roomThemes,avatarStage,centerHeart} from './phone-couple-room-state.mjs';
const a={id:'a'},b={id:'b'},c={id:'c'},m={id:'m'},n={id:'n'},z={id:'z'};
const cards=[a,b,c],masks=[m,n,z],data={'a:m':{status:'active'},'b:m':{status:'pending'},'c:m':{status:'active'},'b:n':{status:'active'}};
const read=(c,m)=>data[c.id+':'+m.id];
test('room preview contains only bound characters for the selected mask and never mutates source identities',()=>{
 assert.deepEqual(activeRoles(cards,m,read),[a,c]);assert.equal(chooseEntry(cards,masks,'m','b',read).role,a);
 assert.equal(chooseEntry(cards,masks,'m','c',read).role,c);
 assert.equal(chooseEntry(cards,masks,'n','c',read).role,b);
 assert.equal(chooseEntry(cards,masks,'z','a',read).role,null);
 assert.deepEqual(cards,[a,b,c]);assert.deepEqual(masks,[m,n,z]);assert.equal(cycle([a,c],'a',-1),c);assert.equal(cycle([a,c],'c',1),a);assert.equal(cycle([],'a',1),null);
});
test('season themes share the same permanent decoration mount points',()=>{
 assert.deepEqual(Object.keys(roomSlots),['hanging','leftWall','rightWall','shelf','floor','corner']);
 for(const v of Object.values(roomSlots))assert.equal(v.length,3);
 for(const t of Object.values(roomThemes))for(const k of ['wall','floor','trim','accent','ink'])assert.match(t[k],/^#[a-f0-9]{6}$/i);
});
test('entry uses pointer swipes, local avatar pipeline, independent scene and cleanup',()=>{
 const entry=readFileSync(new URL('./phone-couple-room-entry.mjs',import.meta.url),'utf8'),render=readFileSync(new URL('./phone-couple-room-render.mjs',import.meta.url),'utf8'),css=readFileSync(new URL('./phone-couple-room.css',import.meta.url),'utf8');
 assert.match(entry,/pointerdown/);assert.match(entry,/pointerup/);assert.match(entry,/Math.abs\(d\)>=22/);assert.match(css,/writing-mode:vertical-rl/);
 assert.match(render,/OrthographicCamera/);assert.match(render,/makeRoomMaterial/);assert.match(render,/loadLocalMochi\(base,\{textureBudget:true/);assert.match(render,/createSharedAvatar/);
 assert.match(render,/cancelAnimationFrame\(frame\)/);assert.match(render,/renderer.dispose\(\)/);assert.match(render,/document.hidden/);assert.doesNotMatch(render,/mountIsland\(/);
});

test('room and preview use the exact current homestead private avatar pipeline, never legacy public figures',()=>{
 const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
 const render=read('./phone-couple-room-render.mjs'),preview=read('./phone-couple-room-preview.html'),home=read('./homestead/character-3d.mjs'),app=read('./homestead/app.mjs');
 for(const [name,source] of [['local-vrm',home],['shared-avatar',home],['mochi-device',app]]){
  const version=source.match(new RegExp(name+'\\.mjs\\?v=(\\d+)'))?.[1];
  assert.ok(version,name);assert.ok(render.includes(name+'.mjs?v='+version),name+' version mismatch');
 }
 assert.doesNotMatch(render+preview,/loadAvatarModel|instantiateAvatar|loadPreviewAvatar|hand-painted\.glb/);
 assert.match(render,/本机尚未导入新版家园素体/);
 assert.match(render,/local\.group\.scale\.setScalar\(1\.18\)/);
 assert.match(render,/roundedBox/);
});

test('daily room heart is at the exact midpoint of symmetric avatar slots',()=>{
 for(const axis of [0,2])assert.equal(centerHeart[axis],(avatarStage[0][axis]+avatarStage[1][axis])/2);
 assert.equal(avatarStage[0][0]-avatarStage[0][2],-(avatarStage[1][0]-avatarStage[1][2]));
 const entry=readFileSync(new URL('./phone-couple-room-entry.mjs',import.meta.url),'utf8');assert.doesNotMatch(entry,/data-room-theme/);
});

test('daily pink blue room uses reference swatches and real static shadow lighting',async()=>{
 const {dailyPalette}=await import('./phone-couple-room-state.mjs');
 assert.equal(dailyPalette.sky,'#88B9E6');assert.equal(dailyPalette.pink,'#F5AFBB');assert.equal(dailyPalette.mist,'#D0E1F1');
 const source=readFileSync(new URL('./phone-couple-room-render.mjs',import.meta.url),'utf8');
 assert.match(source,/shadowMap\.enabled=true/);assert.match(source,/shadowMap\.autoUpdate=false/);assert.match(source,/shadow\.mapSize\.set\(1024,1024\)/);assert.match(source,/receiveShadow=true/);assert.match(source,/shadowMap\.needsUpdate=true/);
 assert.doesNotMatch(source,/outgoingLight = diffuseColor\.rgb \* roomLight/);
});

test('daily room key lights the open side and the heart avoids a long cast shadow',()=>{
 const source=readFileSync(new URL('./phone-couple-room-render.mjs',import.meta.url),'utf8');
 assert.match(source,/sun\.position\.set\(-2\.4,8\.0,4\.2\)/);
 assert.match(source,/mesh\.castShadow=!isShell/);
 assert.match(source,/love\.traverse\(n=>\{if\(n\.isMesh\)n\.castShadow=false\}\)/);
 assert.match(source,/shadowMap\.type=T\.PCFShadowMap/);
});

test('soft curved solids and localized AO are independent of weak cast shadows',async()=>{
 const source=readFileSync(new URL('./phone-couple-room-render.mjs',import.meta.url),'utf8');
 const surface=readFileSync(new URL('./phone-couple-room-surface.mjs',import.meta.url),'utf8');
 assert.match(surface,/mix\(0\.90,1\.0,getShadowMask\(\)\)/);
 assert.match(surface,/floorMask/);assert.match(surface,/topAO/);
 assert.match(source,/s\.getSpacedPoints\(80\)/);assert.match(source,/cushion\(chair/);
 const {roundedSolid,paddedSolid,contactTexture}=await import('./phone-couple-room-surface.mjs');
 for(const [g,w,h,d] of [[roundedSolid(1,.5,.3,.12),1,.5,.3],[paddedSolid(.5,.2,.4),.5,.2,.4]]){
  g.computeBoundingBox();const b=g.boundingBox;
  for(const [axis,expected] of [['x',w],['y',h],['z',d]])assert.ok(Math.abs(b.max[axis]-b.min[axis]-expected)<.005);
  const n=g.attributes.normal;for(let i=0;i<n.count;i++)assert.ok(Math.abs(Math.hypot(n.getX(i),n.getY(i),n.getZ(i))-1)<.001);
  assert.ok(g.index.count/3<3000);g.dispose();
 }
 const t=contactTexture();assert.equal(t.image.width,64);assert.equal(t.image.data[3],0);assert.ok(t.image.data[(32*64+32)*4+3]>250);t.dispose();
});

test('front couple row and five daily palettes share the same geometry',async()=>{
 const {roomPaletteOptions,isDailyPalette,roomThemes,avatarStage,centerHeart}=await import('./phone-couple-room-state.mjs');
 assert.equal(roomPaletteOptions.length,5);assert.ok(centerHeart[0]>.3&&centerHeart[2]>.3);
 assert.equal(avatarStage[0][0]+avatarStage[0][2],avatarStage[1][0]+avatarStage[1][2]);
 assert.ok(centerHeart[1]<.46);
 for(const p of roomPaletteOptions){assert.ok(isDailyPalette(p.id));const t=roomThemes[p.id];for(const key of ['wall','wallOther','floor','trim','ink','curtain','cabinet','rug','heart','blue','mint','window','windowLight','plant','contact'])assert.match(t[key],/^#[0-9a-f]{6}$/i)}
 assert.equal(roomThemes.frost.heart,'#6B86AA');assert.equal(roomThemes.moss.heart,'#7D956D');assert.equal(roomThemes.midnight.trim,'#020202');assert.equal(roomThemes.cafe.heart,'#B9210C');
 assert.equal(isDailyPalette('spring'),false);
});

test('white default and independent orbit, pinch and floating stage preserve identity gesture',()=>{
 const entry=readFileSync(new URL('./phone-couple-room-entry.mjs',import.meta.url),'utf8'),render=readFileSync(new URL('./phone-couple-room-render.mjs',import.meta.url),'utf8'),css=readFileSync(new URL('./phone-couple-room.css',import.meta.url),'utf8');
 assert.match(entry,/tone='light'/);assert.match(css,/--room-bg:#ffffff/);
 assert.match(entry,/pointers.size>1/);assert.match(entry,/gesture\?\.kind==='switch'/);assert.match(entry,/scene\?\.orbitBy/);
 assert.match(render,/floating.add\(local.group\)/);assert.match(render,/floating.localToWorld\(p\)/);
 assert.match(render,/prefers-reduced-motion/);assert.match(render,/Math.sin\(phase\)\*\.055/);
 assert.match(render,/clamp\(zoom\*factor,\.75,2\.4\)/);
});

test('vertical room orbit follows revised swipe convention and visible gesture copy is removed',()=>{
 const entry=readFileSync(new URL('./phone-couple-room-entry.mjs',import.meta.url),'utf8'),render=readFileSync(new URL('./phone-couple-room-render.mjs',import.meta.url),'utf8');
 assert.match(render,/pitch=T\.MathUtils\.clamp\(pitch-dy\*\.006,\.57,1\.30\)/);
 assert.doesNotMatch(entry,/class="roomHint"|拖动小屋旋转|双指缩放/);
 assert.doesNotMatch(entry,/data-room-reset|data-room-zoom|roomViewTools/);assert.match(entry,/gesture\?\.kind==='switch'/);
});

test('embedded room locks the selected couple and retains orbit and pinch without visual controls',()=>{
 const entry=readFileSync(new URL('./phone-couple-room-entry.mjs',import.meta.url),'utf8');
 assert.match(entry,/fixedRole=null/);assert.match(entry,/if\(busy\|\|fixedRole\)return/);assert.match(entry,/target&&!fixedRole/);assert.match(entry,/scene\?\.zoomBy/);assert.match(entry,/settingsHost.append\(options\)/);
});

test('chooser handoff adopts the live canvas before the observer can dispose it',()=>{
 const entry=readFileSync(new URL('./phone-couple-room-entry.mjs',import.meta.url),'utf8'),css=readFileSync(new URL('./phone-couple-room.css',import.meta.url),'utf8');
 assert.match(entry,/enter\(role,mask,handoff\(\)\)/);
 assert.match(entry,/slot.replaceWith\(root\);embedChrome\(\);update\(\)/);
 assert.match(entry,/--room-handoff-height/);assert.match(css,/aspect-ratio:1\/1.12/);
});

test('approved memory world is six real mesh batches with the approved natural arrangement',async()=>{
 const {buildMemoryMeshes,memoryPositions,memorySizes,memoryIds,memoryActions,diningAnchors,diningBounds}=await import('./phone-couple-memory-models.mjs');
 const meshes=buildMemoryMeshes();
 assert.equal(meshes.length,6);assert.deepEqual(memoryIds,['living','dining','study','pet','collection','games']);
 assert.deepEqual(memoryPositions[1],[-8.92539,1.62702,-3.54785]);assert.deepEqual(memorySizes,[1,.82,.85,.83,.87,.86]);
 const triangles=meshes.reduce((sum,r)=>sum+(r.opaque.length+r.glass.length+r.feature.length+r.tableDecor.length)/30,0);assert.ok(triangles>45000&&triangles<=53000);assert.ok(meshes[0].feature.length===0&&meshes[1].feature.length>0&&meshes[1].tableDecor.length>0);assert.ok(meshes.slice(2).every(r=>r.feature.length===0&&r.tableDecor.length===0));
 for(const r of meshes)assert.ok(r.opaque.length>0&&r.opaque.every(Number.isFinite)&&r.glass.every(Number.isFinite)&&r.feature.every(Number.isFinite)&&r.tableDecor.every(Number.isFinite));
 assert.equal(meshes.filter(r=>r.glass.length).length,1);
 assert.deepEqual(memoryActions[0],[['纪念日','future'],['照片册','daily'],['共同片单','films'],['一起养花','plant'],['语音留言','voicemail'],['听音乐','music']]);assert.deepEqual(memoryActions[1],[['餐桌','meals'],['冰箱留言','fridge'],['食谱','recipes'],['口味备忘录','tastes'],['美食收藏','food-favorites'],['共同厨房','kitchen']]);assert.equal(memoryActions[5][0][1],'games');assert.ok(memoryActions[2].some(([label,route])=>label==='恋爱手记'&&route==='love-notes'));
 const renderer=readFileSync(new URL('./phone-couple-room-render.mjs',import.meta.url),'utf8'),world=readFileSync(new URL('./phone-couple-memory-world.mjs',import.meta.url),'utf8');
 assert.match(renderer,/createMemoryWorld\(renderer,host/);assert.match(renderer,/if\(memory\)\{memory.render\(t\);return\}/);assert.doesNotMatch(world,/new T\.WebGLRenderer/);assert.match(world,/PerspectiveCamera/);assert.match(world,/memoryPositions/);
});


test('glass chooser enters memory overview directly and room hotspots follow the room projection',()=>{
 const entry=readFileSync(new URL('./phone-couple-room-entry.mjs',import.meta.url),'utf8'),world=readFileSync(new URL('./phone-couple-memory-world.mjs',import.meta.url),'utf8'),css=readFileSync(new URL('./phone-couple-room.css',import.meta.url),'utf8');
 assert.ok(entry.includes('scene.openPreview()')&&entry.includes('scene.openOverview()'));
 assert.ok(entry.includes('data-room-prev')&&entry.includes('data-room-next')&&entry.includes('data-room-face'));
 assert.ok(css.includes('roomGlassFront')&&css.includes('roomGlassBack'));
 assert.ok(world.includes('beMemoryHotspot')&&world.includes('onNavigate(route)')&&world.includes('rooms[i].group.position')&&world.includes('project(local(selected,a))'));
});


test('portrait wheel loads no renderer before entering and keeps identity scope',()=>{
 const wheel=readFileSync(new URL('./phone-couple-wheel.mjs',import.meta.url),'utf8'),css=readFileSync(new URL('./phone-couple-wheel.css',import.meta.url),'utf8'),core=readFileSync(new URL('./phone-core-legacy.js',import.meta.url),'utf8');
 assert.ok(wheel.includes('chooseEntry(cards(),masks(),mid,cid,read)')&&wheel.includes('enter(role,mask)')&&wheel.includes('data-wheel-mask'));
 assert.ok(wheel.includes('pointerdown')&&wheel.includes('pointerup')&&wheel.includes('data-wheel-next'));
 assert.doesNotMatch(wheel,/WebGLRenderer|mountCoupleRoom|openPreview\(/);assert.ok(css.includes('background:#fff')&&css.includes('opacity:.27'));
 assert.ok(core.includes("import('./phone-couple-wheel.mjs?v=1')"));
});

test('expanded dining room has six distinct real furniture anchors and room-specific fitting bounds',async()=>{
 const {buildMemoryMeshes,diningAnchors,diningBounds,memoryActions}=await import('./phone-couple-memory-models.mjs');
 const r=buildMemoryMeshes()[1];assert.equal(diningAnchors.length,memoryActions[1].length);
 assert.ok(diningBounds.x>=2.6&&diningBounds.z>=2.2);
 for(let i=0;i<diningAnchors.length;i++){const a=diningAnchors[i];assert.ok(a.every(Number.isFinite));assert.ok(Math.abs(a[0])<diningBounds.x&&Math.abs(a[2])<diningBounds.z);for(let j=i+1;j<diningAnchors.length;j++)assert.ok(Math.hypot(...a.map((n,k)=>n-diningAnchors[j][k]))>.5);}
 const angle=-.19,ca=Math.cos(angle),sa=Math.sin(angle);
 // Each projected attachment must be close to a mesh vertex, not a floating UI-only position.
 const vertices=[r.opaque,r.feature,r.tableDecor];for(const [x,y,z] of diningAnchors){const p=[x*ca+z*sa,y,-x*sa+z*ca];assert.ok(vertices.some(v=>{for(let i=0;i<v.length;i+=10)if(Math.hypot(v[i]-p[0],v[i+1]-p[1],v[i+2]-p[2])<.34)return true;return false}),JSON.stringify(p));}
});
