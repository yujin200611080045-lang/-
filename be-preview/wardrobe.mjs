import {installPreparedResources} from './homestead/prepared-resources.mjs?v=1';
import {createFaceEditor} from './face-editor.mjs?v=4';
import {defaultFace} from './face-look.mjs?v=2';
import * as T from './park-vendor/three.module.js';
import {fetchMufflerTestResource} from './homestead/muffler-test-resource.mjs?v=2';
import {fetchUsagiTestResource} from './homestead/usagi-test-resource.mjs?v=1';
import {normalizeLook} from './avatar-look.mjs?v=8';
import {loadLocalMochi} from './homestead/local-vrm.mjs?v=50';
import {rememberMochi,restoreMochi,restorePig,restoreSailor,rememberSailor,restoreUsagi,rememberUsagi} from './homestead/mochi-device.mjs?v=7';

const get=id=>document.getElementById(id),preview=get('preview');
const views={front:0,angle:-Math.PI/4,side:-Math.PI/2,back:Math.PI};
const viewButtons=[...document.querySelectorAll('[data-view]')],partButtons=[...document.querySelectorAll('[data-part]')],hairButtons=[...document.querySelectorAll('[data-hair]')],outfitButtons=[...document.querySelectorAll('[data-outfit]')];
const fields=['mochiSkin','mochiIris','mochiClothColor'];
let savedLook=normalizeLook(),look={...savedLook},part='Front',activeTab='hair';
let model,ready=false,pending='',draft=null,targetAngle=0,angle=0,zoom=false,pigFile=null,sailorFile=null,worn='base',pigLoading=false,hairReady=false,usagiReady=false,usagiLoading=false,closed=false,renderer=null;
let roleProfile=null,combinations=[],ownerKind='mask',previewPose='stand';
let refreshCamera=()=>{},baseFile=null,mufflerReady=false,mufflerLoading=false,mufflerError=false;
function post(type,extra={}){if(parent!==window)parent.postMessage({type,...extra},location.origin)}
const lifePanel=document.createElement('section');lifePanel.innerHTML='<h2>日常穿搭</h2><label id="roleModeLabel" hidden>角色控制方式 <select id="roleMode"><option value="manual">手动模式</option><option value="recommend">推荐模式</option><option value="auto">自主模式</option></select></label><p id="lifeInfo" role="status"></p><div class="actions"><button id="rememberLook" type="button">保存当前穿搭组合</button><select id="savedLooks" aria-label="已保存穿搭组合"><option value="">选择已保存组合</option></select></div>';
document.querySelector('[data-panel="clothes"]').append(lifePanel);
get('roleMode').onchange=()=>{pending='life';post('be-life-mode',{mode:get('roleMode').value});sync()};
get('rememberLook').onclick=()=>{pending='life';post('be-life-combination');sync()};
get('savedLooks').onchange=()=>{const i=Number(get('savedLooks').value);if(get('savedLooks').value!==''&&combinations[i]){look=normalizeLook(combinations[i],ownerKind);sync();applyOutfit()}};
const faceEditor=createFaceEditor(document.querySelector('[data-panel=face]'),{getFace:()=>look.mochiFace,setFace:face=>{look={...look,mochiFace:face}},preview:expression=>model?.setFacePreview(expression),onChange:()=>sync(),onZoom:()=>{zoom=true;get('zoom').setAttribute('aria-pressed','true');refreshCamera()}});
function sync(){
 const disabled=!ready||Boolean(pending),modelDisabled=disabled||!model;
 get('roleModeLabel').hidden=ownerKind!=='card';get('roleMode').disabled=disabled;if(roleProfile)get('roleMode').value=roleProfile.mode;
 get('lifeInfo').textContent=roleProfile?.history?.at(-1)?.reason??(ownerKind==='card'?'自主模式仅从已拥有并可用的资源选择，依据岛屿天气及角色认知。':'保存的外观会同步到家园。');
 get('rememberLook').disabled=disabled||!model||JSON.stringify(look)!==JSON.stringify(savedLook);
 const oldChoice=get('savedLooks').value;get('savedLooks').replaceChildren(new Option('选择已保存组合',''),...combinations.map((l,i)=>new Option((l.mochiOutfit==='sailor'?'水手服 '+l.mochiSailorColor:l.mochiOutfit==='pig'?'小猪卫衣':'基础服')+' '+(i+1),String(i))));get('savedLooks').value=oldChoice;get('savedLooks').disabled=disabled||!model;
 for(const key of fields){get(key).value=look[key];get(key).disabled=modelDisabled}
 for(const b of partButtons)b.setAttribute('aria-pressed',String(b.dataset.part===part));
 for(const b of hairButtons){b.disabled=modelDisabled||usagiLoading||(b.dataset.hair==='usagi'?!usagiReady:b.dataset.hair==='platinum'?!hairReady:false);b.setAttribute('aria-pressed',String(b.dataset.hair===look['mochiHair'+part]))}
 get('wearFullHair').disabled=modelDisabled||!hairReady;get('wearFullHair').setAttribute('aria-pressed',String(['Front','Middle','Back'].every(k=>look['mochiHair'+k]==='platinum')));
 get('wearUsagi').disabled=modelDisabled||!usagiReady||usagiLoading;get('wearUsagi').setAttribute('aria-pressed',String(['Front','Middle','Back'].every(k=>look['mochiHair'+k]==='usagi')));
 get('usagiAvailability').textContent=usagiReady?'真实骨骼 · 五种原色':usagiLoading?'正在自动加载':'等待自动加载';get('usagiSyncRow').hidden=usagiReady;get('addUsagi').disabled=modelDisabled||usagiLoading;
 get('usagiPalette').hidden=look['mochiHair'+part]!=='usagi';for(const b of document.querySelectorAll('[data-hair-palette]')){b.disabled=modelDisabled||!usagiReady;b.setAttribute('aria-pressed',String(b.dataset.hairPalette===look['mochi'+part+'Palette']))}
 get('hairColor').value=look['mochi'+part+'Color'];get('hairColor').disabled=get('resetHair').disabled=modelDisabled||(look['mochiHair'+part]==='usagi'?!usagiReady:!hairReady);
 get('resetFace').disabled=modelDisabled;faceEditor.sync(modelDisabled);
 get('wearMuffler').disabled=modelDisabled||!mufflerReady;get('removeMuffler').disabled=modelDisabled;
 get('wearMuffler').setAttribute('aria-pressed',String(look.mochiMuffler));get('removeMuffler').setAttribute('aria-pressed',String(!look.mochiMuffler));
 get('mufflerAvailability').textContent=mufflerReady?'真实网格 · 独立配饰':mufflerLoading?'正在自动加载':mufflerError?'加载失败':'等待自动加载';
 get('mufflerRetry').hidden=!mufflerError;get('retryMuffler').disabled=modelDisabled||mufflerLoading;
 get('mufflerOptions').hidden=!look.mochiMuffler;get('mufflerColor').value=look.mochiMufflerColor;
 for(const id of ['mufflerColor','resetMuffler','mufflerPaw','mufflerFish'])get(id).disabled=modelDisabled||!mufflerReady;
 get('mufflerPaw').setAttribute('aria-pressed',String(look.mochiMufflerPaw));get('mufflerFish').setAttribute('aria-pressed',String(look.mochiMufflerFish));
 model?.setMufflerLook(look,worn);
 for(const b of outfitButtons){b.disabled=modelDisabled||pigLoading||(b.dataset.outfit==='pig'&&!pigFile)||(b.dataset.outfit==='sailor'&&!sailorFile);b.setAttribute('aria-pressed',String(b.dataset.outfit===look.mochiOutfit))}
 get('sailorAvailability').textContent=sailorFile?'白蓝 / 粉 / 黑 · 本机已备妥':'等待本机私有资源';
 get('sailorParts').hidden=look.mochiOutfit!=='sailor';get('sailorSyncRow').hidden=Boolean(sailorFile);
 for(const b of document.querySelectorAll('[data-sailor-color]')){b.disabled=modelDisabled||pigLoading||!sailorFile;b.setAttribute('aria-pressed',String(b.dataset.sailorColor===look.mochiSailorColor))}
 get('addSailor').disabled=modelDisabled||pigLoading;
 for(const b of document.querySelectorAll('[data-sailor]')){b.disabled=modelDisabled||pigLoading;b.setAttribute('aria-pressed',String(look.mochiSailorParts[b.dataset.sailor]!==false))}
 get('pigAvailability').textContent=pigFile?'本机已备妥 · 试穿版':'资源尚未自动准备';
 get('saveLook').textContent=roleProfile?.mode==='recommend'?'提交建议':'保存';get('saveLook').disabled=modelDisabled||pigLoading||roleProfile?.mode==='auto'||JSON.stringify(look)===JSON.stringify(savedLook);
 get('back').disabled=Boolean(pending);
 get('add').disabled=disabled;get('remove').disabled=disabled||!draft;
 get('add').textContent=draft?'更换草稿':'从相册添加草稿';
 if(model){model.customizeAppearance(look);model.setHairParts(Object.fromEntries(['Front','Middle','Back'].map(k=>[k.toLowerCase(),{enabled:look['mochiHair'+k]!=='none',style:look['mochiHair'+k],color:look['mochi'+k+'Color'],palette:look['mochi'+k+'Palette']}]))).catch(e=>{if(!closed)get('skinStatus').textContent='发型配色加载失败：'+e.message});}
}
async function applyOutfit(){
 if(!model||pigLoading)return;
 const choice=look.mochiOutfit;
 if(choice==='base'){if(worn!=='base')model.undress();worn='base';sync();return}
 const file=choice==='sailor'?sailorFile:pigFile;
 if(!file){if(worn!=='base')model.undress();worn='base';get('skinStatus').textContent='该服装的资源尚未自动准备，暂显示基础装。';return}
 if(worn===choice){if(choice==='sailor'){try{model.setSailorColor(look.mochiSailorColor);model.setSailorParts(look.mochiSailorParts)}catch(e){get('skinStatus').textContent='配色加载失败：'+e.message}}return}
 pigLoading=true;sync();
 try{model.undress();worn='base';const ok=choice==='sailor'?await model.wearSailor(file,look.mochiSailorParts,look.mochiSailorColor):await model.wear(file);if(ok){worn=choice;get('skinStatus').textContent=choice==='sailor'?'原版水手服 · 已适配鞋袜和配饰':'帽子佩戴时暂时隐藏发型。'}}
 catch(e){look.mochiOutfit='base';get('skinStatus').textContent='服装试穿失败：'+e.message}
 finally{pigLoading=false;sync()}
}
function setDraft(source){draft=source||null;const image=get('draft');image.hidden=!draft;if(draft)image.src=draft;else image.removeAttribute('src')}
window.addEventListener('message',event=>{
 if(event.origin!==location.origin||event.source!==parent)return;
 const data=event.data;
 if(data?.type==='be-look-init'){
  ownerKind=data.kind;roleProfile=data.life;combinations=data.combinations??[];
  if(['换装','保存穿搭'].includes(data.intent))document.querySelector('[data-tab="clothes"]').click();
  else if(data.intent==='整理发型与饰品')document.querySelector('[data-tab="hair"]').click();
  else if(['查看外观','调整姿势'].includes(data.intent)){
   document.querySelector('[data-tab="clothes"]').click();
   if(!get('mirrorPose')){const pose=document.createElement('button');pose.type='button';pose.id='mirrorPose';pose.textContent='切换站姿／坐姿预览';pose.onclick=()=>{previewPose=previewPose==='stand'?'sit':'stand';pose.setAttribute('aria-pressed',String(previewPose==='sit'))};lifePanel.append(pose)}
  }
  get('owner').textContent=(data.kind==='card'?'角色':'面具')+' · '+data.name;
  savedLook=normalizeLook(data.look,data.kind);look={...savedLook};setDraft(data.draft);ready=true;
 }else if(data?.type==='be-look-saved'){
  if(pending==='look'){savedLook=normalizeLook(data.look);look={...savedLook};roleProfile=data.life??roleProfile;get('skinStatus').textContent=data.message??'已保存当前身份的装扮。'}
  else{setDraft(data.draft);get('status').textContent='已保存'}
 }else if(data?.type==='be-life-saved'){roleProfile=data.life;combinations=data.combinations??[];get('skinStatus').textContent='已保存。'}else if(data?.type==='be-look-error'){get(pending==='look'?'skinStatus':'status').textContent=data.message||'保存失败'}
 else return;
 pending='';sync();applyOutfit();
});
for(const b of document.querySelectorAll('[data-tab]'))b.onclick=()=>{activeTab=b.dataset.tab;for(const other of document.querySelectorAll('[data-tab]'))other.setAttribute('aria-selected',String(other===b));for(const panel of document.querySelectorAll('[data-panel]'))panel.hidden=panel.dataset.panel!==activeTab;zoom=activeTab==='hair'||activeTab==='face';get('zoom').setAttribute('aria-pressed',String(zoom));refreshCamera()};
for(const b of partButtons)b.onclick=()=>{part=b.dataset.part;sync()};
for(const b of hairButtons)b.onclick=()=>{look['mochiHair'+part]=b.dataset.hair;sync()};
get('wearFullHair').onclick=()=>{for(const k of ['Front','Middle','Back'])look['mochiHair'+k]='platinum';sync()};
get('wearUsagi').onclick=()=>{for(const k of ['Front','Middle','Back'])look['mochiHair'+k]='usagi';sync()};
for(const b of document.querySelectorAll('[data-hair-palette]'))b.onclick=()=>{look['mochi'+part+'Palette']=b.dataset.hairPalette;look['mochi'+part+'Color']='#ffffff';sync()};
async function loadUsagi(cached){
 if(!baseFile||!model||closed||usagiLoading||usagiReady)return;
 usagiLoading=true;sync();
 try{
  if(cached){try{usagiReady=await model.wearHair(cached,'usagi')}catch{}}
  if(!usagiReady&&!closed){
   const file=await fetchUsagiTestResource(baseFile);if(closed)return;
   usagiReady=await model.wearHair(file,'usagi');
   if(usagiReady)await rememberUsagi(file).catch(()=>{});
  }
 }catch(err){if(!closed)get('skinStatus').textContent='兔耳发型自动加载失败，可点击重试。'+err.message}
 finally{usagiLoading=false;if(!closed)sync()}
}
get('addUsagi').onclick=()=>loadUsagi(null);
async function loadMufflers(){
 if(!baseFile||!model||closed||mufflerLoading||mufflerReady)return;
 mufflerLoading=true;mufflerError=false;sync();
 try{const files=await fetchMufflerTestResource(baseFile);for(const kind of ['base','sailor','pig']){if(closed)return;if(!await model.wearMuffler(files[kind],kind))return}mufflerReady=true}
 catch(e){mufflerError=true;if(!closed)get('skinStatus').textContent='围巾加载失败：'+e.message}
 finally{mufflerLoading=false;if(!closed)sync()}
}
get('retryMuffler').onclick=loadMufflers;
get('wearMuffler').onclick=()=>{look.mochiMuffler=true;sync()};
get('removeMuffler').onclick=()=>{look.mochiMuffler=false;sync()};
get('mufflerColor').oninput=e=>{look.mochiMufflerColor=e.target.value;sync()};
get('resetMuffler').onclick=()=>{look.mochiMufflerColor='#686363';sync()};
get('mufflerPaw').onclick=()=>{look.mochiMufflerPaw=!look.mochiMufflerPaw;sync()};
get('mufflerFish').onclick=()=>{look.mochiMufflerFish=!look.mochiMufflerFish;sync()};
get('hairColor').oninput=e=>{look['mochi'+part+'Color']=e.target.value;sync()};
get('resetHair').onclick=()=>{look['mochi'+part+'Color']='#ffffff';look['mochi'+part+'Palette']='white';sync()};
for(const key of fields)get(key).oninput=e=>{look[key]=e.target.value;get('skinStatus').textContent='';sync()};
get('resetFace').onclick=()=>{look.mochiSkin=look.mochiIris='#ffffff';look.mochiFace=defaultFace();model?.setFacePreview('auto');sync()};
for(const b of outfitButtons)b.onclick=()=>{look.mochiOutfit=b.dataset.outfit;get('skinStatus').textContent='';sync();applyOutfit()};
for(const b of document.querySelectorAll('[data-sailor]'))b.onclick=()=>{const key=b.dataset.sailor;look.mochiSailorParts={...look.mochiSailorParts,[key]:!look.mochiSailorParts[key]};model?.setSailorParts(look.mochiSailorParts);sync()};
for(const b of document.querySelectorAll('[data-sailor-color]'))b.onclick=async()=>{
 const prev=look.mochiSailorColor,color=b.dataset.sailorColor;
 if(pigLoading||worn!=='sailor'||prev===color)return;
 pigLoading=true;get('skinStatus').textContent='正在切换配色…';sync();
 await new Promise(r=>requestAnimationFrame(()=>setTimeout(r,0)));
 try{model.setSailorColor(color);look.mochiSailorColor=color;get('skinStatus').textContent=color==='white'?'已恢复白蓝原色':'已切换本机配色'}
 catch(e){get('skinStatus').textContent='配色加载失败：'+e.message}
 finally{pigLoading=false;sync()}
};
get('addSailor').onclick=()=>get('sailorFile').click();
get('sailorFile').onchange=async e=>{const file=e.target.files[0];e.target.value='';if(!file||!model||pigLoading)return;
 pigLoading=true;sync();try{model.undress();worn='base';if(await model.wearSailor(file,look.mochiSailorParts,look.mochiSailorColor)){sailorFile=file;worn='sailor';look.mochiOutfit='sailor';await rememberSailor(file);get('skinStatus').textContent='水手服已保存在本机。'}}catch(err){get('skinStatus').textContent='资源准备失败：'+err.message}finally{pigLoading=false;sync()}};

