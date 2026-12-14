export const petVideoStages=['幼崽','少年','成年'];
// One reusable appearance description, independent of the action and the video provider.
export const DEFAULT_PET_HAND_APPEARANCE='成年女性的纤细手型，手指细长匀称、指节自然，冷白肤色，真实细腻的皮肤纹理，指甲自然整洁，手腕细致、前臂偏纤瘦且比例真实。露出自然裸露的前臂皮肤，画面内没有衣袖遮盖，无首饰，不夸张骨骼或病态消瘦。';
export const PET_HAND_APPEARANCE_LIMIT=360;
export function normalizePetHandAppearance(value){
 return (typeof value==='string'?value.trim().slice(0,PET_HAND_APPEARANCE_LIMIT):'')||DEFAULT_PET_HAND_APPEARANCE;
}
export function petHandAppearanceClause(value){
 const appearance=normalizePetHandAppearance(value);
 return '手与前臂外观：'+appearance+(/[。！？.!?]$/.test(appearance)?'':'。')+'保持同一位照料者的手型、肤色、指甲、饰物和衣袖造型一致。';
}
// Preserve user-edited motion instructions while applying a changed shared appearance.
export function updatePetHandAppearancePrompt(prompt,previous,next){
 const old=petHandAppearanceClause(previous),fresh=petHandAppearanceClause(next);
 return prompt.includes(old)?prompt.replace(old,()=>fresh):prompt.trim()+' '+fresh;
}
// Keep the original identifiers so already-paid clips stay accessible.
const actions=[
 ['idle','待机呼吸','宠物始终安静停在原地，保持参考照中完全相同的身体姿势、头部角度、视线、嘴部形态、身体各部位位置。仅有符合物种习性的极轻微、均匀呼吸。有活动眼睑且参考照睁眼时，中段可轻眨一次，随后恢复原视线；其余时间眼睛保持原样。原有环境、背景、光影全部静止。首尾姿势和呼吸相位一致，适合无缝循环。',true,'daily'],
 ['eat','吃食','从参考照的待机位置开始，就近转向原有的食盆或固定取食区，自然吃少量食物，随后抬头，沿原路回到原待机位置和姿势。完整动作一次。',false,'daily'],
 ['sleep','睡觉','从原待机姿势开始，沿短距离路径进入原有的固定宠物窝或休息区，自然躺下或采用该物种的睡姿。安静在窝内入睡，侧脸或背影自然可见。最后保持睡姿，平稳呼吸。',false,'daily'],
 ['sleep_idle','睡眠呼吸','宠物从参考照中的睡姿开始，始终安静睡在原窝里。保持完全相同的睡姿、朝向、头部、身体各部位及眼睛状态；全程只有符合物种习性的极轻微、均匀睡眠呼吸。原有环境、背景和光影静止。首尾睡姿及呼吸相位一致，适合无缝循环。',true,'daily'],
 ['drink','喝水','从原待机位置就近到原有水碗或补水区，自然喝少量水，随后沿原路回到原待机位置和姿势。按该物种真实习性表现。',false,'daily'],
 ['observe','呼唤它','宠物感知到熟悉照料者的呼唤，自然抬眼或轻微转动耳朵回应，保持原地，随后恢复原视线与放松姿势。',false,'interactive'],
 ['name_call','叫名字','听见熟悉照料者在镜头后轻声叫自己的名字，宠物保持原地，作一次自然辨认反应，轻微转动耳朵或头部，随后恢复原来的视线和待机姿势。',false,'interactive'],
 ['wake_call','睡着时叫过来','第一帧是它在原窝里的原有睡姿。感知熟悉呼唤后，宠物先自然清醒、抬头，再舒缓起身，从窝沿短路径来到原醒着的前景待机位置，安静停下并恢复清醒待机姿势。对于不适合移动的物种，仅自然清醒并回到清醒姿态。',false,'interactive'],
 ['pet','摸摸头','我的一只手从镜头下缘自然伸来，在宠物头顶轻柔抚摸一次。宠物原地放松，微微靠向手掌；不适合接触的物种让手停在安全距离。随后手完全退出画面，宠物恢复起始姿势。',false,'interactive',0,'hand'],
 ['belly','摸摸肚皮','小狗自愿放松地趴下，前腿屈起，顺势自然侧躺，露出柔软的肚皮。我的一只手连着手腕和少量前臂从镜头下缘伸来，做一次轻柔的短暂抚摸，然后离开。小狗自然翻回趴姿，再慢慢起身回到原待机姿势。动作连贯，四肢及爪子数量正确、形态自然，手掌贴合毛发，允许它自愿回应。',false,'interactive',0,'hand','dog'],
 ['hand','伸手逗它','我的一只放松的手从镜头下缘进入，在安全距离短暂停住。宠物在原位置轻微探头或嗅闻。手完全离开，宠物恢复原姿势。',false,'interactive',0,'hand'],
 ['play','玩具互动','我的一只手握着适合该物种的安全玩具，从画面下缘进入，做一次轻微移动。宠物在原位置自然关注或轻触玩具。手与玩具一起退出画面，宠物恢复放松的待机姿势。',false,'interactive',0,'toy'],
 ['happy','主动亲昵','宠物表现出熟悉和信任，在原位置轻微探头或表现符合物种习性的亲近神态，随后恢复原来的放松姿态。',false,'interactive'],
 ['groom','整理自己','宠物在原位置做一次符合物种习性的轻微自我整理动作，结束后恢复原待机姿势。',false,'extra',1],
 ['sad','闹小情绪','宠物在原地短暂表现轻微的不耐烦或低落，然后自然恢复原来的放松姿势。',false,'extra',1],
 ['work','外出做任务','成年宠物在可见的安全栖息环境内进行一次短距离自然探索，随后回到原待机位置和姿势。表现真实物种习性。',false,'extra',2]
];
const coreActionIds=new Set(['idle','eat','sleep','sleep_idle','wake_call','name_call','pet','belly']);
export const petVideoGroups=[{id:'daily',label:'日常'},{id:'interactive',label:'第一人称互动'},{id:'extra',label:'其他'}];
// Free-form species names can be common breed names (e.g. 边牧 or Golden Retriever).
// Local model metadata, when present, is the strongest signal.
export function isDogPet(pet){
 if(!pet)return false;
 if(['shiba','husky','corgi','pug'].includes(pet.model))return true;
 const species=String(pet.species||'').trim().toLowerCase();
 return /犬|狗|边牧|金毛|柯基|哈士奇|萨摩耶|泰迪|比熊|博美|巴哥|雪纳瑞|西高地|伯恩山|拉布拉多|吉娃娃|约克夏|松狮|杜宾|罗威纳|阿拉斯加|蝴蝶犬|查理王|大丹|比格|巴吉度|法斗|英斗|德牧|喜乐蒂|澳牧|马尔济斯|史宾格|可卡|贵宾|杰克罗素|腊肠|灵缇|惠比特/.test(species)||/\b(dog|puppy|canine|canis lupus familiaris|collie|retriever|corgi|husky|shiba|akita|poodle|pug|samoyed|beagle|bulldog|terrier|dachshund|chihuahua|schnauzer|pomeranian|labrador|shepherd|rottweiler|doberman|maltese|spaniel|shi[h ]? tzu|whippet|greyhound|bichon|malamute|bernese|great dane)\b/i.test(species);
}
export function petVideoActions(age,pet){
 if(![0,1,2].includes(age))return [];
 return actions.filter(([, , , , , min=0,,species])=>age>=min&&(!species||(species==='dog'&&isDogPet(pet)))).map(([id,label,motion,loop,group,,prop])=>({id,label,motion,loop,group,prop,core:coreActionIds.has(id)}));
}
export const needsSleepingReference=actionId=>['sleep_idle','wake_call'].includes(actionId);
// Loop prompts deliberately have no unrelated movement terms or interactive instructions.
export function petVideoPrompt(pet,age,actionId,room=null,handAppearance=DEFAULT_PET_HAND_APPEARANCE){
 const action=petVideoActions(age,pet).find(a=>a.id===actionId);
 if(!action)throw Error('此成长阶段没有该动作');
 const identity='参考照中同一只'+petVideoStages[age]+'阶段的'+pet.species+'「'+pet.name+'」（'+pet.features+'），始终保持原有脸部、眼色、花纹、年龄和体型。';
 const camera='固定机位、固定焦距，保持参考照的构图、透视、光线和原房间布置。单只真实动物。';
 if(action.loop)return '固定机位的照片微动。'+action.motion+' 同一只宠物，外观及构图完全保持参考照。第一帧与最后一帧相同，真实摄影。';
 const scene=room?'原有「'+room+'」内所有固定物件保持位置。':'保持原栖息环境和设施。';
 const start=action.id==='wake_call'?'保持睡姿参考照的初始构图和姿势。':'第一帧完全沿用参考照的位置、朝向、姿势和构图。';
 const call=['name_call','wake_call'].includes(action.id)?' 熟悉照料者叫一次「'+pet.name+'」，用动物反应表现。':'';
 const prop=action.prop?' 第一人称，镜头就是我的眼睛。我的一只自然真实的手和少量前臂从镜头下缘进入，手腕与手臂自然连接；'+(action.prop==='toy'?'一个安全玩具由手持握。':'')+petHandAppearanceClause(handAppearance)+' 手和临时道具在末帧完全离开。':' 第一人称，镜头就是我的眼睛，照料者在画面外。';
 const end=action.id==='sleep'?'最后在原窝保持安静睡姿，供睡眠呼吸衔接。':action.id==='wake_call'?'末帧回到清醒待机位置，保持清醒。':'末帧自然恢复参考照的原待机位置和姿势，稳定停留。';
 return identity+' '+camera+' '+scene+' '+start+' '+action.motion+call+prop+' '+end+' 真实摄影、真实解剖，无文字、水印。';
}
