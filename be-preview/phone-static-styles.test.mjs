import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const html=readFileSync(new URL('./lab.html',import.meta.url),'utf8');
test('homestead atlas, building and furniture styles survive core extraction',()=>{
 const head=html.slice(0,html.indexOf('</head>'));
 const links=[...head.matchAll(/<link rel="stylesheet" href="\.\/([^"?]+)(?:\?[^"]*)?">/g)].map(m=>m[1]);
 const paths=['homestead/island.css','homestead/build.css','homestead/furniture.css'];
 for(const p of paths){assert.ok(links.includes(p),p+' missing from document head');assert.ok(readFileSync(new URL('./'+p,import.meta.url),'utf8').trim().length>0)}
 assert.ok(paths.every((p,i)=>i===0||links.indexOf(p)>links.indexOf(paths[i-1])));
});
test('legacy stylesheet layers retain cascade order and resolve locally',()=>{
 const head=html.slice(0,html.indexOf('</head>'));
 const links=[...head.matchAll(/<link rel="stylesheet" href="\.\/([^"?]+)(?:\?[^"]*)?">/g)].map(m=>m[1]);
 const layers=['phone-core-legacy.css',...Array.from({length:4},(_,i)=>'phone-legacy-layer-'+(i+2)+'.css')];
 const order=layers.map(name=>links.indexOf(name));
 assert.ok(order.every((v,i)=>v>=0&&(i===0||v>order[i-1])));
 assert.ok(head.indexOf('beCollageDesktopStyle')>head.indexOf(layers[1])&&head.indexOf('beCollageDesktopStyle')<head.indexOf(layers[2]));
 assert.ok(links.indexOf('cognitive-hub.css')>order[2]&&links.indexOf('cognitive-hub.css')<order[3]);
 assert.ok(links.indexOf('reading.css')>order[3]&&links.indexOf('reading.css')<order[4]);
 for(const name of layers){assert.ok(readFileSync(new URL('./'+name,import.meta.url),'utf8').trim().length>0)}
});
