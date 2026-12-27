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
// Cool, near-white base across every season. Only removable accents carry color.
const porcelain={wall:'#fcf9fd',floor:'#f5f3f7',trim:'#e0dbe6',ink:'#a49aad',curtain:'#f2dce9',cabinet:'#eddce8',rug:'#fffaff',heart:'#e6a4c5',blue:'#cce0f3',yellow:'#f3edf9',accent:'#be91ad'};
export const roomThemes=Object.freeze({
 neutral:{...porcelain},
 spring:{...porcelain,accent:'#c87989',heart:'#e8a5b6'},
 birthday:{...porcelain,curtain:'#eae3f7',cabinet:'#e3dcf1',accent:'#b7a0d5',heart:'#dbb7de'}
});
