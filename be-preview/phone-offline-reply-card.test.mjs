import {readPhoneSource} from './phone-core-source-fixture.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {offlinePrompt,offlineProse,offlineResult,DEFAULT_OFFLINE_RANGE} from './phone-offline.mjs';
const html=readPhoneSource();
const css=readFileSync(new URL('./phone-offline-reply-card.css',import.meta.url),'utf8');
const section=(start,end)=>html.slice(html.indexOf(start),html.indexOf(end,html.indexOf(start)));
function createElement(tag){
 const el={tag,className:'',textContent:'',children:[],attributes:{},append(...nodes){this.children.push(...nodes)},setAttribute(k,v){this.attributes[k]=v}};
 el.classList={add(c){el.className+=' '+c}};return el;
}
test('all assistant chapter text sits in one white card with exactly one literary title in a header; old text and menu preserved',()=>{
 const rows=[{role:'user',content:'继续。'},{role:'assistant',title:'窗边的旧信',epigraph:'风也慢了下来。',content:'他坐在窗边。\n\n“坐吧。”',truncated:true},{role:'assistant',content:'旧记录原文。'}];
 const log=createElement('div'),bound=[];
 const context=vm.createContext({thread:{messages:rows},api:{offlineProse},log,document:{createElement,createTextNode:text=>({textContent:text})},beOfflineBindReply:(item,i,row)=>bound.push({item,i,row})});
 vm.runInContext(section(' for(const [index,row] of thread.messages.entries()){',' const form=$(\'beOfflineComposerForm\');'),context);
 const [input,card,legacy]=log.children;
 assert.doesNotMatch(input.className,/beOfflineReplyCard/);
 assert.match(card.className,/beOfflineReplyCard/);assert.match(card.className,/beOfflineHasTitle/);
 assert.deepEqual(card.children.map(n=>n.className),['beOfflineHeading','beOfflineEpigraph','beOfflineProse','beOfflineNote']);
 assert.equal(card.children[0].children[0].textContent,rows[1].title);assert.equal(card.children[1].textContent,rows[1].epigraph);
 assert.equal(card.children[2].children[1].children[0].className,'beOfflineDialogue');assert.equal(card.children[2].children[1].children[0].textContent,'“坐吧。”');
 assert.match(legacy.className,/beOfflineReplyCard/);assert.equal(legacy.children[0].className,'beOfflineProse');assert.equal(bound[0].row,rows[1]);assert.equal(bound[1].row,rows[2]);
 assert.match(css,/\.beOfflineMessage\.beOfflineReplyCard\{[^}]*background:#fff;color:#222;[^}]*border-radius:16px/);
 assert.match(css,/\.beOfflineHeading::before\{[^}]*linear-gradient\(to right,#fff 0%[^}]*rgba\(255,255,255,0\) 100%/);
 assert.match(css,/\.beOfflineReplyCard\{[^}]*padding:20px var\(--reply-gutter\) 24px/);
 assert.doesNotMatch(css,/\.beOfflineHasTitle\{[^}]*padding-top:0/);
 assert.match(css,/\.beOfflineReplyCard \.beOfflineHeading\{width:100%;min-width:0;top:0;margin:0 0 18px\}/);
});
test('heading photo and reading wallpaper stay independent for each role and mask, with safe image reset',async()=>{
 const a={id:'a',offlineWallpapers:{r1:'wall'},offlineHeadingImages:{r2:'other'}},b={id:'b',offlineHeadingImages:{r1:'private'}},r1={id:'r1'},r2={id:'r2'};
 let target={m:a,c:r1};const db={masks:[a,b],cards:[r1,r2]};
 const context=vm.createContext({db,beOfflineTarget:()=>target,mask:()=>a,window:{__beBackupBusy:()=>false},beChatMutation:async fn=>fn(),save:async()=>{},momentImageValid:v=>typeof v==='string'&&v.startsWith('data:image/jpeg;base64,')});
 vm.runInContext(section('async function beSaveScopedValue(','async function beSaveAppValue(')+section('function beWallpaperTarget(kind){','function beApplyWallpaper(')+section('async function beSaveWallpaper(target,image){','async function beToggleChatHeaderWeather')+section('function beOfflineApplyHeadingImage(page,image){','function beOfflinePaper('),context);
 const image='data:image/jpeg;base64,YWJj';const header=context.beWallpaperTarget('offlineheading');
 assert.equal(header.key,'offlineHeadingImages');assert.equal(context.beWallpaperTarget('offline').key,'offlineWallpapers');
 await context.beSaveWallpaper(header,image);assert.equal(a.offlineHeadingImages.r1,image);assert.equal(a.offlineWallpapers.r1,'wall');assert.equal(a.offlineHeadingImages.r2,'other');assert.equal(b.offlineHeadingImages.r1,'private');
 const props={},attrs={};const node={toggleAttribute:(k,v)=>attrs[k]=v,style:{setProperty:(k,v)=>props[k]=v,removeProperty:k=>delete props[k]}};
 context.beOfflineApplyHeadingImage(node,image);assert.equal(props['--offline-heading-image'],`url("${image}")`);assert.equal(attrs['data-offline-heading-image'],true);
 context.beOfflineApplyHeadingImage(node,'bad');assert.deepEqual(props,{});assert.equal(attrs['data-offline-heading-image'],false);
 await context.beSaveWallpaper(header,'');assert.ok(!('r1' in a.offlineHeadingImages));assert.equal(a.offlineWallpapers.r1,'wall');
 assert.match(html,/beOpenWallpaper\(\\'offlineheading\\'\)/);assert.match(html,/kind==='offlineheading'\?'':beBackgroundChoices/);assert.match(html,/beOfflineApplyHeadingImage\(preview,image\)/);
});
test('literary titles are required every generation without changing the strict format, body length or state protocol',()=>{
 const p=offlinePrompt({range:DEFAULT_OFFLINE_RANGE,messages:[]})[0].content;
 assert.match(p,/【标题】\n每篇必写一个独立、简短而有文学性的题目/);assert.match(p,/避免章号、日期、陈词套语/);
 assert.match(p,/标题题头不计/);assert.match(p,/【题头】\n一至三句/);assert.match(p,/【正文】\n完整正文/);
 const article=offlineResult('【标题】\n雨落在窗沿\n【题头】\n屋里慢慢静下来。\n【正文】\n他合上了书。',DEFAULT_OFFLINE_RANGE);
 assert.equal(article.title,'雨落在窗沿');assert.equal(article.content,'他合上了书。');
 assert.throws(()=>offlineResult('【标题】\n \n【题头】\n题记。\n【正文】\n正文。',DEFAULT_OFFLINE_RANGE),/缺少标题/);
 assert.match(p,/取自本篇真实细节/);
 assert.match(html,/本次返回缺少标题、题头或正文，未自动重试/);
});