for(const b of viewButtons)b.onclick=()=>{targetAngle=views[b.dataset.view];for(const other of viewButtons)other.setAttribute('aria-pressed',String(other===b))};
get('zoom').onclick=()=>{zoom=!zoom;get('zoom').setAttribute('aria-pressed',String(zoom));refreshCamera()};
get('saveLook').onclick=()=>{if(get('saveLook').disabled)return;pending='look';get('skinStatus').textContent='正在保存…';sync();post('be-look-save',{look,available:['base',...(pigFile?['pig']:[]),...(sailorFile?['sailor']:[])]})};
get('back').onclick=()=>{if(parent===window)location.href='./lab.html';else if(!pending)post('be-look-close')};
get('add').onclick = () => get('file').click();
get('remove').onclick = () => {
  if (!ready || pending || !draft) return;
  pending = 'draft';
  get('status').textContent = '正在移除…';
  sync();
  post('be-look-save', { draft: null });
};
get('file').onchange = async event => {
  const input = event.currentTarget, file = input.files[0];
  input.value = '';
  if (!file || !ready || pending) return;
  const url = URL.createObjectURL(file);
  pending = 'draft';
  sync();
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const scale = Math.min(1, 1280 / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const context = canvas.getContext('2d');
    context.fillStyle = '#fff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    post('be-look-save', { draft: canvas.toDataURL('image/jpeg', .82) });
  } catch {
    pending = '';
    get('status').textContent = '无法读取草稿，请选择 JPG 或 PNG 图片。';
    sync();
  } finally {
    URL.revokeObjectURL(url);
  }
};


