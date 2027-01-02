const storageKey=scope=>'be-chat-receipts-v1:'+scope;
export function enabled(mask,role){
 return mask?.chatReadReceipts?.[role?.id]===true;
}
export function read(scope){
 try{return JSON.parse(localStorage.getItem(storageKey(scope)))??{}}catch{return {}}
}
export function clear(scope){
 try{localStorage.removeItem(storageKey(scope))}catch{}
}
export function record(scope,side,message,time=new Date().toISOString()){
 if(!message?.id||!Number.isFinite(Date.parse(message.time))||!(Date.parse(time)>=Date.parse(message.time)))return;
 const previous=read(scope);
 if(previous[side]?.messageId===message.id)return;
 try{localStorage.setItem(storageKey(scope),JSON.stringify({...previous,[side]:{messageId:message.id,time}}))}catch{}
}
export function replyTiming(scope,previousRoleMessage,firstUserMessage){
 const receipt=read(scope).user;
 if(!receipt||!previousRoleMessage||receipt.messageId!==previousRoleMessage.id)return null;
 const readAt=Date.parse(receipt.time),replyAt=Date.parse(firstUserMessage?.time);
 if(!Number.isFinite(readAt)||!Number.isFinite(replyAt)||replyAt<readAt)return null;
 return {openedChatAt:receipt.time,userSentReplyAt:firstUserMessage.time,elapsedSeconds:Math.floor((replyAt-readAt)/1000)};
}
export function choseSilence(raw){
 try{
  const value=JSON.parse(String(raw??'').trim().replace(/^\x60{3}(?:json)?\s*/i,'').replace(/\s*\x60{3}$/,''));
  return value?.readWithoutReply===true&&Object.keys(value).length===1;
 }catch{return false}
}
export function readWithoutReplyAt(scope,lastMessage){
 const receipt=read(scope).role;
 if(lastMessage?.role==='user'&&receipt?.messageId===lastMessage.id)return receipt.time;
 return '';
}
export function prompt(timing){
 return ['【双向已读】如果角色已经看完这批消息并按当前情境决定暂不发送任何消息，可以只返回 JSON {"readWithoutReply":true}，这表示明确选择暂不回复。正常回复时使用既有输出协议。',
 timing&&'已确认的时间记录（UTC）：'+JSON.stringify(timing)+'。openedChatAt 是用户首次打开会话并看到上一条角色消息的时间，userSentReplyAt 是用户实际发送本批第一条消息的时间。间隔只说明过去多久，不能据此判断用户的心情或原因。'].filter(Boolean).join('\n');
}
