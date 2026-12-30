import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=name=>readFileSync(new URL(name,import.meta.url),'utf8');
const core=read('phone-core-legacy.js'),slice=(a,b)=>core.slice(core.indexOf(a),core.indexOf(b));
const src=t=>'data:image/jpeg;base64,'+t;
test('role gallery deduplicates existing pictures and ignores other roles and user posts',()=>{
 const card={id:'r',albumPhotos:[{id:'uploaded',src:src('ABCD'),category:'daily'}],albumCategories:{uploaded:'avatar'}};
 const db={history:[
  {id:'h1',cid:'r',role:'assistant',selfie:{src:src('ABCD')}},
  {id:'h2',cid:'r',role:'assistant',selfie:{src:src('EFGH')}},
  {id:'h3',cid:'other',role:'assistant',selfie:{src:src('IJKL')}}
 ],coupleSpaces:{'["r","m"]':{posts:[
  {id:'p1',actor:'assistant',photo:src('MNOP')},
  {id:'p2',actor:'user',photo:src('QRST')}
 ]},'["other","m"]':{posts:[{id:'p3',actor:'assistant',photo:src('UVWX')}]} }};
 const rows=Function('db',slice('const beAlbumCategories=','async function beAlbumSave(')+'\nreturn beAlbumRows;')(db)(card);
 assert.deepEqual(rows.map(row=>[row.id,row.category]),[['uploaded','avatar'],['chat:h2','portrait'],['post:p1','daily']]);
});
test('model album actions resolve only role-owned IDs and require an active shared space',()=>{
 let status='pending';
 const photo={id:'a',src:src('ABCD')};
 const resolve=Function('beAlbumRows','coupleState',slice('function beAlbumIntent(','async function beGenerateChatPhoto(')+'\nreturn beAlbumIntent;')(
  ()=>[photo],()=>({status}));
 assert.equal(resolve({}, {}, {id:'other',action:'avatar'}),null);
 assert.equal(resolve({}, {}, {id:'a',action:'space'}),null);
 assert.equal(resolve({}, {}, {id:'a',action:'chat'}).photo,photo);
 status='active';
 assert.equal(resolve({}, {}, {id:'a',action:'space'}).photo,photo);
});
test('desktop, automatic photo capture and existing chat controls are wired',()=>{
 assert.match(core,/view==='album'\)\{beAlbumPage\(\)/);
 assert.match(core,/await beAlbumCapture[\s\S]{0,150}source:'daily'/);
 assert.match(core,/await beAlbumCapture[\s\S]{0,150}source:'selfie'/);
 const rows=read('phone-chat-rows.mjs');
 assert.match(rows,/beChatPhotoAction\(this,false\)/);
 assert.match(rows,/beChatPhotoAction\(this,true\)/);
});

test('role gallery uses an independent page class and an inset header',()=>{
 const page=slice('function beAlbumPage()','async function beChatPhotoAction(');
 assert.match(page,/class="beRoleGallery"/);
 assert.ok(!page.includes('class="beAlbumPage"'));
 assert.match(page,/class="beRoleGalleryHeader"/);
 assert.match(read('lab.html'),/\.beRoleGalleryHeader\{[^}]*padding-top:var\(--be-page-safe-top/);
});