async function showAvatar(){
 // Both identity editors use the same private, same-origin device vault as Homestead.
 const file=await restoreMochi();if(file)await installPreparedResources(file);
 const [clothing,sailor,usagi]=await Promise.all([restorePig().catch(()=>null),restoreSailor().catch(()=>null),restoreUsagi().catch(()=>null)]);
 pigFile=clothing;sailorFile=sailor;
 if(closed)return;
 if(!file){get('empty').textContent='本机麻薯素体尚未准备好。请首次导入已获授权的原版文件，面具、角色卡与家园均可自动复用。';get('hint').textContent='首次本机导入';get('baseImport').hidden=false;sync();return}
 baseFile=file;model=await loadLocalMochi(file);if(closed){model.dispose();return}
 renderer=new T.WebGLRenderer({alpha:true,antialias:true});renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.setClearColor(0,0);
 preview.append(renderer.domElement);get('empty').hidden=true;get('baseImport').hidden=true;
 const scene=new T.Scene();scene.add(model.group);
 const key=new T.DirectionalLight(0xfff5e7,1.6);key.position.set(-1,2,3);scene.add(key,new T.HemisphereLight(0xfffdf8,0xaabdb0,2));
 const pad=new T.Mesh(new T.CylinderGeometry(.36,.38,.035,64),new T.MeshStandardMaterial({color:0xc3d3c3,roughness:.86}));pad.position.y=-.022;scene.add(pad);
 const camera=new T.PerspectiveCamera(32,1,.01,20);
 function resize(){const width=preview.clientWidth,height=preview.clientHeight;if(!width||!height)return;camera.aspect=width/height;const center=zoom?.935:.55;const radius=zoom?.89:2.1;camera.position.set(0,center+(zoom?.005:.09),radius/Math.min(1,camera.aspect*1.4));camera.lookAt(0,center,0);camera.updateProjectionMatrix();renderer.setSize(width,height,false)}
 refreshCamera=resize;const observer=new ResizeObserver(resize);observer.observe(preview);resize();
 let pointer,down;const canvas=renderer.domElement;
 canvas.onpointerdown=e=>{pointer=e.pointerId;down=e.clientX;canvas.setPointerCapture(pointer)};
 canvas.onpointermove=e=>{if(pointer!==e.pointerId)return;targetAngle+=(e.clientX-down)*.012;down=e.clientX;for(const b of viewButtons)b.setAttribute('aria-pressed','false')};
 canvas.onlostpointercapture=()=>{pointer=undefined};
 let last=0;renderer.setAnimationLoop(now=>{const dt=last?Math.min(.05,(now-last)/1000):0;last=now;angle+=Math.atan2(Math.sin(targetAngle-angle),Math.cos(targetAngle-angle))*.2;model.group.rotation.y=angle;model.tick(dt,false);if(previewPose==='sit'){const hip=model.seat();model.group.position.y=Number.isFinite(hip)?Math.max(-.20,.37-hip):0}else model.group.position.y=0;renderer.render(scene,camera)});
 window.addEventListener('pagehide',()=>{observer.disconnect();renderer.setAnimationLoop(null);model?.dispose();pad.geometry.dispose();pad.material.dispose();renderer.dispose()},{once:true});
 get('hint').textContent='麻薯 · 拖动旋转 / 近景查看';sync();
 try{
  const response=await fetch(new URL('./wardrobe-assets/platinum-mochi-parts.glb?v=7',import.meta.url),{credentials:'same-origin',redirect:'error'});
  if(!response.ok)throw Error('发型资源尚未部署');
  const hair=new File([await response.blob()],'platinum-mochi-parts.glb',{type:'model/gltf-binary'});
  if(!closed){hairReady=await model.wearHair(hair);sync()}
 }catch(e){if(!closed)get('skinStatus').textContent='发型试装失败：'+e.message}
 if(!closed)await loadUsagi(usagi);
 if(!closed)await applyOutfit();
 if(!closed)await loadMufflers();
}
window.addEventListener('pagehide',()=>{closed=true},{once:true});
sync();post('be-look-ready');
function baseError(e){console.error(e);get('empty').hidden=false;get('empty').textContent='无法加载新素体：'+e.message;get('hint').textContent='新素体加载失败';get('baseImport').hidden=false}
get('baseFile').onchange=async e=>{const file=e.target.files?.[0];if(!file)return;e.target.disabled=true;try{get('hint').textContent='正在校验本机麻薯…';const checked=await loadLocalMochi(file);checked.dispose();await rememberMochi(file);await showAvatar()}catch(error){baseError(error)}finally{e.target.disabled=false;e.target.value=''}};
showAvatar().catch(baseError);
