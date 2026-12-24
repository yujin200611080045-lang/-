import test from 'node:test';import assert from 'node:assert/strict';import {parseStickerText,stickerURL,stickerSelection,probeSticker} from './phone-sticker-library.mjs';
test('document-style names, wrapped URL, duplicate URL and same-name distinct GIF',()=>{const rows=parseStickerText('干嘛：https://nos.netease.com/ysf/\nf61cdb658b2697671141fc2788f9b1b7.jpeg\n亲亲：\nhttps://example.com/a.gif\n亲亲:https://example.com/b.gif\n重复：https://example.com/a.gif');assert.equal(rows.length,3);assert.equal(rows[0].name,'干嘛');assert.match(rows[0].src,/f61cdb.*jpeg$/);assert.equal(rows[1].name,'亲亲');assert.equal(rows[2].name,'亲亲');assert.equal(stickerURL('javascript:alert(1)'),'');assert.equal(stickerURL('http://example.com/a'),'')});
test('category isolation',()=>{assert.equal(stickerSelection([{category:'日常'},{category:'撒娇'},{}],'未分类').length,1)});
test('only verified permanent HTTP failures are deleted',async()=>{for(const status of [404,410,403,429,500])assert.equal(await probeSticker('https://example.com/a',{fetcher:async()=>({status,ok:false})}),[404,410].includes(status)?'dead':'unknown');assert.equal(await probeSticker('https://example.com/a',{fetcher:async()=>{throw Error('CORS')}}),'unknown')});

// Exercise the actual chat vision route with typed and legacy attachments.
{
 const {readPhoneSource}=await import('./phone-core-source-fixture.mjs');
 const src=readPhoneSource(),a=src.indexOf('function beChatImageKind('),b=src.indexOf('function beSearchAvailable(',a),calls=[];
 const api=Function('unansweredBubbles','beVisionImage','beVisionInput','request',src.slice(a,b)+';return {beChatImageKind,beChatVisionEvidence}') (r=>r.filter(x=>x.role==='user'),()=>true,(src,prompt)=>({src,prompt}),async(p,input)=>{calls.push(input);return '画面描述'});
 const history=[{role:'user',content:'开玩笑'},{role:'user',content:'[表情包：看戏]',sticker:{src:'image',name:'看戏'}},{role:'user',content:'[照片]',sticker:{src:'photo'}}];
 const evidence=await api.beChatVisionEvidence({visionEnabled:true},history,{scope:{}},1,{});
 if(calls.length!==2||!calls[0].prompt.includes('看戏')||!calls[0].prompt.includes('开玩笑')||!calls[0].prompt.includes('喝酒不代表真的喝酒')||calls[1].prompt.includes('表情包')||!evidence.includes('"kind":"photo"')||!evidence.includes('"kind":"sticker"'))throw Error('Sticker pragmatic vision regression');
 const disabled=await api.beChatVisionEvidence({visionEnabled:false},history,{scope:{}},1,{});if(calls.length!==2||!disabled.includes('未实际看到'))throw Error('Disabled vision must not call API');
}
