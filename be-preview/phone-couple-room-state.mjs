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
 neutral:{wall:'#f8eee5',floor:'#f9e6cf',trim:'#e4cbb7',accent:'#ca8e99',ink:'#a37c77',curtain:'#f9e1e5',cabinet:'#eac2c8',rug:'#fff5df',heart:'#e8a0af',blue:'#c5dce5',yellow:'#f3d38f'},
 spring:{wall:'#fff0e4',floor:'#f9e5cb',trim:'#dfbda5',accent:'#d16d65',ink:'#a77771',curtain:'#f7d8ca',cabinet:'#efbcae',rug:'#fff3d8',heart:'#e28e81',blue:'#c5dce5',yellow:'#f3cf82'},
 birthday:{wall:'#f5eaf5',floor:'#fae9d8',trim:'#e2c9d9',accent:'#bc90c5',ink:'#a284a0',curtain:'#efd8ed',cabinet:'#ddc3e7',rug:'#fff3dd',heart:'#e8a5c6',blue:'#c5dce5',yellow:'#f3d38f'}
});
