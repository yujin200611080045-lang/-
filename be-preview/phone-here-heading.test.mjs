import {readPhoneSource} from './phone-core-source-fixture.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {hereHeadingSource,hereChapterHeading} from './phone-offstage.mjs';
const avatar='data:image/jpeg;base64,YQ==',custom='data:image/png;base64,Yg==';
test('chapter heading chooses custom, then role avatar, then plain white',()=>{
 assert.equal(hereHeadingSource(custom,avatar),custom);
 assert.equal(hereHeadingSource('',avatar),avatar);
 assert.equal(hereHeadingSource('javascript:alert(1)',avatar),avatar);
 assert.equal(hereHeadingSource('',null),'');
});
test('chapter uses actual offline heading classes and only applies a valid image',()=>{
 const old=globalThis.document;
 globalThis.document={createElement(tag){return {tag,children:[],attrs:{},style:{setProperty(k,v){this[k]=v}},setAttribute(k,v){this.attrs[k]=v},append(...items){this.children.push(...items)}}}};
 try{
  const card=hereChapterHeading('温室融雪',custom,avatar);
  assert.equal(card.className,'beOfflineHeading beHereChapterHeading');
  assert.equal(card.children[0].textContent,'温室融雪');
  assert.equal(card.children[0].className,'beOfflineArticleTitle');
  assert.ok(Object.hasOwn(card.attrs,'data-offline-heading-image'));
  assert.equal(card.style['--offline-heading-image'],'url("'+custom+'")');
  assert.ok(!Object.hasOwn(hereChapterHeading('标题','','').attrs,'data-offline-heading-image'));
 }finally{globalThis.document=old}
});
test('image preference is separate from offline and home covers',()=>{
 const html=readPhoneSource();
 assert.match(html,/headingImage:beHereHeadingImage,saveHeadingImage:beSaveHereHeadingImage/);
 assert.match(html,/if\(image\)c\.hereHeadingImage=image;else delete c\.hereHeadingImage/);
 const css=fs.readFileSync(new URL('./phone-offline-reply-card.css',import.meta.url),'utf8');
 assert.match(css,/\.beHereChapterHeading \.beOfflineArticleTitle/);
});
