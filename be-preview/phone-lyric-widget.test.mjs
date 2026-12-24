import {readPhoneSource} from './phone-core-source-fixture.mjs';
import {readLegacyStyles} from './phone-static-style-fixture.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as api from './phone-desktop.mjs';
import {lyricWidgetLine,measureLyricWidget} from './phone-lyric-widget.mjs';
test('glass and pure white materials have bounded controls and preserve independently configured values',()=>{
 const glass=api.normalizeLyricWidget({}),white=api.normalizeLyricWidget({material:'white'});
 assert.equal(glass.material,'glass');assert.equal(glass.opacity,.22);assert.equal(white.opacity,.95);
 const a=api.normalizeLyricWidget({material:'white',radius:-8,height:200,opacity:.4,shadow:.7,shadowBlur:18,shadowOffset:4,fontSize:40,phrase:'a\nb'});
 assert.deepEqual([a.radius,a.height,a.opacity,a.shadow,a.shadowBlur,a.shadowOffset,a.fontSize,a.phrase],[0,100,.4,.7,18,4,22,'a b']);
 assert.equal(api.normalizeLyricWidget({material:'malicious',opacity:NaN}).material,'glass');
});
test('idle, paused and playing states use exactly one line, with no fabricated karaoke',()=>{
 const a={phrase:'自定义句子'};
 assert.equal(lyricWidgetLine(a,undefined),'自定义句子');
 assert.equal(lyricWidgetLine(a,{playing:false,line:'旧歌词'}),'自定义句子');
 assert.equal(lyricWidgetLine(a,{playing:true,line:'第一句\n 第二句'}),'第一句 第二句');
 assert.equal(lyricWidgetLine(a,{playing:true,line:''}),'暂无同步歌词');
 assert.equal(lyricWidgetLine({phrase:''},{playing:false}),'');
 const markup=api.lyricWidgetMarkup({phrase:'<script>alert(1)</script>'});
 assert.equal((markup.match(/class="beLyricLine"/g)||[]).length,1);assert.doesNotMatch(markup,/<script>/);assert.match(markup,/&lt;script&gt;/);
});
test('lyric strip is 4 columns by one row and supports independent stacked rotation and presets',()=>{
 const id='lyric-a',base='photo-w-b',other='lyric-b';
 let state=api.normalizeDesktop({pages:[[base,id],[other]],photos:{[base]:{}},lyricWidgets:{[id]:{phrase:'一'},[other]:{phrase:'二',material:'white'},invalid:{}},widgetAngles:{[id]:12.3}});
 assert.deepEqual(api.desktopSpan(id),[4,1]);
 let grid=api.gridStackAttach([{id:base,page:0,row:0,col:0,cols:4,rows:2},{id,page:1,row:0,col:0,cols:4,rows:1}],id,base,1,0);
 assert.equal(grid.find(q=>q.id===id).stackOn,base);
 state=api.normalizeDesktop({...state,grid});assert.equal(state.widgetAngles[id],12.3);assert.equal(Object.keys(state.lyricWidgets).length,2);
 const preset=api.editDesktopPreset(undefined,'create',{id:'lyrics',name:'音乐',desktop:state,wallpaper:''});
 const restored=api.restoreDesktopPreset(preset,'lyrics',api.normalizeDesktop({})).desktop;
 assert.deepEqual(restored.lyricWidgets,state.lyricWidgets);assert.deepEqual(restored.widgetAngles,state.widgetAngles);
 delete state.lyricWidgets[id];state=api.normalizeDesktop(state);
 assert.equal(state.grid.some(q=>q.id===id),false);assert.equal(state.pages.flat().includes(id),false);assert.equal(state.widgetAngles[id],undefined);assert.equal(state.lyricWidgets[other].phrase,'二');
});
test('long lyrics marquee only when overflowing, short line stays centered',()=>{
 const styles={},classes={},viewportClasses={};
 const viewport={clientWidth:120,classList:{toggle:(k,v)=>viewportClasses[k]=v},firstElementChild:{scrollWidth:220,style:{setProperty:(k,v)=>styles[k]=v},classList:{toggle:(k,v)=>classes[k]=v}}};
 measureLyricWidget(viewport);assert.equal(styles['--lyric-distance'],'-100px');assert.equal(classes.beLyricMarquee,true);assert.equal(viewportClasses.beLyricOverflow,true);
 viewport.firstElementChild.scrollWidth=100;measureLyricWidget(viewport);assert.equal(classes.beLyricMarquee,false);assert.equal(viewportClasses.beLyricOverflow,false);
});
test('production integration uses one playback state event, no extra audio or polling; lifecycle cleanup and editor present',()=>{
 const js=readFileSync(new URL('./music-app.mjs',import.meta.url),'utf8'),widget=readFileSync(new URL('./phone-lyric-widget.mjs',import.meta.url),'utf8'),html=readPhoneSource();
 assert.match(js,/line:lyrics\[lyricAt\(lyrics,player.currentTime\)\]/);assert.match(js,/key!==lastWidgetState/);assert.match(js,/CustomEvent\('be-music-lyric'/);
 assert.match(widget,/replaceChildren\(node\)/);assert.match(widget,/removeEventListener\('be-music-lyric'/);assert.doesNotMatch(widget,/new Audio|setInterval|setTimeout/);
 assert.match(html,/mountLyricWidgets\(root,state.lyricWidgets/);assert.match(html,/beLyricWidgetController\?\.dispose/);assert.match(html,/beLyricWidgetEditor\(id/);assert.match(readLegacyStyles(html),/beLyricWidgetFace\[data-material=glass\]/);assert.match(html,/4 × 1 · 单行歌词/);
});
