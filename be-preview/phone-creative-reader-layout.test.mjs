import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=name=>readFileSync(new URL(name,import.meta.url),'utf8');
test('structured media reader avoids desktop main positioning and owns scroll area',()=>{
 const module=read('./phone-creative.mjs'),css=read('./phone-creative.css');
 assert.ok(module.includes("const content=el('div',null,'beMediaContent')"));
 assert.ok(!module.includes("el('main',null,'beMediaContent')"));
 assert.match(css,/\.beCreativePlayer\.beStructuredMedia>\.beMediaReader\{[^}]*overflow-y:auto/);
 assert.match(css,/\.beCreativePlayer\.beStructuredMedia>header\{[^}]*z-index:2/);
 assert.match(css,/\.beCreativePlayer \.beMediaContent\{[^}]*position:relative[^}]*height:auto/);
 assert.match(css,/\.beCreativePlayer \.beMusicControls\{[^}]*grid-template-columns:minmax\(0,1fr\)/);
 assert.ok(module.includes('if(structured)mediaPanel.scrollTop=0'));
});
