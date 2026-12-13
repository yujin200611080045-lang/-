import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {normalizeMealBook,putMeal,removeMeal,mealKey,earnedMealPoints,mealWallet,parseRoleMeal,normalizeContour,mealPhotoMarkup,suggestMealContour,mealLines,mealRewardsMarkup,buildRoleMealMessages,selectMealHabitEvidence,MEAL_HABIT_QUERY,mealMemoryMaterials,mealCognitiveContext,fallbackContour} from './phone-couple-meals.mjs';
const today='2026-12-11',now=today+'T12:00:00Z',photo='data:image/jpeg;base64,YQ==';
const add=(book,meal='breakfast',actor='user',day=today,entry={photo,caption:'餐桌日常'})=>putMeal(book,{day,actor,meal,entry,today,now});
test('first share earns 5, each day/slot only once, editing/removal cannot farm points',()=>{
 let r=add();assert.equal(r.points,5);assert.deepEqual(r.unlocked,['first']);assert.equal(earnedMealPoints(r.book),5);
 r=add(r.book);assert.equal(r.points,0);
 r=add(removeMeal(r.book,today,'user','breakfast'));assert.equal(r.points,0);
 r=add(r.book,'lunch');assert.equal(r.points,5);
 r=add(r.book,'dinner');assert.equal(r.points,5);assert.ok(r.unlocked.includes('three'));
 assert.equal(earnedMealPoints(r.book),15);
 r=add(r.book,'breakfast','user','2026-12-10');assert.equal(r.points,0);
 assert.throws(()=>add(r.book,'dinner','user','2026-12-12'));
 assert.throws(()=>add(r.book,'lunch','user',today,{caption:'无照片'}));
});
test('character text or photo shares remain separate, award together not player points',()=>{
 const own=add().book;
 const role=add(own,'lunch','assistant',today,{caption:'吃了饭',imagePrompt:'日常饭菜摄影'});
 assert.equal(role.points,0);assert.ok(role.unlocked.includes('together'));assert.equal(role.book.records[mealKey(today,'assistant','lunch')].source,'role-text');
 assert.equal(role.book.records[mealKey(today,'assistant','lunch')].photo,'');
 assert.equal(role.book.records[mealKey(today,'user','breakfast')].photo,photo);
 assert.equal(mealWallet({a:{mealBook:role.book},b:{mealBook:add().book}}),10);
});
test('nonconsecutive seven days unlock achievement without encouraging a streak',()=>{
 let book;for(const day of ['2026-11-01','2026-11-05','2026-11-10','2026-11-18','2026-12-01','2026-12-04',today])book=add(book,'breakfast','user',day).book;
 assert.ok(book.unlocks.seven);assert.equal(earnedMealPoints(book),5);assert.ok(removeMeal(book,today,'user','breakfast').unlocks.seven);
});
test('role payload supports refusal, strips optional fences, and does not invent a photo',()=>{
 assert.deepEqual(parseRoleMeal('{"share":false,"reason":"还没吃"}'),{share:false,reason:'还没吃'});
 const r=parseRoleMeal('```json\n{"share":true,"caption":"今天吃面","imagePrompt":"一碗面"}\n```');
 assert.equal(r.caption,'今天吃面');assert.equal(r.imagePrompt,'一碗面');assert.equal(r.photo,undefined);
 assert.throws(()=>parseRoleMeal('无效内容'));
});
test('food foreground contour is extracted from pixel data and ambiguous photos get editable fallback',()=>{
 const w=64,h=64,a=new Uint8ClampedArray(w*h*4);for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=(y*w+x)*4,on=((x-31)/19)**2+((y-32)/15)**2<=1;a.set(on?[220,115,35,255]:[20,35,45,255],i)}
 const result=suggestMealContour(a,w,h);assert.equal(result.approximate,false);
 const xs=result.points.map(p=>p[0]),ys=result.points.map(p=>p[1]);assert.ok(Math.min(...xs)>100&&Math.max(...xs)<900);assert.ok(Math.min(...ys)>150&&Math.max(...ys)<850);
 const bland=new Uint8ClampedArray(w*h*4).fill(100);assert.equal(suggestMealContour(bland,w,h).approximate,true);
 assert.equal(normalizeContour([[1,1],[2,2],[3,3]]).length,0);
});
test('SVG wall uses genuine clipping + selected annotation; editor shows full image',()=>{
 const entry={photo,aspect:1.5,contour:[[100,100],[800,100],[800,800],[100,800]],line:'dots',lineColor:'#123456'};
 const wall=mealPhotoMarkup(entry),editor=mealPhotoMarkup(entry,{editor:true});
 assert.match(wall,/<image[^>]*clip-path="url\(#meal-mask-/);assert.match(wall,/stroke-dasharray="1 5"/);assert.match(wall,/stroke="#123456"/);
 assert.doesNotMatch(editor,/<image[^>]*clip-path/);
 assert.doesNotMatch(mealPhotoMarkup({...entry,cutout:false}),/<image[^>]*clip-path/);
 assert.equal(mealPhotoMarkup({photo:'" onerror="x'}),'');
 assert.equal(Object.keys(normalizeMealBook({records:{bad:{photo}},claims:{bad:true}}).records).length,0);
});
test('role chooser prioritizes active spaces and opens selected role without switching chat identity',()=>{
 const html=readFileSync(new URL('./lab.html',import.meta.url),'utf8'),start=html.indexOf('function coupleSnowMarkup()'),end=html.indexOf('function beMountCoupleMealWall',start),els=new Map();
 const shell={innerHTML:'',scrollTop:5,querySelector:k=>els.get(k)||els.set(k,{}).get(k),querySelectorAll:()=>[]};
 const m={id:'m1',name:'我'},db={cards:[{id:'c1',name:'未开通'},{id:'c2',name:'已开通'}],masks:[m],cid:'c1',mid:'m1'};
 const ctx=vm.createContext({db,shell,mask:()=>m,coupleMaskId:'m1',coupleSelection:null,coupleSection:'home',card:()=>db.cards[0],coupleState:c=>c.id==='c2'?{status:'active',startDate:today}:null,coupleDays:()=>1,coupleLabels:{},avatarMarkup:c=>c.name,esc:String,beWallpaperImage:()=>'',beWallpaperTarget:()=>'',beCouplePage:()=>{}});
 vm.runInContext(html.slice(start,end),ctx);vm.runInContext('beCoupleChooser()',ctx);
 assert.ok(shell.innerHTML.indexOf('data-couple-role="c2"')<shell.innerHTML.indexOf('data-couple-role="c1"'));
 vm.runInContext("coupleChooseRole('c2')",ctx);assert.equal(ctx.coupleSelection.cid,'c2');assert.equal(db.cid,'c1');assert.equal(ctx.coupleSelection.mid,'m1');
 assert.match(html,/if\(v==='couplespace'&&view!=='couplespace'&&!coupleDirectEntry\)/);assert.match(html,/active&&coupleSection==='meals'/);
});

test('foreground boundary preserves a deep concavity instead of filling it with a hull',()=>{
 const w=64,h=64,a=new Uint8ClampedArray(w*h*4);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){const inside=x>=12&&x<52&&y>=12&&y<52&&!(x>=25&&x<40&&y<36);a.set(inside?[180,90,30,255]:[255,255,255,255],(y*w+x)*4)}
 const r=suggestMealContour(a,w,h);assert.equal(r.approximate,false);
 assert.ok(r.points.some(([x,y])=>x>350&&x<650&&y>520&&y<650),'notch is retained');
});
test('all outline styles are safe, independently selectable and leave image clipped',()=>{
 assert.ok(mealLines.length>=10);
 for(const [line] of mealLines){const svg=mealPhotoMarkup({photo,line,contour:[[100,100],[900,100],[900,900],[100,900]]});assert.match(svg,/clip-path="url\(#meal-mask-/);if(line==='none')assert.doesNotMatch(svg,/stroke-width=/);else assert.match(svg,/stroke-width=/)}
});
test('rewards page uses actual scoped claims, wallet and unlock progress',()=>{
 const book=add().book,markup=mealRewardsMarkup(book,15,today);
 assert.match(markup,/<strong>5<\/strong>/);assert.match(markup,/全部空间累计 15/);assert.match(markup,/1 \/ 4/);assert.match(markup,/1 \/ 7 天/);
 const html=readFileSync(new URL('./lab.html',import.meta.url),'utf8');
 assert.match(html,/data-couple-tab/);assert.match(html,/active&&coupleSection==='rewards'/);
});

test('meal scene uses character-specific living conditions and world, not a fixed table template',()=>{
 const inputs={persona:'住在学校宿舍，常用便当盒',world:{before:'习惯吃食堂',after:'周末在父母家'},clock:'当地中午',memory:'常去东区食堂',sharedExperience:'今天在学校',role:'小A',partner:'我',day:today,meal:'午餐',recent:[{role:'assistant',content:'刚下课'}],previousShares:[{caption:'食堂午饭'}]};
 const messages=buildRoleMealMessages(inputs);
 for(const text of [inputs.persona,inputs.world.before,inputs.world.after,inputs.clock,inputs.memory,inputs.sharedExperience,'经济条件','不要求每张都有水杯','不套用前一张照片'])assert.ok(messages[0].content.includes(text));
 assert.deepEqual(JSON.parse(messages[1].content).previousShares,inputs.previousShares);
 const html=readFileSync(new URL('./lab.html',import.meta.url),'utf8');
 assert.match(html,/api.buildRoleMealMessages/);
 assert.match(html,/orderedWorldBookEntries\(db.sharedWorldBook\?\?\[\],c.worldBook\),query\)/);
});

test('older personal food habits retain assistant attribution, ignore unrelated preference and user-only statement',()=>{
 const history=[{role:'user',content:'我喜欢吃甜点'},{role:'assistant',content:'我不吃香菜，平时自己做饭。',time:'2026-12-01'},{role:'user',content:'你平时喜欢喝什么？'},{role:'assistant',content:'我喜欢冰美式。',time:'2026-12-02'},{role:'assistant',content:'我喜欢这首歌。'},{role:'user',content:'我喜欢喝牛奶'},{role:'assistant',content:'知道了。'}];
 const evidence=selectMealHabitEvidence(history,{excludeRecent:0});
 assert.equal(evidence.length,2);assert.equal(evidence[0].roleReply,'我不吃香菜，平时自己做饭。');assert.equal(evidence[1].roleReply,'我喜欢冰美式。');assert.equal(evidence[1].question,'你平时喜欢喝什么？');
 const data=buildRoleMealMessages({habitEvidence:evidence});
 assert.match(data[0].content,/不能把对方爱吃的食物误当成本人偏好/);
 assert.match(data[0].content,/一次吃过某样食物不等于喜欢/);
 assert.deepEqual(JSON.parse(data[1].content).habitEvidence,evidence);
 assert.match(MEAL_HABIT_QUERY,/忌口/);
 assert.equal(selectMealHabitEvidence(history).length,0);
});

test('couple shares are searchable cognitive materials with scoped ownership, timestamp and no image inference',()=>{
 const first=add().book,book=add(first,'lunch','assistant',today,{caption:'今天在家煮面',imagePrompt:'private image style details'}).book;
 const rows=mealMemoryMaterials(book);
 assert.equal(rows.length,2);assert.ok(rows.every(r=>r.time===now));assert.match(rows[0].text,/对方分享/);assert.match(rows[1].text,/本人分享.*今天在家煮面/);
 assert.doesNotMatch(JSON.stringify(rows),/private image style details|base64/);
 assert.equal(mealMemoryMaterials(removeMeal(book,today,'assistant','lunch')).length,1);
 assert.equal(mealMemoryMaterials({records:{[mealKey(today,'user','breakfast')]:{photo}}}).length,0);
 const context=mealCognitiveContext({personalLife:{activity:{name:'刚买菜'}},memory:rows,behaviorHabits:[{text:'经常自炊'}],experienceCandidates:['oversized'],influencePaths:['not needed']});
 assert.equal(context.personalLife.activity.name,'刚买菜');assert.equal(context.experienceCandidates,undefined);
 assert.match(buildRoleMealMessages({cognition:context})[0].content,/认知中枢当前资料.*[\s\S]*刚买菜/);
 const html=readFileSync(new URL('./lab.html',import.meta.url),'utf8');
 assert.match(html,/mealMemoryMaterials\(db.coupleSpaces\?\.\[scope.branchId\]\?\.mealBook\)/);
 assert.match(html,/core.prepare\(db.cognitiveHub,scope,query,now.toISOString\(\),undefined/);
});

test('real cognitive core recalls meal share only after share timestamp',async()=>{
 const {CognitiveCore:core}=await import('./cognitive-core.mjs');
 const scope={roleId:'r',maskId:'m',branchId:'b'},hub=core.enable(null,scope,true);
 const book=add(undefined,'lunch','assistant',today,{caption:'今天午餐是荞麦面'}).book;
 const materials={memory:mealMemoryMaterials(book)},query='今天午餐吃的荞麦面';
 const after=core.prepare(hub,scope,query,today+'T13:00:00Z',undefined,materials);
 assert.ok(after.context.memory.some(r=>r.text.includes('荞麦面')));
 const before=core.prepare(hub,scope,query,today+'T11:00:00Z',undefined,materials);
 assert.equal(before.context.memory.length,0);
 assert.equal(core.prepare(hub,{...scope,maskId:'m2',branchId:'b2'},query,now,undefined,{memory:[]}),null);
});

test('near-field plate may extend outside left and right frame and retains outer rim',()=>{
 const w=100,h=140,rgba=new Uint8ClampedArray(w*h*4);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){const r=((x-50)/65)**2+((y-74)/62)**2;rgba.set(r<.68?[165,89,35,255]:r<1?[225,220,207,255]:[21,25,31,255],(y*w+x)*4)}
 const result=suggestMealContour(rgba,w,h);assert.equal(result.approximate,false);
 assert.ok(result.points.some(([x])=>x===0)&&result.points.some(([x])=>x===1000));
 assert.ok(Math.min(...result.points.map(p=>p[1]))<130);assert.ok(Math.max(...result.points.map(p=>p[1]))>920);
});
test('ambiguous result retains full photo; legacy placeholder ellipse is ignored',()=>{
 const r=suggestMealContour(new Uint8ClampedArray(64*64*4).fill(120),64,64);
 assert.deepEqual(r.points,[]);assert.equal(r.approximate,true);
 assert.doesNotMatch(mealPhotoMarkup({photo,contour:fallbackContour()}),/clip-path/);
 assert.doesNotMatch(mealPhotoMarkup({photo,contour:[]}),/clip-path/);
});
test('foreground and background correction marks alter the connected boundary',()=>{
 const w=64,h=64,rgba=new Uint8ClampedArray(w*h*4);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++)rgba.set(x>13&&x<51&&y>14&&y<50?[220,115,35,255]:[20,35,45,255],(y*w+x)*4);
 const base=suggestMealContour(rgba,w,h).points,keep=suggestMealContour(rgba,w,h,[{x:850,y:500,keep:true}]).points,remove=suggestMealContour(rgba,w,h,[{x:780,y:500,keep:false}]).points;
 assert.ok(Math.max(...keep.map(p=>p[0]))>Math.max(...base.map(p=>p[0])));
 assert.notDeepEqual(remove,base);
});

