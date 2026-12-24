import {readPhoneSource} from './phone-core-source-fixture.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {normalizeTimeSlit,timeSlitFields,timeSlitMarkup,paintTimeSlit,normalizeFoldedLetter,foldedLetterMarkup} from './phone-light-paper-widgets.mjs';
import {widgets,desktopSpan,gridFirst,normalizeDesktop,editDesktopPreset,restoreDesktopPreset} from './phone-desktop.mjs';
const ctx={now:new Date('2026-12-15T13:22:00Z'),deviceZone:'Asia/Shanghai',roles:[{id:'a',name:'陈允生',timeZone:'Europe/London'}],activeRoleId:'a'};
test('time slit accurately places local and character time on a 24-hour line',()=>{
 const local=timeSlitFields({},ctx),role=timeSlitFields({source:'role'},ctx);
 assert.equal(local.time,'21:22');assert.equal(local.progress,1282/1440);
 assert.equal(role.time,'13:22');assert.equal(role.progress,802/1440);
 assert.equal(timeSlitFields({}, {...ctx,now:new Date('2026-12-15T16:00:00Z')}).progress,0);
 assert.equal(timeSlitFields({source:'role',roleId:'missing'},ctx).progress,null);
 assert.equal(normalizeTimeSlit({glow:-2}).glow,0);assert.equal(normalizeTimeSlit({glow:3}).glow,1);
 assert.equal(normalizeTimeSlit({glow:NaN}).glow,.65);
});
test('clock repaints current time and position without rebuilding widget or extra timers',()=>{
 const styles={},flags={},time={textContent:''},track={style:{setProperty:(k,v)=>styles[k]=v},toggleAttribute:(k,v)=>flags[k]=v};
 const root={querySelector:sel=>sel==='.beTimeSlitTrack'?track:time};
 paintTimeSlit(root,{},ctx);assert.equal(time.textContent,'21:22');assert.equal(styles['--slit-position'],'89.0278%');
 paintTimeSlit(root,{source:'role',roleId:'missing'},ctx);assert.equal(time.textContent,'--:--');assert.equal(flags['data-slit-missing'],true);
 assert.match(timeSlitMarkup({},ctx),/data-desktop-item="timeslit"/);assert.doesNotMatch(timeSlitMarkup({}, {...ctx,preview:true}),/data-desktop-item|tabindex/);
});
test('folded letter stays editable, safe, and allows monochrome paper choices',()=>{
 assert.deepEqual(normalizeFoldedLetter({left:'',right:'我',tone:'dark'}),{left:'',right:'我',tone:'dark'});
 assert.equal(normalizeFoldedLetter({left:'A'.repeat(99),tone:'pink'}).left.length,60);
 const html=foldedLetterMarkup({left:'<script>alert(1)</script>',right:'又见面了',tone:'dark'});
 assert.match(html,/data-letter-tone="dark"/);assert.match(html,/&lt;script&gt;/);assert.doesNotMatch(html,/<script>/);
 assert.match(html,/beLetterLeft/);assert.match(html,/beLetterRight/);assert.doesNotMatch(foldedLetterMarkup({}, {preview:true}),/data-desktop-item|tabindex/);
});
test('opt-in 1×2 and 4×1 widgets retain settings and positions across desktop presets',()=>{
 for(const id of ['timeslit','foldedletter']){assert.ok(widgets.some(w=>w.id===id));assert.ok(!normalizeDesktop({}).pages.flat().includes(id))}
 assert.deepEqual(desktopSpan('timeslit'),[1,2]);assert.deepEqual(desktopSpan('foldedletter'),[4,1]);
 const first=gridFirst([],'timeslit',3),second=gridFirst([first],'foldedletter',3);
 assert.equal(second.row,2);
 const desktop=normalizeDesktop({pages:[['timeslit','foldedletter']],grid:[{...first,page:0},{...second,page:0}],timeSlit:{source:'role',roleId:'a',glow:.3},foldedLetter:{left:'你好',right:'再见',tone:'dark'}});
 const preset=editDesktopPreset(undefined,'create',{id:'new',name:'黑白',desktop,wallpaper:''});
 const restored=restoreDesktopPreset(preset,'new',normalizeDesktop({})).desktop;
 assert.deepEqual(restored.timeSlit,desktop.timeSlit);assert.deepEqual(restored.foldedLetter,desktop.foldedLetter);assert.deepEqual(restored.grid,desktop.grid);
});
test('production connects both components to library, editors and the existing minute clock',()=>{
 const html=readPhoneSource(),css=readFileSync(new URL('./phone-light-paper-widgets.css',import.meta.url),'utf8');
 const tick=html.slice(html.indexOf('function beHomeClock()'),html.indexOf('function beScheduleHomeClock()'));
 assert.ok(tick.indexOf('paintTimeSlit')>=0&&tick.indexOf('paintTimeSlit')<tick.indexOf('if(!t||!d)return'));
 assert.match(html,/timeslit:window\.__beDesktop\.timeSlitMarkup/);assert.match(html,/foldedletter:window\.__beDesktop\.foldedLetterMarkup/);
 assert.match(html,/data-art-widget/);assert.match(html,/beArtWidgetEditor\(t.dataset.desktopItem\)/);assert.match(html,/phone-light-paper-widgets\.css\?v=1/);
 assert.match(css,/\.beTimeSlitAura\{[^}]*radial-gradient[^}]*transparent 100%/);assert.match(css,/prefers-reduced-motion/);
 assert.match(css,/\.beLetterLeft\{[^}]*clip-path:polygon/);assert.match(css,/\.beLetterRight\{[^}]*clip-path:polygon/);
});
