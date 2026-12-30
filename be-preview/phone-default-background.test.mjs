import {readPhoneSource} from './phone-core-source-fixture.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {createImageValidator} from './phone-image-cache.mjs';
import {serializePhoneSnapshot} from './phone-save-pack.mjs';
const html=readPhoneSource();
const css=readFileSync(new URL('./phone-default-background.css',import.meta.url),'utf8');
const make=()=>{
 const node=()=>({dataset:{},style:{props:{},setProperty(k,v){this.props[k]=v},removeProperty(k){delete this.props[k]}}});
 const root=node(),page=node(),preview=node(),meta={};
 const db={desktopWallpaper:'',history:[],masks:[],cards:[]};
 const scope=vm.createContext({db,document:{documentElement:root,querySelector:()=>meta},shell:{contains:e=>e===page}});
 vm.runInContext(html.slice(html.indexOf('const beSolidWallpapers='),html.indexOf('function beDefaultBackgroundSettings'))+
  html.slice(html.indexOf('function beApplyWallpaper('),html.indexOf('function refreshChatWallpaper(')),scope);
 return {db,root,page,preview,meta,scope,colors:vm.runInContext('beSolidWallpapers',scope)};
};
test('exact black and white image values are accepted as existing wallpaper assets',()=>{
 const {colors}=make(),valid=createImageValidator();
 for(const [name,color] of Object.entries(colors)){
  assert.equal(valid(color),true);
  const buf=Buffer.from(color.split(',')[1],'base64');assert.equal(buf.readUInt16BE(0),0xffd8);
  const sof=buf.indexOf(Buffer.from([0xff,0xc0]));assert.ok(sof>0);assert.equal(buf.readUInt16BE(sof+5),1);assert.equal(buf.readUInt16BE(sof+7),1);
  assert.equal(buf.readUInt16BE(buf.length-2),0xffd9);
 }
});
test('default tone, explicit overrides and genuine photos do not leak between pages',()=>{
 const f=make(),{scope,db,root,page,preview,meta}=f;const call=(expr,args={})=>Object.assign(scope,args)&&vm.runInContext(expr,scope);
 call('beSetBackgroundTone()');assert.equal(root.dataset.beTone,'white');assert.equal(meta.content,'#ffffff');
 db.defaultBackgroundTone='black';call('beSetBackgroundTone()');assert.equal(root.dataset.beTone,'black');assert.equal(meta.content,'#000000');
 db.defaultBackgroundTone='white';call('beSetBackgroundTone()');assert.equal(root.dataset.beTone,'white');assert.equal(meta.content,'#ffffff');
 call('beApplyFullWallpaper(page,beSolidWallpapers.black,"chat")',{page});assert.equal(root.dataset.beTone,'black');assert.equal(page.dataset.wallpaper,undefined);
 call('beApplyWallpaper(preview,beSolidWallpapers.white,"desktop")',{preview});assert.equal(root.dataset.beTone,'black');assert.equal(preview.dataset.beSolidBackground,'white');
 const custom='data:image/png;base64,actualphoto';
 call('beApplyFullWallpaper(page,custom,"chat")',{custom});assert.equal(root.dataset.beTone,'custom');assert.equal(page.dataset.wallpaper,'chat');assert.match(root.style.props['--be-wallpaper-image'],/actualphoto/);
 call('beApplyFullWallpaper(page,"","chat")');assert.equal(root.dataset.beTone,'white');assert.equal(page.dataset.wallpaper,undefined);assert.equal(root.style.props['--be-wallpaper-image'],undefined);
});
test('default background is included in the existing save snapshot and never clears image fields',()=>{
 const {db,colors}=make();db.defaultBackgroundTone='white';db.desktopWallpaper='existing-image';db.coupleAppearance={'c-m':{image:colors.black,alpha:100,blur:0}};
 const packed=JSON.parse(serializePhoneSnapshot(db));const data=packed.data??packed;
 assert.equal(data.defaultBackgroundTone,'white');assert.equal(data.desktopWallpaper,'existing-image');assert.equal(data.coupleAppearance['c-m'].image,colors.black);
});
test('major built-in page surfaces and the old paper reader use neutral palette variables',()=>{
 for(const cls of ['beDesktop','socialpage','chatpage','beCouplePage','beOfflineChat','beMusicPage','beReadPage','beCognitiveHub','beProfilePage','beRolePage'])assert.ok(css.includes('.'+cls),cls);
 assert.match(css,/--be-page-bg:#000;/);assert.match(css,/--be-page-bg:#fff;/);
 assert.match(html,/data-couple-tone/);assert.match(html,/data-solid-tone/);
 assert.match(html,/phone-default-background\.css\?v=\d+/);
});
