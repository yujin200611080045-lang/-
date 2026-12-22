import {avatarDiagnostic} from './avatar-diagnostic-policy.mjs?v=1';
import {markHome} from './startup-diagnostics.mjs?v=3';
import {installPreparedResources} from './prepared-resources.mjs?v=2';
// Use precisely the same private installed resources as the wardrobe; no upload.
import {restorePig,restoreSailor,restoreUsagi,restoreHair} from './mochi-device.mjs?v=7';
import {normalizeLook} from '../avatar-look.mjs?v=8';
import {fetchMufflerTestResource} from './muffler-test-resource.mjs?v=3';
import {fetchUsagiTestResource} from './usagi-test-resource.mjs?v=2';
export async function installedOutfits(baseFile){
 if(baseFile)await installPreparedResources(baseFile);
 const [pig,sailor]=await Promise.all([restorePig().catch(()=>null),restoreSailor().catch(()=>null)]);
 return {base:true,pig,sailor};
}
export function createSharedAvatar(local,baseFile,changed,{loadOutfits=installedOutfits,diagnosticMode=''}={}){
 const policy=avatarDiagnostic(diagnosticMode);
 let files,loaded=new Set(),mufflerFit=null,worn='base',closed=false,queue=Promise.resolve(),latest=0,requested='base',error='';
 async function apply(value){
  const id=++latest,look=normalizeLook(value);if(!policy.clothes){look.mochiOutfit='base';look.mochiHairFront=look.mochiHairMiddle=look.mochiHairBack='none';look.mochiMuffler=false}requested=look.mochiOutfit;error='';
  queue=queue.catch(()=>{}).then(async()=>{
   if(closed||id!==latest)return;
   if(!files){const restored=policy.clothes?await loadOutfits(baseFile):{base:true};if(closed||id!==latest)return false;files=restored}if(closed||id!==latest)return false;
   const choice=look.mochiOutfit;
   if(choice!=='base'&&!files?.[choice]){const restored=await loadOutfits(baseFile);if(closed||id!==latest)return false;files=restored}
   if(closed||id!==latest)return false;
   if(choice!=='base'&&!files?.[choice])throw Error('角色所选服装未在本机准备好：'+choice);
   // Apply the saved clothing first, before hair/face work can fail or delay it.
   if(choice!==worn){local.undress();worn='base';if(choice!=='base'){
    markHome('avatar-clothes-begin');const ok=await (choice==='pig'?local.wear(files.pig):local.wearSailor(files.sailor,look.mochiSailorParts,look.mochiSailorColor));
    if(closed)return false;if(!ok)throw Error('角色服装加载未完成：'+choice);worn=choice;markHome('avatar-clothes-end');
   }}
   if(closed||id!==latest)return false;
   markHome('avatar-face-begin');local.customizeAppearance(look);markHome('avatar-face-end');
   await local.setHairParts(Object.fromEntries(['Front','Middle','Back'].map(k=>[k.toLowerCase(),{enabled:look['mochiHair'+k]!=='none',style:look['mochiHair'+k],color:look['mochi'+k+'Color'],palette:look['mochi'+k+'Palette']}])));
   if(closed||id!==latest)return false;
   if(worn==='sailor'){local.setSailorParts(look.mochiSailorParts);local.setSailorColor(look.mochiSailorColor)}
   const wantedHair=new Set(['Front','Middle','Back'].map(k=>look['mochiHair'+k]).filter(s=>s!=='none'));
   for(const style of loaded)if(!wantedHair.has(style)){local.removeHair(style);loaded.delete(style)}
   for(const style of wantedHair){
    if(style==='none'||loaded.has(style)||closed||id!==latest)continue;
    try{
     let file;
     if(style==='platinum'){file=await restoreHair().catch(()=>null);if(!file){const r=await fetch(new URL('../wardrobe-assets/platinum-mochi-parts.glb?v=7',import.meta.url));if(!r.ok)throw Error('发型未安装');file=new File([await r.blob()],'platinum-mochi-parts.glb')}}
     else file=await restoreUsagi().catch(()=>null)??await fetchUsagiTestResource(baseFile);
     if(closed||id!==latest)return false;markHome('avatar-hair-begin',{bytes:file?.size??0});if(await local.wearHair(file,style)){if(closed)return false;loaded.add(style)}markHome('avatar-hair-end');
    }catch(e){console.warn('共享发型:',e.message)}
   }
   if(closed||id!==latest)return;
   const wantedMuffler=look.mochiMuffler?worn:null;
   if(mufflerFit!==wantedMuffler){local.removeMufflers();mufflerFit=null}
   if(wantedMuffler&&!mufflerFit)try{markHome('avatar-muffler-begin');const m=await fetchMufflerTestResource(baseFile);if(closed||id!==latest)return false;if(await local.wearMuffler(m[wantedMuffler],wantedMuffler)){if(closed)return false;mufflerFit=wantedMuffler}markHome('avatar-muffler-end')}catch(e){console.warn('共享围巾:',e.message)}
   if(!closed&&id===latest){local.setMufflerLook(look,worn);changed();return worn===choice}return false
  }).catch(e=>{if(id===latest&&!closed){error=String(e.message);changed()}throw e});
  return queue;
 }
 return {apply,snapshot:()=>({outfit:worn,requested,error,hair:[...loaded],mufflerReady:mufflerFit!==null}),available:async()=>{if(closed)return [];const restored=await loadOutfits(baseFile);if(closed)return [];files=restored;return Object.keys(files).filter(k=>files[k])},dispose(){if(closed)return;closed=true;latest++;files=null;loaded.clear();mufflerFit=null;baseFile=null}};
}
