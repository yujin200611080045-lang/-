import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const html=readFileSync(new URL('./lab.html',import.meta.url),'utf8');
const css=readFileSync(new URL('./phone-profile-editor.css',import.meta.url),'utf8');
const code=html.slice(html.indexOf('function beProfileIcon('),html.indexOf('function renderApp(){'));
function setup(){
 const db={cid:'c1',mid:'m1',cards:[{id:'c1',name:'陈允生',prompt:'\n原始角色\n</textarea><script>危险</script>'},{id:'c2',name:'陈允生',prompt:'另一个实验'},{id:'c3',name:'Bibi'}],masks:[{id:'m1',name:'觎烬',signature:'原签名',prompt:'完整用户人设',public:true},{id:'m2',name:'另一个面具',public:false}]};
 const selected=[],editor={value:''},output={textContent:''},shell={innerHTML:'',querySelector(selector){return selector==='#beProfilePromptCount'?output:selector==='#cp'||selector==='#mp'?editor:{removeAttribute(){selected.push('closed')}}}};
 const ctx=vm.createContext({db,shell,view:'cards',maskEditorId:'m1',esc:s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])),avatarMarkup:()=>'<span class="socialavatar">A</span>',card:()=>db.cards.find(c=>c.id===db.cid),maskEditor:()=>db.masks.find(m=>m.id===ctx.maskEditorId),chenDisplayLabel:(_,item)=>item.name+' · '+item.id,chenCleanupEntry:()=>'<button onclick="cleanupOtherChenCards()">保留当前陈允生</button>',switchExperiment:id=>selected.push(id),renderApp:()=>selected.push('render')});
 vm.runInContext(code,ctx);
 return {db,ctx,shell,selected,editor,output,run:js=>vm.runInContext(js,ctx)};
}
test('role archive retains all existing controls, distinguishes same name experiments and safely preserves full prompt',()=>{
 const {db,run,shell,editor}=setup();
 const before=JSON.stringify(db);
 run("beProfilePage('card')");
 assert.equal(JSON.stringify(db),before);
 for(const needle of ['id="cn"','id="cp"','id="avatarPreview"','id="avatarFile"','saveCard()','newCard()','resetCurrentRole()','deleteCard()','cleanupOtherChenCards()',"beOpenWardrobe('card')","changeAvatar('card',this.files[0])",'陈允生 · c1','陈允生 · c2','aria-current="true"'])assert.ok(shell.innerHTML.includes(needle),needle);
 assert.equal(editor.value,db.cards[0].prompt);
 assert.ok(!shell.innerHTML.includes('<script>危险'));
 assert.ok(shell.innerHTML.includes('&lt;/textarea&gt;&lt;script&gt;'));
});
test('mask archive preserves signature, privacy checkbox, management and active identity',()=>{
 const {db,ctx,run,shell}=setup();
 ctx.view='masks';
 const before=JSON.stringify(db);
 run("beProfilePage('mask')");
 for(const needle of ['id="mn"','id="msign"','id="mp"','id="mpub"','role="switch" checked','saveMask()','newMask()','deleteMask()','cleanupPersonalMasks(true)',"beOpenWardrobe('mask')",'当前使用','原签名'])assert.ok(shell.innerHTML.includes(needle),needle);
 assert.equal(JSON.stringify(db),before);
 ctx.maskEditorId='m2';
 run("beProfilePage('mask')");
 assert.ok(!shell.innerHTML.includes('role="switch" checked'));
});
test('selection uses original switching handlers; invalid or same IDs cannot switch',()=>{
 const {ctx,run,selected,output}=setup();
 run("beProfileSelect('c2')");assert.deepEqual(selected,['c2']);
 run("beProfileSelect('invalid')");assert.deepEqual(selected,['c2']);
 run("beProfileSelect('c1')");assert.deepEqual(selected,['c2','closed']);
 ctx.view='masks';run("beProfileSelect('m2')");
 assert.equal(ctx.maskEditorId,'m2');assert.deepEqual(selected,['c2','closed','render']);
 run("beProfilePromptCount({value:'新内容'})");assert.equal(output.textContent,'3 字');
});
test('scoped style keeps native file input hidden and contains no continuously animated effects',()=>{
 assert.match(html,/phone-profile-editor\.css\?v=1/);
 assert.match(css,/#shell \.beProfilePage #avatarFile\[hidden\]\{display:none!important\}/);
 assert.doesNotMatch(css,/animation\s*:/);
 assert.doesNotMatch(css,/backdrop-filter\s*:/);
});
