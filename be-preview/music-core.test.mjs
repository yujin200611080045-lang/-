import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizeAudius,normalizeNetease,mergeTracks,safeSavedTracks,songKey,parseLrc,lyricAt,formatMusicTime} from './music-core.mjs';
test('providers use independent identities and mark restricted public music',()=>{
 const a=normalizeAudius({id:'42',title:'song',user:{name:'artist'},is_stream_gated:true}),n=normalizeNetease({id:42,name:'song',ar:[{name:'artist'}],dt:120000,fee:1});
 assert.equal(a.restricted,true);assert.equal(n.duration,120);assert.equal(n.fee,1);assert.equal(mergeTracks([a,n,a]).length,2);assert.notEqual(songKey(a),songKey(n));
});
test('saved favorites cannot retain credentials or expiring playback URLs',()=>{
 const [t]=safeSavedTracks([{source:'audius',id:'a',title:'a',artist:'b',cover:'javascript:alert(1)',url:'https://example.com/music',cookie:'secret'}]);assert.equal(t.cover,'');assert.equal(t.url,undefined);assert.equal(t.cookie,undefined);
});
test('synchronized lyrics and time format',()=>{const l=parseLrc('[00:01.00][00:03.25] hi\n[00:02.1] yo');assert.deepEqual(l.map(x=>x.time),[1,2.1,3.25]);assert.equal(lyricAt(l,2.5),1);assert.equal(formatMusicTime(65),'1:05')});
