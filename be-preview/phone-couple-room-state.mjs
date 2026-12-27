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
// Entire couple row moves toward the open edge, not just the heart.
export const avatarStage=Object.freeze([Object.freeze([-.30,.077,.94]),Object.freeze([.94,.077,-.30])]);
export const centerHeart=Object.freeze([(avatarStage[0][0]+avatarStage[1][0])/2,.37,(avatarStage[0][2]+avatarStage[1][2])/2]);
export const roomSlots=Object.freeze({
 hanging:[0,2.05,-1.36],leftWall:[-1.49,1.52,-.62],rightWall:[.62,1.52,-1.49],
 shelf:[.95,.91,-1.24],floor:[0,.045,.25],corner:[-1.12,.05,-1.12]
});
// Daily palette sampled from the supplied pink/blue swatch reference.
export const dailyPalette=Object.freeze({pink:'#F5AFBB',blush:'#F7C9CD',petal:'#F3D7DA',porcelain:'#F9EDEB',sky:'#88B9E6',mist:'#D0E1F1',mint:'#E1EBE6'});
const porcelain={wall:dailyPalette.porcelain,wallOther:dailyPalette.mist,floor:'#faf7f8',trim:'#e5d5dc',ink:'#aa8b9d',curtain:dailyPalette.petal,cabinet:dailyPalette.blush,rug:'#fff9fa',heart:dailyPalette.pink,blue:dailyPalette.sky,mint:dailyPalette.mint,yellow:dailyPalette.porcelain,accent:dailyPalette.pink};
// Every daily palette recolors the same room geometry and leaves the avatar assets untouched.
export const roomPaletteOptions=Object.freeze([
 {id:'neutral',name:'粉蓝日常',colors:['#F5AFBB','#F9EDEB','#88B9E6','#D0E1F1']},
 {id:'frost',name:'霜白瓷青',colors:['#F4F5F0','#E2EAEB','#C2DAE8','#6B86AA']},
 {id:'moss',name:'苔色入帘',colors:['#F4F5F0','#E7EACB','#B5C38E','#7D956D']},
 {id:'midnight',name:'黑曜糖蓝',colors:['#020202','#B2D5E5','#1F2634']},
 {id:'cafe',name:'红蓝咖啡馆',colors:['#B9210C','#F2EFE0','#F9D991','#C9DDF5']}
]);
export const isDailyPalette=id=>roomPaletteOptions.some(p=>p.id===id);
const daily=(overrides)=>Object.freeze({...porcelain,...overrides});
export const roomThemes=Object.freeze({
 neutral:daily({petal:dailyPalette.petal,window:dailyPalette.mist,windowLight:'#E1EBF6',plant:'#B4D2C6',contact:'#988BA8'}),
 frost:daily({wall:'#F4F5F0',wallOther:'#E2EAEB',floor:'#F4F5F0',trim:'#D1DFE4',ink:'#6B86AA',curtain:'#E2EAEB',cabinet:'#C2DAE8',rug:'#F4F5F0',heart:'#6B86AA',blue:'#C2DAE8',mint:'#E2EAEB',yellow:'#F4F5F0',accent:'#6B86AA',petal:'#E2EAEB',window:'#C2DAE8',windowLight:'#E2EAEB',plant:'#9BB8AE',contact:'#93A6B9'}),
 moss:daily({wall:'#F4F5F0',wallOther:'#E7EACB',floor:'#F4F5F0',trim:'#DCE2C9',ink:'#7D956D',curtain:'#E7EACB',cabinet:'#B5C38E',rug:'#F4F5F0',heart:'#7D956D',blue:'#B5C38E',mint:'#E7EACB',yellow:'#F4F5F0',accent:'#7D956D',petal:'#E7EACB',window:'#E1EAE3',windowLight:'#F4F5F0',plant:'#7D956D',contact:'#A0AB95'}),
 midnight:daily({wall:'#1F2634',wallOther:'#354154',floor:'#495565',trim:'#020202',ink:'#020202',curtain:'#B2D5E5',cabinet:'#1F2634',rug:'#B2D5E5',heart:'#B2D5E5',blue:'#B2D5E5',mint:'#354154',yellow:'#E6F0F5',accent:'#B2D5E5',petal:'#303B4D',window:'#B2D5E5',windowLight:'#DAE8F0',plant:'#719BA7',contact:'#020202'}),
 cafe:daily({wall:'#F2EFE0',wallOther:'#C9DDF5',floor:'#F2EFE0',trim:'#D9D2C1',ink:'#9A493C',curtain:'#F2EFE0',cabinet:'#B9210C',rug:'#F2EFE0',heart:'#B9210C',blue:'#C9DDF5',mint:'#F2EFE0',yellow:'#F9D991',accent:'#B9210C',petal:'#F2EFE0',window:'#C9DDF5',windowLight:'#F2EFE0',plant:'#A6B5A1',contact:'#B0A096'}),
 spring:{...porcelain,accent:'#c87989',heart:'#e8a5b6'},
 birthday:{...porcelain,curtain:'#eae3f7',cabinet:'#e3dcf1',accent:'#b7a0d5',heart:'#dbb7de'}
});
