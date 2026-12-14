import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {normalizeMealBook,putMeal,removeMeal,mealKey,earnedMealPoints,mealWallet,parseRoleMeal,normalizeContour,mealPhotoMarkup,suggestMealContour,mealLines,mealRewardsMarkup,buildRoleMealMessages,selectMealHabitEvidence,MEAL_HABIT_QUERY,mealMemoryMaterials,mealCognitiveContext,fallbackContour,mealDailyProgress,mealDayEntries,mealChatContext,parseMealShareAction,mealJournalMarkup,mountMealWall} from './phone-couple-meals.mjs';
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
 const book=add(add().book,'other','assistant',today,{caption:'好吃'}).book,markup=mealRewardsMarkup(book,15,today);
 assert.match(markup,/<strong>5<\/strong>/);assert.match(markup,/全部空间累计 15/);assert.match(markup,/2 \/ 4/);assert.match(markup,/1 \/ 7 天/);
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
 assert.equal(mealMemoryMaterials(removeMeal(book,today,'assistant','lunch',Object.keys(book.records).find(k=>k.includes('|assistant|')))).length,1);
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

test('chat prompts expose only current pair real meal records and real share control; invalid or rerolled actions are stripped',async()=>{
 const api=await import('./phone-couple-meals.mjs'),entry=add(undefined,'other','assistant',today,{caption:'这碗辣面太好吃了'}),other=add(undefined,'other','assistant',today,{caption:'秘密蛋糕'});
 const ctx=vm.createContext({window:{__beCoupleMeals:api},db:{coupleSpaces:{'a-m':{status:'active',startDate:today,mealBook:entry.book},'b-m':{status:'active',startDate:today,mealBook:other.book}}},pair:(c,m)=>c.id+'-'+m.id,card:()=>({id:'a'}),mask:()=>({id:'m'}),uid:()=> 'id',Date:class extends Date {constructor(...args){super(...(args.length?args:[now]))}}});
 const html=readFileSync(new URL('./lab.html',import.meta.url),'utf8'),a=html.indexOf('function coupleState('),b=html.indexOf('function coupleCardMarkup',a);vm.runInContext(html.slice(a,b),ctx);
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

test('meal album has a compact date masthead and exactly one share action in both empty and occupied states',()=>{
 const opt={day:today,today,roleName:'阿生',maskName:'觎烬'};
 const empty=mealJournalMarkup(opt);
 assert.match(empty,/class="beMealDateNumerals">12\.11/);
 assert.match(empty,/星期五/);
 assert.match(empty,/data-entries="empty"/);
 assert.equal([...empty.matchAll(/data-user-meal/g)].length,1);
 assert.equal([...empty.matchAll(/data-role-meal/g)].length,1);
 assert.doesNotMatch(empty,/TABLE FOR TWO|好吃的、难吃的|未分享|任意次数分享|这一页还没有贴纸|今日互相分享奖励/);
 const first=add(),second=add(first.book,'other','assistant',today,{caption:'今天的面很好吃',imageError:'生图失败'});
 const filled=mealJournalMarkup({...opt,book:second.book});
 assert.match(filled,/data-entries="many"/);
 assert.match(filled,/class="beMealPhoto"/);
 assert.match(filled,/今天的面很好吃/);
 assert.match(filled,/生图失败/);
 assert.match(filled,/data-retry-photo=/);
 assert.match(filled,/<details class="beMealEntryMenu">/);
 assert.equal([...filled.matchAll(/data-user-meal/g)].length,1);
 assert.equal([...filled.matchAll(/data-role-meal/g)].length,1);
 assert.equal([...filled.matchAll(/data-edit-meal=/g)].length,1);
 assert.equal([...filled.matchAll(/data-remove-meal=/g)].length,2);
 const single=mealJournalMarkup({...opt,book:first.book});
 assert.ok(single.indexOf('class="beMealPhoto"')<single.indexOf('class="beMealJournalMeta"'));
 assert.match(single,/data-entries="single"/);
 const historic=mealJournalMarkup({...opt,day:'2026-12-10',status:'保存失败'});
 assert.doesNotMatch(historic,/data-role-meal/);
 assert.match(historic,/role="status">保存失败/);
 assert.equal([...historic.matchAll(/data-user-meal/g)].length,1);
 const waiting=mealJournalMarkup({...opt,job:true});
 assert.match(waiting,/data-role-meal[^>]*disabled/);
});
test('mounted album changes dates and preserves the share and invite controls',()=>{
 const nodes=new Map(),node=k=>{if(!nodes.has(k))nodes.set(k,{dataset:{},value:''});return nodes.get(k)};
 const prev=node('prev'),next=node('next');prev.dataset.day='-1';next.dataset.day='1';
 const host={isConnected:true,innerHTML:'',querySelector(k){return k==='[data-role-meal]'&&!this.innerHTML.includes('data-role-meal')?null:node(k)},querySelectorAll(k){return k==='[data-day]'?[prev,next]:[]}};
 mountMealWall({host,scopeKey:'album-test',roleName:'对方',maskName:'我',read:()=>({}),dayNow:()=>today});
 assert.match(host.innerHTML,/value="2026-12-11"/);
 prev.onclick();assert.match(host.innerHTML,/value="2026-12-10"/);assert.doesNotMatch(host.innerHTML,/data-role-meal/);
 next.onclick();assert.match(host.innerHTML,/value="2026-12-11"/);assert.match(host.innerHTML,/data-role-meal/);
 next.onclick();assert.match(host.innerHTML,/value="2026-12-11"/);
 node('input[type=date]').onchange({target:{value:'2026-12-09'}});assert.match(host.innerHTML,/value="2026-12-09"/);
 assert.equal(typeof node('[data-user-meal]').onclick,'function');
 host.isConnected=false;
});
