import assert from 'node:assert/strict';
import {CognitiveCore as C,StateStore as S} from './cognitive-core.mjs';
import {latentEligibility,latentEpisodes,latentContext,parseContinuityReflection} from './cognitive-continuity.mjs';
const scope={roleId:'r',maskId:'m',branchId:'b'};
const t=n=>new Date(Date.UTC(2026,11,1,0,n)).toISOString();
let hub=C.enable(null,scope,true);
let i=0;
function chat(min,user,role){
 const id='e'+i,context=C.prepare(hub,scope,user,t(min),i).context;
 hub=C.commit(hub,scope,{id,source:'chat',time:t(min),chatIndex:i++,replyId:id+'r',messageIds:[id+'u',id+'r'],observed:[{actor:'mask',text:user,messageId:id+'u'},{actor:'role',text:role,messageId:id+'r'}],audit:{context,parse:'ok'}},{event_update:{importance:50}});
 return id;
}
function reflect(min,op,belief_ops=[]){
 const plan=C.reflectionPlan(hub,scope,true),id='r'+i;
 hub=C.commitReflection(hub,scope,plan,{id,time:t(min),raw:JSON.stringify({summary:'整合',self_review:{assessment:'insufficient',insight:'记录',sourceIds:[]},belief_ops,latent_ops:op?[op]:[]})});
 return id;
}
const state=()=>S.read(hub,scope).state;
const first=chat(0,'你喜欢独处吗','有时喜欢');
reflect(1,{action:'create',text:'我可能需要独处',attentionHint:'留意独处后的感受',basis:'自己的表达',evidence:[{eventId:first,quote:'有时喜欢'}]});
const id=state().subconscious[0].id;
for(let j=0;j<4;j++){const m=60+j*60,e=chat(m,['你独自看书后看起来轻松','你独自散步后放松了','你独处后笑了','这次自己画画后你很放松'][j],'独处后很轻松');reflect(m+1,{action:'support',id,basis:'再次经历',evidence:[{eventId:e,quote:['你独自看书后看起来轻松','你独自散步后放松了','你独处后笑了','这次自己画画后你很放松'][j],actor:'mask'}]})}
for(let j=0;j<3;j++){const m=300+j*60,e=chat(m,'你发现什么了',['我发现我需要自己的时间','自己休息让我自在','我意识到独处对我很重要'][j]);reflect(m+1,{action:'notice',id,basis:'自我察觉',evidence:[{eventId:e,quote:['我发现我需要自己的时间','自己休息让我自在','我意识到独处对我很重要'][j]}]})}
assert.ok(latentEligibility(state().subconscious[0]).eligible);
const prior=hub,e=chat(500,'你休息完后看起来精神好多了','独处让我恢复精力');
const op={action:'promote',id,scope:'self',basis:'跨经历确认仍可修订',evidence:[{eventId:e,quote:'独处让我恢复精力',actor:'role'},{eventId:e,quote:'你休息完后看起来精神好多了',actor:'mask'}]};
const p=C.reflectionPlan(hub,scope,true);
assert.equal(parseContinuityReflection({latent_ops:[{...op,evidence:[{eventId:e,quote:'假引文'}]}]},p).latentOps.length,0);
assert.equal(parseContinuityReflection({latent_ops:[{...op,scope:'person',evidence:[{eventId:e,quote:'独处让我恢复精力'}]}]},p).latentOps.length,0);
reflect(501,op);
const belief=state().beliefs[0];
assert.equal(state().subconscious[0].status,'converted');
assert.equal(belief.originLatentId,id);
assert.equal(belief.kind,'inference');
assert.equal(belief.text,'我可能需要独处');
assert.equal(latentContext(state().subconscious).length,0);
assert.equal(state().self.length,1);
assert.equal(state().self[0].originBeliefId,belief.id);
assert.equal(state().self[0].kind,'inference');
assert.equal(S.read(C.rewind(hub,scope,i-1,t(502)),scope).state.beliefs.length,0);
assert.equal(S.read(C.rewind(hub,scope,i-1,t(502)),scope).state.subconscious[0].status,'aware');
const e2=chat(560,'你改变想法了吗','有时我也需要陪伴');
reflect(561,null,[{action:'challenge',id:belief.id,basis:'新的反例',sourceIds:[e2],evidence:[{eventId:e2,quote:'有时我也需要陪伴'}]}]);
assert.equal(state().beliefs[0].status,'contested');
assert.equal(state().self.length,0);
const e3=chat(620,'你现在怎么想','我需要独处也需要陪伴');
reflect(621,null,[{action:'revise',id:belief.id,text:'我需要在独处与陪伴之间平衡',basis:'新的理解',sourceIds:[e3],evidence:[{eventId:e3,quote:'我需要独处也需要陪伴'}]}]);
assert.equal(state().beliefs[0].status,'active');
assert.equal(state().self[0].text,'我需要在独处与陪伴之间平衡');
assert.equal(state().self[0].originBeliefId,belief.id);
assert.equal(state().beliefs[0].revisions[0].text,'我可能需要独处');
const same=Array.from({length:10},(_,j)=>({eventId:'x'+j,time:t(j),operation:'support',actor:'role'}));
assert.equal(latentEpisodes(same),1);
assert.equal(latentEligibility({status:'aware',confidence:90,awareness:90,evidence:[...same,{operation:'notice',actor:'role',time:t(10)}]}).eligible,false);
assert.equal(latentEligibility({status:'aware',confidence:90,awareness:90,evidence:[...state().subconscious[0].evidence,{operation:'challenge',time:t(700)}]}).eligible,false);
console.log('PASS: evidence-gated promotion, actor validation, contested revision, rollback, episode gating');