test('AI probability maps preserve frame-touching bowl perimeter and reject uniform masks',async()=>{
 const {mealAiContour}=await import('./phone-couple-meals.mjs');const w=80,h=96,mask=new Float32Array(w*h);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++)mask[y*w+x]=((x-40)/48)**2+((y-48)/39)**2<1?.99:.01;
 const contour=mealAiContour(mask,w,h);assert.ok(contour.length>10);assert.ok(contour.some(([x])=>x===0)&&contour.some(([x])=>x===1000));
 assert.ok(Math.min(...contour.map(p=>p[1]))<120);assert.deepEqual(mealAiContour(new Float32Array(w*h).fill(.2),w,h),[]);
 assert.deepEqual(mealAiContour(new Float32Array(w*h).fill(1),w,h),[]);
});
test('photo editor only exposes photo selection, outline style and save/cancel; inference starts automatically',()=>{
 const src=readFileSync(new URL('./phone-couple-meals.mjs',import.meta.url),'utf8'),editor=src.slice(src.indexOf(' function openEditor('));
 assert.match(editor,/data-pick/);assert.match(editor,/name="line"/);assert.match(editor,/file.onchange=.*await auto\(\)/);assert.doesNotMatch(editor,/data-trace|data-seed|data-auto|name="cutout"|name="lineColor"/);
});
