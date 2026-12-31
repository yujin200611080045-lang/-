// Normalize N3 operations into the existing handlers. Those handlers retain
// permission checks, reply cleanup, and commit behavior.
export function adaptOnlineActions(envelope){
 if(!Array.isArray(envelope.actions))return envelope;
 const {actions,...out}=envelope;
 const couple=new Map([
  ['couple_invite','INVITE'],['couple_accept','ACCEPT'],
  ['couple_decline','DECLINE'],['couple_cancel','CANCEL']
 ]);
 const bounded=(value,max)=>typeof value==='string'&&value.trim().length<=max?value.trim():'';
 for(const action of actions.slice(0,8)){
  if(!action||typeof action!=='object'||Array.isArray(action))continue;
  const {type}=action;
  if(type==='voice_call'){
   if(!out.reply.includes('[VOICE_CALL]'))out.reply+='\n[VOICE_CALL]';
  }else if(couple.has(type)){
   if(!/\[\[COUPLE_(?:INVITE|ACCEPT|DECLINE|CANCEL)\]\]/.test(out.reply)){
    out.reply+='\n[[COUPLE_'+couple.get(type)+']]';
   }
  }else if(type==='selfie'){
   const description=bounded(action.description,650);
   if(description&&!out.selfie)out.selfie=description;
  }else if(type==='profile_signature'){
   const signature=bounded(action.signature,80);
   if(signature&&out.profileUpdate==null)out.profileUpdate={signature};
  }else if(type==='anonymous_question'){
   const question=bounded(action.question,120);
   if(question&&!out.anonymousQuestion)out.anonymousQuestion=question;
  }
 }
 return out;
}
