import {mountMealWall as mountView} from './phone-meal-wall.mjs';
const mountMealWall=options=>mountView(mealWallServices(),options);
import {readPhoneSource} from './phone-core-source-fixture.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {normalizeMealBook,putMeal,removeMeal,mealKey,earnedMealPoints,mealWallet,parseRoleMeal,normalizeContour,mealPhotoMarkup,suggestMealContour,mealLines,mealRewardsMarkup,buildRoleMealMessages,selectMealHabitEvidence,MEAL_HABIT_QUERY,mealMemoryMaterials,mealCognitiveContext,fallbackContour,mealDailyProgress,mealDayEntries,mealChatContext,parseMealShareAction,mealJournalMarkup,mealWallServices,releaseClosedMealWalls,mealTimelineDays,mealSearchDays,mealEntryPositions,putMealImpression,mealImpressionMaterials,mealImpressionContext,mealPartnerReferences,mealPhotoObservation,markMealObserved,mealComicMarkup,mealCalendarDays,mealCalendarMarkup,mealMonthOffset,mealToolbarMarkup} from './phone-couple-meals.mjs';
const today='2026-12-11',now=today+'T12:00:00Z',photo='data:image/jpeg;base64,YQ==';
const add=(book,meal='breakfast',actor='user',day=today,entry={photo,caption:'餐桌日常'})=>putMeal(book,{day,actor,meal,entry,today,now});
test('unlimited shares append, mutual reward once per day, edits and deletion cannot farm points',()=>{
 const first=add();assert.equal(first.points,0);assert.deepEqual(first.unlocked,['first']);
 let r=add(first.book);assert.equal(r.points,0);assert.equal(Object.keys(r.book.records).length,2);assert.notEqual(first.recordKey,r.recordKey);
 r=add(r.book,'other','assistant',today,{caption:'好吃！'});assert.equal(r.points,5);assert.ok(r.unlocked.includes('together'));
 const roleKey=r.recordKey;for(let i=0;i<12;i++)r=add(r.book,'other');assert.equal(r.points,0);assert.equal(mealDayEntries(r.book,today).length,15);assert.equal(earnedMealPoints(r.book),5);
 const edited=putMeal(r.book,{day:today,actor:'user',meal:'breakfast',recordKey:first.recordKey,entry:{photo,caption:'难吃'},today,now:'2026-12-11T13:00:00Z'});
 assert.equal(edited.points,0);assert.equal(edited.book.records[first.recordKey].time,now);assert.equal(edited.book.records[first.recordKey].caption,'难吃');
 const deleted=removeMeal(edited.book,today,'assistant','other',roleKey);assert.equal(mealDailyProgress(deleted,today).assistant,0);assert.equal(mealDailyProgress(deleted,today).claimed,true);
 r=add(deleted,'other','assistant',today,{caption:'再分享'});assert.equal(r.points,0);assert.equal(earnedMealPoints(r.book),5);
 r=add(r.book,'breakfast','user','2026-12-10');assert.equal(r.points,0);
 assert.throws(()=>add(r.book,'dinner','user','2026-12-12'));
 assert.throws(()=>add(r.book,'lunch','user',today,{caption:'无照片'}));
});
test('role can share first, text entry counts, daily points are scoped and old claims are preserved',()=>{
 const role=add(undefined,'other','assistant',today,{caption:'吃了饭',imagePrompt:'日常饭菜摄影'});
 assert.equal(role.points,0);assert.equal(role.book.records[role.recordKey].source,'role-text');
 const own=add(role.book);assert.equal(own.points,5);assert.equal(own.book.records[own.recordKey].photo,photo);
 assert.equal(mealWallet({a:{mealBook:own.book},b:{mealBook:add().book}}),5);
 const legacyKey=mealKey(today,'user','lunch'),legacy={records:{[legacyKey]:{photo,time:now}},claims:{[legacyKey]:true,[mealKey(today,'user','dinner')]:true}};
 const upgraded=add(legacy,'other','assistant',today,{caption:'新照片'});assert.equal(upgraded.points,0);assert.equal(earnedMealPoints(upgraded.book),10);assert.ok(upgraded.book.records[legacyKey]);
});
test('nonconsecutive seven days unlock achievement without encouraging a streak',()=>{
 let book;for(const day of ['2026-11-01','2026-11-05','2026-11-10','2026-11-15','2026-11-20','2026-12-01',today])book=add(book,'breakfast','user',day).book;
 assert.ok(book.unlocks.seven);assert.equal(earnedMealPoints(book),0);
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
test('invitation management prioritizes active spaces and opens selected role without switching chat identity',()=>{
 const html=readPhoneSource(),start=html.indexOf('function coupleSnowMarkup()'),end=html.indexOf('function beMountCoupleMealWall',start),els=new Map();
 const shell={innerHTML:'',scrollTop:5,querySelector:k=>els.get(k)||els.set(k,{dataset:{},style:{},querySelector:()=>null}).get(k),querySelectorAll:()=>[]};
 const m={id:'m1',name:'我'},m2={id:'m2',name:'另一面具'},db={cards:[{id:'c1',name:'未开通'},{id:'c2',name:'已开通'}],masks:[m,m2],cid:'c1',mid:'m1'};
 const ctx=vm.createContext({db,shell,mask:()=>db.masks.find(x=>x.id===db.mid),coupleSelection:null,coupleSection:'home',card:()=>db.cards[0],coupleState:c=>c.id==='c2'?{status:'active',startDate:today}:null,coupleDays:()=>1,coupleLabels:{},avatarMarkup:c=>c.name,esc:String,beWallpaperImage:()=>'',beWallpaperTarget:()=>'',beCouplePage:()=>{},document:{documentElement:{dataset:{}},querySelector:()=>null}});
 vm.runInContext(html.slice(html.indexOf('const beSolidWallpapers='),html.indexOf('function beDefaultBackgroundSettings'))+html.slice(start,end),ctx);vm.runInContext('beCoupleManageChooser()',ctx);
 assert.ok(shell.innerHTML.indexOf('data-couple-role="c2"')<shell.innerHTML.indexOf('data-couple-role="c1"'));
 vm.runInContext("coupleChooseRole('c2')",ctx);assert.equal(ctx.coupleSelection.cid,'c2');assert.equal(db.cid,'c1');assert.equal(ctx.coupleSelection.mid,'m1');
 assert.doesNotMatch(shell.innerHTML,/beCouplePickMask|选择面具|当前面具/);
 db.mid='m2';vm.runInContext('beCoupleManageChooser()',ctx);vm.runInContext("coupleChooseRole('c2')",ctx);assert.equal(ctx.coupleSelection.mid,'m2');assert.equal(db.mid,'m2');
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
 const book=add(add().book,'other','assistant',today,{caption:'好吃'}).book,markup=mealRewardsMarkup(book,15,today);
 assert.match(markup,/<strong>5<\/strong>/);assert.match(markup,/所有空间累计金币 15/);assert.match(markup,/2 \/ 4/);assert.match(markup,/1 \/ 7 天/);
 const html=readPhoneSource();
 assert.match(html,/data-couple-tab/);assert.match(html,/active&&coupleSection==='rewards'/);
});

test('meal scene uses character-specific living conditions and world, not a fixed table template',()=>{
 const inputs={persona:'住在学校宿舍，常用便当盒',world:{before:'习惯吃食堂',after:'周末在父母家'},clock:'当地中午',memory:'常去东区食堂',sharedExperience:'今天在学校',role:'小A',partner:'我',day:today,meal:'午餐',recent:[{role:'assistant',content:'刚下课'}],previousShares:[{caption:'食堂午饭'}]};
 const messages=buildRoleMealMessages(inputs);
 for(const text of [inputs.persona,inputs.world.before,inputs.world.after,inputs.clock,inputs.memory,inputs.sharedExperience,'经济条件','不要求每张都有水杯','不套用前一张照片'])assert.ok(messages[0].content.includes(text));
 assert.deepEqual(JSON.parse(messages[1].content).previousShares,inputs.previousShares);
 const html=readPhoneSource();
 assert.match(html,/api.buildRoleMealMessages/);
 assert.match(html,/orderedWorldBookEntries\(db.sharedWorldBook\?\?\[\],c.worldBook,c.id\),query\)/);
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
 assert.equal(mealMemoryMaterials(removeMeal(book,today,'assistant','lunch',Object.keys(book.records).find(k=>k.includes('|assistant|')))).length,1);
 assert.equal(mealMemoryMaterials({records:{[mealKey(today,'user','breakfast')]:{photo}}}).length,0);
 const context=mealCognitiveContext({personalLife:{activity:{name:'刚买菜'}},memory:rows,behaviorHabits:[{text:'经常自炊'}],experienceCandidates:['oversized'],influencePaths:['not needed']});
 assert.equal(context.personalLife.activity.name,'刚买菜');assert.equal(context.experienceCandidates,undefined);
 assert.match(buildRoleMealMessages({cognition:context})[0].content,/认知中枢当前资料.*[\s\S]*刚买菜/);
 const html=readPhoneSource();
 assert.ok(html.includes("space=db.coupleSpaces?.[pair(c,m)],active=space?.status==='active'"));
 assert.ok(html.includes("space:active?[...(window.__beCoupleMeals?.mealMemoryMaterials(space.mealBook)"));
 assert.match(html,/core.prepareApp\(db.cognitiveHub,scope,query,now.toISOString\(\),undefined/);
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
 const src=readFileSync(new URL('./phone-meal-wall.mjs',import.meta.url),'utf8'),editor=src.slice(src.indexOf(' function openEditor('));
 assert.match(editor,/data-pick/);assert.match(editor,/name="line"/);assert.match(editor,/file.onchange=.*await auto\(\)/);assert.match(editor,/name="cutout"/);assert.doesNotMatch(editor,/data-trace|data-seed|data-auto|name="lineColor"/);
});

test('chat prompts expose only current pair real meal records and real share control; invalid or rerolled actions are stripped',async()=>{
 const api=await import('./phone-couple-meals.mjs'),entry=add(undefined,'other','assistant',today,{caption:'这碗辣面太好吃了'}),other=add(undefined,'other','assistant',today,{caption:'秘密蛋糕'});
 const linked=await import('./phone-linked-accounts.mjs');
 const ctx=vm.createContext({beLinkedRolePrompt:()=>'',window:{__beCoupleMeals:api,__beLinkedAccounts:linked},db:{coupleSpaces:{'a-m':{status:'active',startDate:today,mealBook:entry.book},'b-m':{status:'active',startDate:today,mealBook:other.book}}},pair:(c,m)=>c.id+'-'+m.id,card:()=>({id:'a'}),mask:()=>({id:'m'}),uid:()=> 'id',Date:class extends Date {constructor(...args){super(...(args.length?args:[now]))}}});
 const html=readPhoneSource(),a=html.indexOf('function coupleState('),b=html.indexOf('function coupleCardMarkup',a);vm.runInContext(html.slice(a,b),ctx);
 const prompt=vm.runInContext("couplePrompt({id:'a'},{id:'m'})",ctx);for(const phrase of ['不限餐次和次数','这碗辣面太好吃了','MEAL_SHARE','纪念日','成就'])assert.ok(prompt.includes(phrase));assert.ok(!prompt.includes('秘密蛋糕'));
 const action='好的，给你看。\n[[MEAL_SHARE:{"share":true,"caption":"这碗面好吃","imagePrompt":"一碗面"}]]';
 ctx.action=action;const res=vm.runInContext("coupleParseReply(action,{id:'a'},{id:'m'},'"+now+"')",ctx);assert.equal(res.content,'好的，给你看。');assert.equal(res.mealShare.caption,'这碗面好吃');
 assert.equal(vm.runInContext("coupleParseReply(action,{id:'a'},{id:'m'},'"+now+"',false)",ctx).mealShare,undefined);
 assert.equal(vm.runInContext("coupleParseReply(action,{id:'not-open'},{id:'m'},'"+now+"')",ctx).mealShare,undefined);
 assert.equal(parseMealShareAction(action+action).entry,undefined);assert.equal(parseMealShareAction('答应哦 [[MEAL_SHARE:{').content,'答应哦');
 assert.match(html,/if\(coupleResult\.mealShare\).*api\.putMeal/);assert.match(html,/if\(committed&&mealPhotoJob\)void coupleFinishChatMealPhoto/);
});

test('old role text share can generate from original caption; cutout failure keeps generated photo',async()=>{
 const {makeRoleMealEntry,mealImageScene}=await import('./phone-couple-meals.mjs');const record={caption:'刚煮好的番茄蛋汤，锅里还温着你的份。'};let prompt='',calls=0;
 const r=await makeRoleMealEntry(record,{generateImage:async args=>{calls++;prompt=args.prompt;return new Blob(['image'],{type:'image/png'})},readPhoto:async()=>photo,analyzePhoto:async()=>{throw Error('cutout crashed')}});
 assert.equal(calls,1);assert.match(prompt,/番茄蛋汤/);assert.equal(r.data.photo,photo);assert.equal(r.data.source,'role-image');assert.equal(r.data.cutout,false);assert.equal(r.imageError,'');assert.equal(mealImageScene({caption:'面',imagePrompt:'真实的陶瓷碗'}),'真实的陶瓷碗');
});
test('meal photo errors explain missing settings, HTTP, read failure and never expose raw provider errors',async()=>{
 const {makeRoleMealEntry}=await import('./phone-couple-meals.mjs');const entry={caption:'番茄蛋汤'};
 const disabled=await makeRoleMealEntry(entry);assert.match(disabled.imageError,/未启用或未保存/);assert.equal(disabled.data.caption,entry.caption);
 const failed=await makeRoleMealEntry(entry,{generateImage:async()=>{throw Error('服务返回 HTTP 401，secret-key')}});assert.match(failed.imageError,/HTTP 401/);assert.doesNotMatch(failed.imageError,/secret-key/);
 const badRead=await makeRoleMealEntry(entry,{generateImage:async()=>new Blob(['test']),readPhoto:async()=>{throw Error('decode failure')}});assert.match(badRead.imageError,/无法读取/);
});
test('photo retry updates the same record, keeps date and points, protects duplicate jobs',async()=>{
 const {runMealPhotoJob,isMealPhotoBusy}=await import('./phone-couple-meals.mjs');const first=add(undefined,'other','assistant',today,{caption:'番茄汤'});const book=add(first.book).book;
 const retry=putMeal(book,{day:today,actor:'assistant',meal:'other',recordKey:first.recordKey,entry:{caption:'番茄汤',photo},today,now:'2026-12-11T13:00:00Z'});assert.equal(retry.points,0);assert.equal(Object.keys(retry.book.records).length,2);assert.equal(retry.book.records[first.recordKey].time,now);assert.equal(earnedMealPoints(retry.book),5);
 let resolve;const firstJob=runMealPhotoJob('scope',first.recordKey,()=>new Promise(r=>{resolve=r}));assert.equal(isMealPhotoBusy('scope',first.recordKey),true);assert.equal(await runMealPhotoJob('scope',first.recordKey,()=>{throw Error('duplicate')}),false);resolve(true);await firstJob;assert.equal(isMealPhotoBusy('scope',first.recordKey),false);
});


test('continuous date album orders days, pairs corresponding shares in fixed authorship columns, without horizontal paging',()=>{
 const first=add(),second=add(first.book,'other','assistant',today,{caption:'今天的面很好吃',imageError:'生图失败'}),third=add(second.book,'other','assistant','2026-12-07',{caption:'旧记录',food:'面条'});
 const opt={book:third.book,days:mealTimelineDays(third.book,today),today,roleName:'阿生',maskName:'觎烬'};
 const markup=mealJournalMarkup(opt);
 assert.deepEqual([...markup.matchAll(/data-meal-date="(.*?)"/g)].map(x=>x[1]),['2026-12-07','2026-12-10','2026-12-11']);
 assert.match(markup,/data-actor="assistant"/);assert.match(markup,/data-actor="user"/);
 assert.match(markup,/class="beMealDateNumerals">12\.11/);assert.match(markup,/星期五/);
 assert.match(markup,/class="beMealPhoto"/);assert.match(markup,/今天的面很好吃/);assert.match(markup,/生图失败/);
 assert.match(markup,/data-retry-photo=/);assert.match(markup,/<details class="beMealEntryMenu">/);
 assert.equal([...markup.matchAll(/data-user-meal/g)].length,1);assert.equal([...markup.matchAll(/data-role-meal/g)].length,1);
 assert.equal([...markup.matchAll(/data-edit-meal=/g)].length,1);assert.equal([...markup.matchAll(/data-remove-meal=/g)].length,3);
 assert.doesNotMatch(markup,/data-day=|TABLE FOR TWO|未分享|任意次数分享|这一页还没有贴纸/);
 assert.match(markup,/data-meal-search/);
 assert.deepEqual(mealEntryPositions([['2026-12-11|user|other|1',{}],['2026-12-11|assistant|other|2',{}],['2026-12-11|user|other|3',{}],['2026-12-11|user|other|4',{}]]).map(x=>[x.actor,x.row]),[['user',1],['assistant',1],['user',2],['user',3]]);
 assert.deepEqual(mealSearchDays(third.book,'12.07').map(x=>x.day),['2026-12-07']);
 assert.deepEqual(mealSearchDays(third.book,'面条').map(x=>x.day),['2026-12-07']);
 assert.equal(mealSearchDays(third.book)[0].entries.length,2);
 const css=readFileSync(new URL('./phone-couple-meals.css',import.meta.url),'utf8');
 assert.match(css,/data-actor="assistant"\]\{grid-column:1/);assert.match(css,/data-actor="user"\]\{grid-column:2/);
});
test('mount resolves yesterday, maintains historical range, supports indexed date jump',()=>{
 const nodes=new Map(),node=k=>{if(!nodes.has(k))nodes.set(k,{dataset:{},value:''});return nodes.get(k)};
 let book=add(undefined,'other','assistant','2026-12-10',{caption:'昨日'}).book;
 for(let i=1;i<10;i++)book=add(book,'other','assistant','2026-12-0'+i,{caption:'较早'}).book;
 const host={isConnected:true,innerHTML:'',querySelector:node,querySelectorAll:()=>[]};
 const album=mountMealWall({host,scopeKey:'album-test',roleName:'对方',maskName:'我',read:()=>book,dayNow:()=>today});
 assert.match(host.innerHTML,/data-meal-date="2026-12-10"/);assert.match(host.innerHTML,/data-meal-date="2026-12-11"/);
 assert.match(host.innerHTML,/data-meal-more="before"/);assert.doesNotMatch(host.innerHTML,/data-meal-date="2026-12-01"/);
 album.jump('2026-12-01');assert.match(host.innerHTML,/data-meal-date="2026-12-01"/);assert.match(host.innerHTML,/data-meal-more="after"/);
 assert.equal(typeof node('[data-user-meal]').onclick,'function');assert.equal(typeof node('[data-meal-search]').onclick,'function');
 host.isConnected=false;releaseClosedMealWalls();assert.equal(mealWallServices().wallRefreshes.has("album-test"),false);
});
test('role food impressions have scoped evidence, distinguish own strong evaluation and partner wishes, survive photo updates',()=>{
 const entry=parseRoleMeal(JSON.stringify({share:true,caption:'这碗汤真的太好吃了',imagePrompt:'番茄汤',impression:{kind:'loved',food:'番茄汤',detail:'酸甜清爽'}}));
 const self=add(undefined,'other','assistant',today,entry);
 const partner=add(self.book,'other','user',today,{photo,food:'烤栗子',caption:'今天的烤栗子'});
 let book=putMealImpression(partner.book,{recordId:partner.recordKey,impression:{kind:'want',food:'烤栗子',detail:'看她分享后想尝尝'},now});
 assert.equal(mealImpressionMaterials(book).length,2);
 assert.match(mealImpressionContext(book),/特别好吃.*番茄汤/);assert.match(mealImpressionContext(book),/想尝试.*烤栗子/);
 assert.match(mealMemoryMaterials(book).find(x=>x.id.includes('impression:')&&x.text.includes('烤栗子')).basis,/想吃不代表吃过/);
 assert.equal(mealPartnerReferences(book)[0].id,partner.recordKey);
 assert.equal(putMealImpression(book,{recordId:partner.recordKey,impression:{kind:'loved',food:'栗子',detail:'好吃'},now}),null);
 assert.equal(putMealImpression(book,{recordId:'missing',impression:{kind:'want',food:'栗子',detail:'想吃'},now}),null);
 const photoUpdated=putMeal(book,{day:today,actor:'assistant',meal:'other',entry:{...book.records[self.recordKey],photo},recordKey:self.recordKey,today,now}).book;
 assert.equal(mealImpressionMaterials(photoUpdated).length,2);
 assert.equal(mealImpressionMaterials(removeMeal(photoUpdated,today,'user','other',partner.recordKey)).length,1);
 const edited=putMeal(photoUpdated,{day:today,actor:'user',meal:'other',entry:{photo,food:'豆花',caption:'更正'},recordKey:partner.recordKey,today,now}).book;
 assert.equal(mealImpressionMaterials(edited).length,1);
 const ordinary=add(undefined,'other','assistant',today,{caption:'午饭吃面'}).book;assert.equal(mealImpressionMaterials(ordinary).length,0);
});
test('photo-only partner wish requires a successfully observed source and drops on source replacement',()=>{
 const r=add(undefined,'other','user',today,{photo}),wish={kind:'want',food:'看起来像面条',detail:'想尝尝'};
 assert.equal(putMealImpression(r.book,{recordId:r.recordKey,impression:wish,now}),null);
 const observation=mealPhotoObservation(r.book);assert.equal(observation.id,r.recordKey);
 const marked=markMealObserved({},observation.id,observation.stamp);assert.equal(mealPhotoObservation(r.book,marked),null);
 const next=putMealImpression(r.book,{recordId:r.recordKey,impression:wish,now,observedRecordId:observation.id});
 assert.match(mealImpressionMaterials(next)[0].basis,/视觉印象/);assert.doesNotMatch(mealImpressionMaterials(next)[0].text,/base64/);
 const edited=putMeal(next,{day:today,actor:'user',meal:'other',entry:{photo:'data:image/jpeg;base64,Yg=='},recordKey:r.recordKey,today,now}).book;
 assert.equal(mealImpressionMaterials(edited).length,0);assert.equal(mealPhotoObservation(edited,marked).id,r.recordKey);
});

test('paired left/right meal stickers stagger more, with compact date boundaries and original comic speech shapes',()=>{
 const rows=[['2026-12-11|user|other|1',{}],['2026-12-11|user|other|2',{}],['2026-12-11|assistant|other|3',{}],['2026-12-11|assistant|other|4',{}]];
 assert.deepEqual(mealEntryPositions(rows).map(x=>x.row),[1,2,1,2]);
 const css=readFileSync(new URL('./phone-couple-meals.css',import.meta.url),'utf8');
 assert.match(css,/data-actor="user"\]\{grid-column:2;margin-top:0\}/);
 assert.match(css,/data-actor="user"\]\[data-paired="true"\]\{margin-top:32px\}/);
 assert.match(css,/\.beMealTimeline\{display:grid;gap:4px;min-width:0;align-content:start;grid-auto-rows:max-content/);
 assert.match(css,/\.beMealDaySection\{[^}]*padding:0;display:grid;gap:8px;align-content:start;grid-template-rows:max-content max-content/);
 assert.match(css,/gap:17px 11px;align-items:start;padding:8px 1px 0;min-height:0;align-content:start;grid-auto-rows:max-content/);
 assert.match(css,/\.beMealDaySection \.beMealDateLabel\{[^}]*padding:0 0 3px\}/);
 assert.match(css,/\.beMealDaySection \.beMealScrapbook \.beMealEntry\[data-actor\]\{[^}]*padding:0\}/);
 assert.deepEqual(mealEntryPositions(rows).map(x=>x.paired),[true,true,true,true]);
 assert.deepEqual(mealEntryPositions(rows.slice(0,3)).map(x=>x.paired),[true,false,true]);
 assert.equal(mealEntryPositions(rows.slice(0,1))[0].paired,false);
 let pairedBook=add(undefined,'other','assistant',today,{photo}).book;
 pairedBook=add(pairedBook,'other','user',today,{photo}).book;
 const pairedMarkup=mealJournalMarkup({book:pairedBook,day:today,today,roleName:'A',maskName:'M'});
 assert.match(pairedMarkup,/data-actor="user" data-paired="true"/);
 assert.match(css,/\.beMealComic\{[^}]*margin-top:-14px/);
 assert.match(mealComicMarkup('好吃！'),/data-comic-shape="burst"/);
 assert.match(mealComicMarkup('刚煮好的汤，锅里还温着你的份。'),/data-comic-shape="cloud"/);
 assert.match(mealComicMarkup('很长的留言'.repeat(15)),/data-comic-shape="speech"/);
 const bubble=mealComicMarkup('<img src=x>');
 assert.match(bubble,/&lt;img src=x&gt;/);assert.match(bubble,/<svg[^>]*aria-hidden="true"/);assert.doesNotMatch(bubble,/<img/);
 const markup=mealJournalMarkup({book:add().book,day:today,today,roleName:'A',maskName:'M'});
 assert.match(markup,/class="beMealPhotoNote"><div class="beMealPicture"/);
});
test('calendar highlights only days with saved shares, correct weekday alignment and leap-year month navigation',()=>{
 let book=add(undefined,'other','user','2026-12-01',{photo}).book;
 book=add(book,'other','assistant','2026-12-10',{caption:'汤'}).book;
 book=add(book,'other','user','2026-12-10',{photo}).book;
 book=add(book,'other','user','2026-11-19',{photo}).book;
 const days=mealCalendarDays(book,'2026-12',today);
 assert.equal(days[0],null);assert.equal(days[1].day,'2026-12-01');
 assert.deepEqual(days.filter(x=>x?.shared).map(x=>[x.day,x.count]),[['2026-12-01',1],['2026-12-10',2]]);
 assert.equal(days.find(x=>x?.day==='2026-12-11').shared,false);
 assert.equal(days.find(x=>x?.day==='2026-12-31').shared,false);
 const markup=mealCalendarMarkup(book,'2026-12',today);
 assert.deepEqual([...markup.matchAll(/data-jump-date="(.*?)"/g)].map(x=>x[1]),['2026-12-01','2026-12-10']);
 assert.match(markup,/data-shared="false" disabled aria-label="2026-12-02，无分享"/);
 assert.match(markup,/data-meal-month="1"[^>]*disabled/);
 assert.equal(mealMonthOffset('2026-12',1),'2027-01');assert.equal(mealMonthOffset('2026-01',-1),'2025-12');
 assert.equal(mealCalendarDays({},'2024-02','2024-02-29').filter(Boolean).length,29);
 assert.equal(mealCalendarDays({},'2023-02','2023-02-28').filter(Boolean).length,28);
 assert.match(mealCalendarMarkup(book,'2026-11',today),/data-jump-date="2026-11-19"/);
});
test('mounted fixed toolbar is outside date content; calendar controls navigate only to populated dates',t=>{
 const nodes=new Map(),node=k=>{if(!nodes.has(k))nodes.set(k,{dataset:{},value:''});return nodes.get(k)};
 const book=add(add(undefined,'other','assistant','2026-12-10',{caption:'昨天'}).book,'other','user','2026-11-19',{photo}).book;
 const toolbar={innerHTML:'',querySelector:node};
 const host={isConnected:true,innerHTML:'',querySelector:node,querySelectorAll:()=>[],closest:()=>null};
 const jumpEvents=[],calendar={innerHTML:'',querySelectorAll(k){const key=k==='[data-jump-date]'?'jump-date':'meal-month',attr=key==='jump-date'?'jumpDate':'mealMonth';return [...this.innerHTML.matchAll(new RegExp('data-'+key+'="([^"]+)"','g'))].map(x=>({dataset:{[attr]:x[1]}}))}};
 // Keep the bound instances across draw, just like actual DOM elements.
 const cache=new Map();calendar.querySelectorAll=function(k){const key=k==='[data-jump-date]'?'jump-date':'meal-month',attr=key==='jump-date'?'jumpDate':'mealMonth';return [...this.innerHTML.matchAll(new RegExp('data-'+key+'="([^"]+)"','g'))].map(x=>{const id=k+x[1];if(!cache.has(id))cache.set(id,{dataset:{[attr]:x[1]}});return cache.get(id)})};
 const close={},dialog={open:false,querySelector:k=>k==='.beMealCalendar'?calendar:close,setAttribute(){},addEventListener(){},showModal(){this.open=true},focus(){},close(){this.open=false;jumpEvents.push('closed')}};
 const old=globalThis.document;globalThis.document={querySelector:()=>null,createElement:()=>dialog,body:{append(){}}};t.after(()=>{globalThis.document=old});
 mountMealWall({host,toolbarHost:toolbar,scopeKey:'fixed-toolbar-test',roleName:'A',maskName:'M',read:()=>book,dayNow:()=>today});
 assert.match(toolbar.innerHTML,/data-meal-search/);assert.doesNotMatch(host.innerHTML,/beMealTimelineToolbar|data-user-meal/);
 assert.match(host.innerHTML,/data-meal-date="2026-12-10"/);
 node('[data-meal-search]').onclick();assert.equal(dialog.open,true);assert.match(calendar.innerHTML,/data-jump-date="2026-12-10"/);
 cache.get('[data-meal-month]-1').onclick();assert.match(calendar.innerHTML,/data-jump-date="2026-11-19"/);
 cache.get('[data-jump-date]2026-11-19').onclick();assert.equal(dialog.open,false);assert.match(host.innerHTML,/data-meal-date="2026-11-19"/);
 const css=readFileSync(new URL('./phone-couple-meals.css',import.meta.url),'utf8');
 assert.match(css,/#coupleMealToolbar\{position:absolute/);assert.match(css,/data-couple-section="meals"\] \.beCoupleScroll\{position:absolute;inset:/);
 host.isConnected=false;
});


test('normal meal gallery keeps sharing and search, only Settings has edit/remove/retry controls',()=>{
 const book=add(add().book,'other','assistant',today,{caption:'对方吃饭',imagePrompt:'meal'}).book;
 const opts={book,day:today,today,roleName:'A',maskName:'M'};
 const normal=mealJournalMarkup({...opts,management:false});
 assert.match(normal,/data-user-meal|data-role-meal/);assert.match(normal,/data-meal-search/);
 assert.doesNotMatch(normal,/data-edit-meal|data-remove-meal|data-retry-photo/);
 const manage=mealJournalMarkup({...opts,management:true,manageOnly:true});
 assert.match(manage,/餐桌记录管理/);assert.match(manage,/data-edit-meal/);assert.match(manage,/data-remove-meal/);assert.match(manage,/data-retry-photo/);assert.match(manage,/data-meal-search/);
 assert.doesNotMatch(manage,/data-user-meal|data-role-meal/);
});
