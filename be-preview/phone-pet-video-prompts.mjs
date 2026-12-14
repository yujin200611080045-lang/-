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
 ['idle','待机呼吸','这是一段可以长时间无感重复的待机画面，不表演任何完整动作，只保留自然的生命微动。严格保持参考帧的头部、眼睛视线、身体姿势、四肢、尾巴和所在位置。仅允许符合物种真实生理的极轻微、连续、均匀的呼吸，例如胸腹部或鳃部非常细小的自然变化；有可活动眼睑且参考图中睁眼的动物，可偶尔自然轻眨眼，每段最多一次短暂的双眼自然闭合再睁开，眨眼不需要刻意表达情绪，不在循环首尾发生，不连续眨眼、不慢动作闭眼、不挤眉弄眼。原图闭眼的动物保持闭眼，无可活动眼睑的物种不得强行眨眼。除此之外不要主动转头、歪头、舔嘴、张嘴、摇尾、抖耳、伸懒腰、起身、走动、看向别处或与镜头互动。眨眼之后恢复参考帧的眼睛状态及视线，不安排其他特定动作。环境物体、窗帘、光线、阴影和镜头始终静止不变。',true,'daily'],
 ['eat','吃食','从参考图的待机位置自然转身或移动到画面内原有的食盆或该物种的固定取食区，低头以符合物种的自然方式进食，自然吃少量食物后抬头，沿原路回到参考图的待机位置并恢复原姿势，食盆不能凭空出现或挪位。动作时间不足时缩短进食过程，不省略返回。',false,'daily'],
 ['sleep','睡觉','自然走、爬或游到画面内已经可见的固定宠物窝、休息处或躲避穴，在那里以符合物种的姿势蜷伏或躺下，安静入睡并平稳呼吸。到达窝后自然侧卧、蜷卧或采用该物种的睡姿，不再强制正脸朝我或睁眼，不必跟着镜头转头；在原窝里安静休息到末帧，允许自然露出侧脸或背影。不搬动窝，不瞬移。',false,'daily'],
 ['sleep_idle','睡眠呼吸','从已经睡在原窝里的参考帧开始，全程保持原有睡姿及闭眼状态，只保留极轻微平稳而自然的睡眠呼吸。不起身、不睁眼、不翻身、不换位置、不朝镜头看。无感循环，首尾睡姿及呼吸自然衔接。',true,'daily'],
 ['drink','喝水','移动到画面内原有水碗或固定补水区，以该物种适合的方式自然饮水；若无需主动饮水则呈现其真实补水行为。喝完沿原路回到参考图的待机位置，不在水碗处结束。',false,'daily'],
 ['observe','呼唤它','照料者从镜头位置轻声呼唤或发出熟悉的召唤声。宠物察觉后抬头看向我的眼睛、耳朵或头部自然转动，表现出好奇、辨认或信任，最后自然放松。不必生成声音。',false,'interactive'],
 ['name_call','叫名字','镜头后熟悉的照料者只轻声叫一次它自己的名字。宠物听见或感知熟悉的呼唤后，自然短暂停顿，耳朵或头部轻转，眼睛或感知器官注意到我，按照物种习性作出轻微辨认、期待或好奇反应。保持原地，允许自然歪头或轻微摆尾，不必走过来，不必突然兴奋，末帧放松并恢复原参考姿势。',false,'interactive'],
 ['wake_call','睡着时叫过来','第一帧必须是它已经在原窝内安静睡着的睡姿；先短暂停留，镜头后照料者只轻轻叫一次它的名字。它先自然察觉，睁眼或恢复清醒，抬头辨认我，舒缓地起身，再从窝沿真实地面连续走、爬或游向我的方向，最后回到原本正面居家参考照所对应的前景日常待机区域，以该物种通常的放松待机姿势安静停下，面向我。适合不移动的物种只作自然清醒和朝声源回应。不能从正坐开始、不能瞬移、不能被惊吓、不能强行拽起、不能用镜头移动冒充靠近。',false,'interactive'],
 ['pet','摸摸头','我的一只手从镜头下缘缓缓伸向宠物，宠物先看向手，再以符合物种和个体习惯的姿态接受轻柔抚摸、主动蹭手或安静观察；若不适合触摸则手停在安全距离，宠物自然回应。我的手随后完全退出画面，宠物放松并自然恢复参考图原来的位置、朝向和姿势。',false,'interactive',0,'hand'],
 ['belly','摸摸肚皮','小狗先面对我，发现我伸出手后，自愿放松地趴下，前腿屈起，顺势自然侧躺或翻成仰卧，四只爪子自然微弯，露出柔软的肚皮。我的一只手带着手腕和少量前臂从画面下缘进入，等它主动露出肚皮后，手掌轻柔地来回揉摸胸口下方与肚皮，不用力按压。小狗舒展身体、眯眼、轻摇尾巴，表现舒适和信任，最后我的手缓慢离开，小狗自然翻回趴姿，再慢慢起身回到参考图的待机姿势；把足够时间留给这段连续起身过程，不突然恢复正坐。保持头部与身体真实连接、四肢和爪子数量正确，手掌贴合毛发和身体轮廓，不穿模、不悬空、不强行翻身、不露出人脸、不变换镜头。',false,'interactive',0,'hand','dog'],
 ['hand','伸手逗它','我的一只放松的手从镜头近处缓慢进入画面，在合适安全距离停住。宠物好奇地看向手，轻轻嗅闻、探头或试探性靠近，然后我收回手，宠物看回我的眼睛；不强迫接触。',false,'interactive',0,'hand'],
 ['play','玩具互动','我从镜头下缘持适合该物种的安全小玩具轻轻移动，宠物跟随玩具观察、靠近、扑抓或作自然探索；玩具由我的手控制，从画面边缘进入和离开，不凭空出现、不强迫不适合玩具的物种玩耍。',false,'interactive',0,'toy'],
 ['happy','主动亲昵','宠物主动朝我的眼睛和镜头方向自然靠近，表现其物种特有的信任、期待或愉悦，例如蹭近、摇尾、露出放松姿态或安静停在安全距离；不要让动物冲出画面或遮住整张画面。',false,'interactive'],
 ['groom','整理自己','以符合该物种的方式整理皮毛、羽毛、皮肤或身体，细致自然，无拟人动作。',false,'extra',1],
 ['sad','闹小情绪','轻微表现该物种自然的低落或不耐烦，停顿后放松；没有疼痛、伤害或虐待。',false,'extra',1],
 ['work','外出做任务','保持同一只成年动物的外观，在同一栖息环境内自然巡察、嗅闻或寻找安全的自然物件，像一次小小的探索任务，不穿制服、不使用人类工具。',false,'extra',2]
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
export function petVideoPrompt(pet,age,actionId,room=null,handAppearance=DEFAULT_PET_HAND_APPEARANCE){
 const action=petVideoActions(age,pet).find(a=>a.id===actionId);
 if(!action)throw Error('此成长阶段没有该动作');
 const props=action.prop==='hand'?'允许且仅允许我的一只自然真实的手和少量前臂从镜头下缘进入，连续显示手腕与一小段前臂，手与胳膊连接自然，不是凭空出现的断手，手指解剖正确，不出现脸、身体、其他人或多余的手。':action.prop==='toy'?'允许且仅允许我的一只自然真实的手和少量前臂及一个适宜的安全玩具从镜头边缘进入，手腕与前臂连接自然，不出现我的脸、身体、其他人或多余的手。':'照料者始终在镜头之外，无人类手部或身体。';
 const quietDaily=['eat','drink','sleep'].includes(action.id);
 const sleeping=needsSleepingReference(action.id);
 const ending=action.loop||action.id==='sleep'?'':action.id==='wake_call'
  ?' 结束画面必须是清醒状态，宠物回到原清醒待机的前景位置、朝向与自然姿态，稳定停留片刻。不要回到睡姿参考帧。'
  :' 在首帧保留参考图原本的待机位置、朝向、身体姿势、眼睛状态和构图。动作结束前自然连续地返回同一待机位置和姿势，手、前臂和临时玩具完全离开画面，末帧与原清醒参考照尽可能一致并稳定停留片刻，以便直接衔接待机呼吸。若时长不足，缩短中间互动，不得省略返回过程或瞬移复位。';
 const pov=action.id==='wake_call'?'第一人称主观视角：镜头就是我的眼睛，固定在睡姿参考图的原机位。宠物第一帧已经在窝里睡着，保持原睡姿和朝向，听见呼唤后才自然醒来；禁止预先转头、睁眼或调整成正面。':action.loop?'第一人称主观视角：镜头就是我的眼睛，完全固定在参考图的视点和角度，宠物保持参考图原本的姿势和视线；哪怕参考图不是正面，也不要转头或重新摆姿势。':'第一人称主观视角：镜头就是我的眼睛，我正面对着宠物，与宠物的视线高度相近，宠物看到的是我而不是一台相机。不是第三人称拍摄，不是自拍，不从侧面或俯视拍摄。初始尽量正面面向我、双眼或主要面部辨识特征清晰；不要改变参考图机位，若原图不是正面，让宠物自然转头面向我。'+(quietDaily?' 以上正面要求仅限起始参考姿态；实际进食、饮水或入睡时允许自然转身、走动及侧背视角，无需一直盯着我。':'');
 return '写实自然动物生活摄影，图生视频。参考图是同一只'+petVideoStages[age]+'阶段的'+pet.species+'「'+pet.name+'」，辨识特征：'+pet.features+'。严格保留参考图的面部或独特辨识部位、眼色、毛色/鳞片/羽毛花纹位置与左右方向、体型比例与年龄，不换物种、不换个体、不变形、不长大。'+pov+'保持原图的构图、栖息环境、自然光、色温，固定机位、固定焦距、无运镜、无切镜，尽量完整呈现身体。'+(room?'这是已确认的家中「'+room+'」布置，严禁改变房间、固定家具、窝、碗、窗户及地面，严禁切换到室外场景。摄像机始终能看到原有进食区和休息区；道具不能凭空出现、位置不能跳变。':'不得把原场景强行替换为室内；只使用参考图已有的安全设施。')+action.motion+ending+(['name_call','wake_call'].includes(action.id)?' 照料者叫的实际名字是「'+pet.name+'」，只呼唤一次；不要求生成语音，不显示字幕。':'')+(action.loop?' 这是无缝循环素材。第一帧与最后一帧的构图、位置、身体姿势、眼睛状态、呼吸相位及光照尽可能一致；连续的呼吸在循环接点速度和方向自然衔接，没有明显起始、停顿、结束或突然复位，也不出现首尾闪烁、变焦和跳帧。':' 动作在本段内自然完成并保持稳定。')+' '+props+(action.prop?' '+petHandAppearanceClause(handAppearance):'')+(action.loop?(sleeping?' 只允许睡眠呼吸，全程不睁眼。':' 除细微呼吸与偶尔轻眨眼之外保持近乎静止，禁止夸张或有辨识度的动作。'):' 运动幅度适中。')+' 真实解剖和物种习性，只出现一只动物，无文字、无水印、无额外肢体。';
}
