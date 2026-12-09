import {normalizeFace} from './face-look.mjs?v=2';
export const avatarOutfits = {
  casual: { label: '短袖短裤', top: 'OutfitTopTee', bottom: 'OutfitBottomShorts' },
  long: { label: '长袖长裤', top: 'OutfitTopLong', bottom: 'OutfitBottomPants' },
};

export const isAvatarColor = value => typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value);

export function normalizeLook(value, kind = 'mask') {
  const input = value ?? {};
  const look = {
    outfit: 'casual',
    skin: '#e4bca3',
    topColor: kind === 'card' ? '#e9e2d5' : '#7693aa',
    bottomColor: '#474650',
    shoes: '#e9e2d5',
    height: 100,
    mochiHairFront: 'platinum', mochiHairMiddle: 'platinum', mochiHairBack: 'platinum',
    mochiFrontPalette:'white', mochiMiddlePalette:'white', mochiBackPalette:'white',
    mochiFrontColor: '#ffffff', mochiMiddleColor: '#ffffff', mochiBackColor: '#ffffff',
    mochiMuffler:false, mochiMufflerColor:'#686363', mochiMufflerPaw:true, mochiMufflerFish:true,
    mochiSkin: '#ffffff', mochiIris: '#ffffff', mochiClothColor: '#ffffff', mochiOutfit: 'base', mochiSailorColor: 'white', mochiSailorParts: {top:true,bottom:true,shoes:true,hat:true,accessories:true},
  };
  for (const key of ['skin', 'topColor', 'bottomColor', 'shoes', 'mochiFrontColor', 'mochiMiddleColor', 'mochiBackColor', 'mochiSkin', 'mochiIris', 'mochiClothColor','mochiMufflerColor']) {
    if (isAvatarColor(input[key])) look[key] = input[key].toLowerCase();
  }
  look.mochiMuffler=input.mochiMuffler===true;look.mochiMufflerPaw=input.mochiMufflerPaw!==false;look.mochiMufflerFish=input.mochiMufflerFish!==false;
  for(const part of ['Front','Middle','Back'])if(['platinum','usagi','none'].includes(input['mochiHair'+part]))look['mochiHair'+part]=input['mochiHair'+part];
  for(const part of ['Front','Middle','Back'])if(['white','pink','black','gold','blue'].includes(input['mochi'+part+'Palette']))look['mochi'+part+'Palette']=input['mochi'+part+'Palette'];
  for(const key of Object.keys(look.mochiSailorParts))if(input.mochiSailorParts?.[key]===false)look.mochiSailorParts[key]=false;
  if(['white','pink','black'].includes(input.mochiSailorColor))look.mochiSailorColor=input.mochiSailorColor;
  if(['base','pig','sailor'].includes(input.mochiOutfit))look.mochiOutfit=input.mochiOutfit;
  if (Object.hasOwn(avatarOutfits, input.outfit)) look.outfit = input.outfit;
  if (input.height != null && Number.isFinite(Number(input.height))) {
    look.height = Math.min(112, Math.max(88, Math.round(Number(input.height))));
  }
  look.mochiFace=normalizeFace(input.mochiFace);
  return look;
}
