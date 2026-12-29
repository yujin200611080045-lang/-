import {CognitiveCore as c,StateStore} from './cognitive-core.mjs'
import {parseInitiative} from './phone-initiative.mjs'
import {lifeContext} from './cognitive-life.mjs'
import assert from 'node:assert/strict'
const scope={roleId:'a',maskId:'b',branchId:'ab'},time='2026-12-29T00:00:00Z',at=h=>new Date(Date.parse(time)+h*3600000).toISOString()
let h=c.enable({},scope,true),share={action:'keep',topic:'样布摸起来像桃子',why:'想听她怎么形容'},read=()=>StateStore.read(h,scope).state.personalLife
function chat(n,update,user='我喜欢这种布',reply=n===15?'我最近喜欢亚麻':'等你有空再聊'){
h=c.commit(h,scope,{id:'e'+n,time:at(n),source:'chat',chatIndex:n,replyId:'r'+n,messageIds:['u'+n,'r'+n],observed:[{actor:'mask',text:user,messageId:'u'+n},{actor:'role',text:reply,messageId:'r'+n}]},{appraisal:'我还想告诉她',life_update:update})
}
chat(1,{share})
const id=read().shares[0].id
chat(2,{share});assert.equal(read().shares.length,1)
const prepared=c.prepare(h,scope,'床好舒服啊',at(3),undefined,{liveReply:true})
assert(c.replyPrompt(prepared,{baseVariant:'N2-cn-v1'}).instruction.includes(share.topic))
assert(c.prepareApp(h,scope,'主动联系',at(3),undefined,{initiative:true}).context.personalLife.shares)
assert(!c.prepareApp(h,scope,'其他',at(3),undefined,{}).context.personalLife?.shares)
const plan=parseInitiative(JSON.stringify({action:'send',message:'这块样布摸起来像桃子',shareId:id,shareQuote:share.topic,nextMinutes:60}),[])
h=c.recordRoleMessage(h,scope,{id:'r3',cid:'a',mid:'b',role:'assistant',time:at(3),proactive:true,content:plan.text,deliveredShare:plan.deliveredShare},3,{id:'e3'})
assert.equal(read().shares[0].status,'sent')
chat(4,{shareFeedback:{id,quote:'我喜欢这种布'}});assert.equal(read().shares[0].feedback,'我喜欢这种布')
assert(!lifeContext(read(),at(400)).shares)
assert(!StateStore.read(h,{...scope,maskId:'c'}).state.personalLife.shares)

assert(c.replyPrompt(prepared,{baseVariant:'N2-cn-v1'}).instruction.includes('想告诉对方的事'))
const before=h
for(const evidence of ['这次换成了亚麻','缺少原文的内容']){
const article={title:'新布料',body:'这次换成了亚麻。'.repeat(20),summary:'亚麻',thread:'设计',tags:['daily'],reason:'新进展',lifeUpdate:{share:{...share,topic:'这次换成了亚麻',evidence}}}
h=c.recordOffstage(before,scope,{id:'out',time:at(5),article})
assert.equal(read().shares.length,evidence.startsWith('这次')?2:1)
}
h=before
chat(5,{share:{...share,topic:'我最近喜欢亚麻'}})
const next=read().shares.at(-1).id
chat(6,{share:{action:'sent',id:next,quote:'没说过的话'}})
assert.equal(read().shares.at(-1).status,'pending')
chat(7,{share:{action:'defer',id:next}})
assert(!lifeContext(read(),at(8)).shares.some(x=>x.id===next))
assert(lifeContext(read(),at(14)).shares.some(x=>x.id===next))
chat(15,{share:{action:'sent',id:next,quote:'我最近喜欢亚麻'}})
assert.equal(read().shares.at(-1).status,'sent')
assert(!parseInitiative('{"action":"wait","nextMinutes":30}',[]).text)

const sent='今天收到一块蓝色的样布';
chat(16,{share:{action:'sent',topic:'蓝色样布',quote:sent}},'最近怎么样',sent)
const parentId=read().shares.at(-1).id
assert.equal(read().shares.at(-1).status,'sent')
const feedback=(n,quote,signal,user=quote)=>chat(n,{shareFeedback:{id:parentId,quote,signal}},user)
const visible=n=>lifeContext(read(),at(n)).shares||[]
const child=n=>visible(n).find(r=>r.parentId===parentId)
chat(17,{share:{action:'keep',topic:'新样衣的颜色',why:'想一起选颜色',parentId}})
feedback(18,'嗯嗯','stop');assert(child(18));assert.equal(read().shares.find(r=>r.id===parentId).feedback,undefined)
feedback(19,'想听','invite','我不想听');assert.equal(child(19).previousSignal,'neutral')
feedback(20,'等我下班再说吧','later');assert(!child(21));assert(child(26));assert(child(19))
feedback(27,'这件事我不想再聊了','stop');assert(!child(34))
feedback(35,'告诉我后续','invite','今天好忙');assert(!child(35))
feedback(36,'上次那件衣服后来怎么样了','invite');assert.equal(child(36).previousSignal,'invite')
chat(37,{share:{...share,topic:'今天的电影'}})
assert.equal(visible(37)[0].parentId,parentId)
const plan2=parseInitiative(JSON.stringify({action:'send',message:'我在看一部默片',shareTopic:'默片',shareQuote:'我在看一部默片',nextMinutes:60}),[])
h=c.recordRoleMessage(h,scope,{id:'r38',cid:'a',mid:'b',role:'assistant',time:at(38),proactive:true,content:plan2.text,deliveredShare:plan2.deliveredShare},38,{id:'e38'})
assert.equal(read().shares.at(-1).topic,'默片')
assert.equal(read().shares.at(-1).status,'sent')
assert(!parseInitiative(JSON.stringify({action:'send',message:'晚安',shareTopic:'默片',shareQuote:'我在看一部默片',nextMinutes:60}),[]).deliveredShare)

assert(!child(34));assert(!child(21));assert(!JSON.stringify(visible(21)).includes('上次那件衣服后来怎么样了'));assert(!JSON.stringify(visible(38)).includes('feedbackHistory'))
