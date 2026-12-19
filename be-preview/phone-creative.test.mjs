import test from 'node:test';import assert from 'node:assert/strict';import {parseCreativeWork,progressValue,creativeDocument} from './phone-creative.mjs';
test('creative work validates JSON and rejects embedded frames',()=>{assert.equal(parseCreativeWork(JSON.stringify({title:'信',html:'<button>打开</button>'})).title,'信');assert.throws(()=>parseCreativeWork(JSON.stringify({title:'x',html:'<iframe src="https://example.com"></iframe>'})));assert.throws(()=>parseCreativeWork('bad'))});
test('sandbox document puts CSP before generated markup and denies connections',()=>{const doc=creativeDocument('<button>作品</button>','token');assert.ok(doc.indexOf('Content-Security-Policy')<doc.indexOf('<button>'));assert.ok(doc.includes("connect-src 'none'"));assert.ok(doc.includes("form-action 'none'"))});
test('progress size is bounded',()=>{assert.deepEqual(progressValue({step:3}),{step:3});assert.throws(()=>progressValue('x'.repeat(9000)))});

test('explicit archive engine choice is explained to the creative model without forcing other works',async()=>{
 const {creativeMessages}=await import('./phone-creative.mjs');
 assert.match(creativeMessages({},'使用内置档案推理引擎，写一封失踪的信')[0].content,/本次作者明确选择了内置档案推理引擎/);
 assert.doesNotMatch(creativeMessages({},'写一首诗')[0].content,/本次作者明确选择了内置档案推理引擎/);
});
test('production exposes archive engine and real creative operation only when available',async()=>{
 const {readFileSync}=await import('node:fs');
 const html=readFileSync(new URL('./lab.html',import.meta.url),'utf8');
 assert.match(html,/function beCreativeCapabilityGuide\(\)/);
 assert.match(html,/Type Help 式/);
 assert.match(html,/if\(canCreate\)out\.push\(beCreativeCapabilityGuide\(\)/);
 assert.match(html,/phoneAction:\{app:"creative",intent:/);
 assert.match(html,/【可选创作能力】'\+beCreativeCapabilityGuide\(\)/);
 assert.match(html,/系统|作品另行生成，真实保存后才发送可点击卡片/);
});
