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
export const roomSlots=Object.freeze({
 hanging:[0,2.05,-1.36],leftWall:[-1.49,1.52,-.62],rightWall:[.62,1.52,-1.49],
 shelf:[.95,.91,-1.24],floor:[0,.045,.25],corner:[-1.12,.05,-1.12]
});
export const roomThemes=Object.freeze({
 neutral:{wall:'#e9e8e6',floor:'#f7f6f3',trim:'#d1cfcb',accent:'#8a8987',ink:'#8b8784'},
 spring:{wall:'#f1eae5',floor:'#f5eee5',trim:'#d9c4b8',accent:'#bd554a',ink:'#9b7770'},
 birthday:{wall:'#eeebef',floor:'#f7f4f3',trim:'#d6cbd8',accent:'#a78da7',ink:'#928494'}
});
