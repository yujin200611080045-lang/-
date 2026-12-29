import {CognitiveCore as c,StateStore} from './cognitive-core.mjs'
import {parseInitiative} from './phone-initiative.mjs'
import {lifeContext} from './cognitive-life.mjs'
import assert from 'node:assert/strict'
const scope={roleId:'a',maskId:'b',branchId:'ab'},time='2026-12-29T00:00:00Z',at=h=>new Date(Date.parse(time)+h*3600000).toISOString()
let h=c.enable({},scope,true),share={action:'keep',topic:'样布摸起来像桃子',why:'想听她怎么形容'},read=()=>StateStore.read(h,scope).state.personalLife
function chat(n,update){
h=c.commit(h,scope,{id:'e'+n,time:at(n),source:'chat',chatIndex:n,replyId:'r'+n,messageIds:['u'+n,'r'+n],observed:[{actor:'mask',text:'我喜欢这种布',messageId:'u'+n},{actor:'role',text:n===15?'我最近喜欢亚麻':'等你有空再聊',messageId:'r'+n}]},{appraisal:'我还想告诉她',life_update:update})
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
