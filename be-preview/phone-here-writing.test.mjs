import test from 'node:test';
import assert from 'node:assert/strict';
import {offlineBuiltinPresets} from './phone-offline.mjs';
import {hereWritingRange,hereWritingPrompt,offstageMessages,parseOffstage,chapterSubtitle} from './phone-offstage.mjs';
test('Here shares actual offline styles and examples, not scene-specific rules',()=>{
 const presets=offlineBuiltinPresets();
 const prompt=hereWritingPrompt({preset:presets.find(p=>p.id==='builtin-original'),range:{min:100,max:120},exampleRandom:()=>.2});
 assert.match(prompt,/叙述声音｜[\s\S]*写法对照/);
 assert.doesNotMatch(prompt,/文体例文|宋近川/);
 const optional={...presets.find(p=>p.id==='builtin-original'),examplesEnabled:true};
 assert.match(hereWritingPrompt({preset:optional,exampleRandom:()=>.2}),/文体例文/);
 assert.match(prompt,/正文目标 100–120 字/);
 assert.doesNotMatch(prompt,/共同场景中主动行动/);
 assert.deepEqual(hereWritingRange({min:100,max:12000}),{min:100,max:12000});
 assert.deepEqual(hereWritingRange({min:90,max:10}),{min:800,max:1500});
 for(const layout of ['layered-v1','single-v1']){
  const text=offstageMessages({roleName:'测试'},{identity:'角色身份',layout,writing:{preset:presets.find(p=>p.id==='builtin-literary'),range:{min:100,max:120}}}).map(m=>m.content).join('\n');
  assert.match(text,/叙事留白/);assert.match(text,/原创题记/);assert.match(text,/100–120/);assert.doesNotMatch(text,/800至1800/);
 }
});
test('new original subtitles survive parsing while legacy subtitles retain excerpt validation',()=>{
 const body='冬天里他看向窗外。'.repeat(15),subtitle='天亮之前，归途已经有了形状。';
 const article={title:'归途',body,summary:'看窗外',thread:'生活',tags:['daily'],reason:'日常',subtitle};
 const parsed=parseOffstage(JSON.stringify({action:'publish',article}),{min:100,max:160}).article;
 assert.equal(parsed.subtitle,subtitle);assert.equal(parsed.subtitleMode,'original');
 assert.notEqual(chapterSubtitle({body,subtitle}),subtitle);
 assert.throws(()=>parseOffstage(JSON.stringify({action:'publish',article:{...article,subtitle:''}}),{min:100,max:160}),/原创副标题/);
});
