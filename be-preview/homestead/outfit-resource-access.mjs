// Existence checks never decrypt resource payloads. A File is leased only
// for the duration of a selected outfit's load, not retained by the actor.
export function createOutfitResourceAccess({prepare,hasPig,hasSailor,restorePig,restoreSailor}){
 const checks={pig:hasPig,sailor:hasSailor},restore={pig:restorePig,sailor:restoreSailor};
 async function available(baseFile){if(baseFile)await prepare(baseFile);const [pig,sailor]=await Promise.all([hasPig().catch(()=>false),hasSailor().catch(()=>false)]);return {base:true,pig,sailor}}
 async function selected(baseFile,choice){
  if(!Object.hasOwn(restore,choice))return null;
  let file=await restore[choice]().catch(()=>null);
  if(!file&&baseFile){await prepare(baseFile);file=await restore[choice]().catch(()=>null)}
  return file;
 }
 return {available,selected};
}
