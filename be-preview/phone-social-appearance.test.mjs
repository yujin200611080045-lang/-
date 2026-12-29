import {readPhoneSource} from './phone-core-source-fixture.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=n=>readFileSync(new URL(n,import.meta.url),'utf8'),html=readPhoneSource(),css=read('./phone-default-background.css');
test('social appearance is per-mask and applied to every social tab without overwriting backgrounds',()=>{
 const start=html.indexOf('function beSocialAppearance(m=mask())'),end=html.indexOf('function socialPage()',start);
 const appearance=Function(html.slice(start,end)+';return beSocialAppearance')();
 assert.equal(appearance({}),'minimal');assert.equal(appearance({socialAppearance:'glass'}),'glass');assert.equal(appearance({socialAppearance:'unknown'}),'minimal');
 assert.ok(html.includes('data-social-appearance='));
 assert.ok(html.includes("beSaveUserValue(owner,'socialAppearance',b.dataset.socialPreset)"));
 assert.ok(html.includes("['socialappearance','wallpaper','聊天美化预设']"));
 assert.ok(html.includes("if(view==='socialappearance'){beSocialAppearancePage();return}"));
 assert.ok(html.includes("切换不修改壁纸、封面、头像"));
});
test('white social background uses readable muted ink and minimal list has no gray row blocks',()=>{
 assert.match(css,/html\[data-be-tone="white"\] #shell \[data-social-appearance\]\{[^}]*--social-muted:#666/);
 assert.match(css,/\.socialpage\[data-social-appearance\] :is\(\.socialpreview,\.socialtime,\.socialcount,\.socialempty\)\{color:var\(--social-muted\)/);
 assert.match(css,/\.socialpage\[data-social-appearance="minimal"\]\[data-tab="messages"\] \.socialrow\{[^}]*background:transparent/);
 assert.match(css,/\.socialpage\[data-social-appearance="glass"\] \.socialnav\{background:transparent;[^}]*backdrop-filter:none/);
});

test('social preset reaches scoped role pages, my moments, editors, subpages and overlays',()=>{for(const fn of ['beRoleFrame','beMyMomentsPage','meSubpage','momentEditorPage','momentOverlay','beOpenMeDrawer','beAnonymousAnswer']){const a=html.indexOf('function '+fn+'(');assert.ok(a>=0,fn);assert.ok(html.slice(a,a+3000).includes('beSocialAppearance('),fn)}assert.match(css,/\[data-social-appearance="glass"\][^\n]*\.beRoleEntry/);assert.match(css,/\[data-social-appearance="minimal"\][^\n]*\.beRoleEntry/);assert.ok(html.includes("beSocialAppearance(m)+'"));});

test('both social presets remove selection blocks and use a four-position underline',()=>{
 assert.match(css,/\.socialpage\[data-social-appearance="minimal"\] \.socialnav\{background:transparent;border:0/);
 assert.match(css,/\.socialpage\[data-social-appearance="glass"\] \.socialnav button\[aria-current="page"\]\{background:transparent/);
 assert.match(css,/\.socialnav::after\{left:0;width:25%;height:2px/);
 for(const [tab,i] of [['contacts',1],['moments',2],['me',3]])assert.ok(css.includes('.socialpage[data-tab="'+tab+'"] .socialnav{--nav-index:'+i+'}'));
 assert.match(css,/translateX\(calc\(var\(--nav-index\) \* 100%\)\)/);
});

test('white canvas and glass preset do not paint a navigation panel',()=>{assert.ok(!css.includes(':is(.beDesktop .beDock,.socialnav)'));assert.match(css,/html\[data-be-tone\] #shell \.socialpage\[data-social-appearance\] \.socialnav,#shell \.socialpage\[data-social-appearance\] \.socialnav\{background:none;border:0;box-shadow:none;filter:none;backdrop-filter:none/)});

test('personal tab does not derive a backdrop from avatars or inherit glass cards',()=>{
 const start=html.indexOf('function mePageBody()'),end=html.indexOf('function beOpenMeDrawer()',start);
 assert.ok(start>=0&&end>start);
 assert.ok(!html.slice(start,end).includes('mebackdrop'));
 assert.ok(!html.includes("const backdrop=$('meBackdropPhoto')"));
 assert.match(css,/\.socialpage\[data-tab="me"\]\[data-social-appearance\] :is\(\.mepage,\.meidentityviewport,\.meidentitycard,\.beAnonymousEntry,\.beAnonymousTitle,[^}]*background:none;border:0;border-radius:0;box-shadow:none;backdrop-filter:none/);
 assert.ok(html.includes("beApplyFullWallpaper(shell.querySelector('.socialpage'),image,'me')"));
});

test('private chat inherits the mask preset unless a role has an explicit theme',()=>{
 const source=['beSocialAppearance','beChatTheme'].map(name=>html.split('\n').find(line=>line.startsWith('function '+name+'('))).join('\n');
 const theme=Function(source+'\nreturn beChatTheme')(),role={id:'r'};
 assert.equal(theme(role,{}),'monochrome');
 assert.equal(theme(role,{socialAppearance:'glass'}),'my-dearest');
 assert.equal(theme(role,{socialAppearance:'glass',chatThemes:{r:'monochrome'}}),'monochrome');
 assert.equal(theme(role,{socialAppearance:'minimal',chatThemes:{r:'my-dearest'}}),'my-dearest');
});
