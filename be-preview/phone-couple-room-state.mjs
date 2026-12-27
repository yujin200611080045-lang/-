// Pure chooser state: previewing another mask never mutates the chat identity.
export function activeRoles(cards,mask,read){
 return mask?cards.filter(c=>read(c,mask)?.status==='active'):[];
}
export function cycle(items,id,delta){
 if(!items.length)return null;
 const i=items.findIndex(x=>x.id===id);
 return items[((i<0?0:i+delta)%items.length+items.length)%items.length];
}
export function chooseEntry(cards,masks,mid,cid,read){
 const mask=masks.find(m=>m.id===mid)??masks[0]??null;
 const roles=activeRoles(cards,mask,read);
 return {mask,roles,role:roles.find(c=>c.id===cid)??roles[0]??null};
}
export const avatarStage=Object.freeze([Object.freeze([-.56,.077,.56]),Object.freeze([.56,.077,-.56])]);
export const centerHeart=Object.freeze([(avatarStage[0][0]+avatarStage[1][0])/2,.46,(avatarStage[0][2]+avatarStage[1][2])/2]);
export const roomSlots=Object.freeze({
 hanging:[0,2.05,-1.36],leftWall:[-1.49,1.52,-.62],rightWall:[.62,1.52,-1.49],
 shelf:[.95,.91,-1.24],floor:[0,.045,.25],corner:[-1.12,.05,-1.12]
});
// Daily palette sampled from the supplied pink/blue swatch reference.
export const dailyPalette=Object.freeze({pink:'#F5AFBB',blush:'#F7C9CD',petal:'#F3D7DA',porcelain:'#F9EDEB',sky:'#88B9E6',mist:'#D0E1F1',mint:'#E1EBE6'});
const porcelain={wall:dailyPalette.porcelain,wallOther:dailyPalette.mist,floor:'#faf7f8',trim:'#e5d5dc',ink:'#aa8b9d',curtain:dailyPalette.petal,cabinet:dailyPalette.blush,rug:'#fff9fa',heart:dailyPalette.pink,blue:dailyPalette.sky,mint:dailyPalette.mint,yellow:dailyPalette.porcelain,accent:dailyPalette.pink};
export const roomThemes=Object.freeze({
 neutral:{...porcelain},
 spring:{...porcelain,accent:'#c87989',heart:'#e8a5b6'},
 birthday:{...porcelain,curtain:'#eae3f7',cabinet:'#e3dcf1',accent:'#b7a0d5',heart:'#dbb7de'}
});
