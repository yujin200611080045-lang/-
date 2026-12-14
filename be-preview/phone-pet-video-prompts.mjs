export const petVideoStages=['幼崽','少年','成年'];
const actions=[
 ['idle','待机呼吸','安静地保持参考图姿势，只有很轻微的呼吸、天然的细小姿态变化和物种特有的自然动作，最后回到起始姿势。',true],
 ['observe','好奇观察','注意到镜头附近一点动静，轻轻朝声音方向观察，再自然回到原来的姿势。',true],
 ['sleep','睡觉','放松身体，以符合物种和当前年龄的自然方式蜷卧或休息，渐渐安静入睡，安稳呼吸。',false],
 ['eat','吃东西','用适合这种动物的天然食物与取食动作，小口进食，短暂停顿并继续咀嚼或进食；食物不遮挡辨识特征。',false],
 ['drink','喝水','以该物种适合的方式自然饮水；若该物种无需主动喝水，则表现自然补水行为，不强行拟人化。',false],
 ['happy','开心亲近','对熟悉的照料者表现自然的信任和愉悦，做该物种特有的亲近动作，最后回到起始姿态。',true],
 ['play','玩耍','在参考图的环境中与符合物种习性的安全小物件短暂玩耍，动作活泼但不过度夸张。',false],
 ['groom','整理自己','以符合该物种的方式整理皮毛、羽毛、皮肤或身体，细致自然，无拟人动作。',false],
 ['sad','闹小情绪','轻微表现该物种自然的低落或不耐烦，停顿后放松；没有疼痛、伤害或虐待。',false],
 ['work','外出做任务','保持同一只成年动物的外观，在同一栖息环境内自然巡察、嗅闻或寻找安全的自然物件，像一次小小的探索任务，不穿制服、不使用人类工具。',false]
];
export function petVideoActions(age){
 if(![0,1,2].includes(age))return [];
 return actions.slice(0,[6,9,10][age]).map(([id,label,motion,loop])=>({id,label,motion,loop}));
}
export function petVideoPrompt(pet,age,actionId){
 const action=petVideoActions(age).find(a=>a.id===actionId);
 if(!action)throw Error('此成长阶段没有该动作');
 return '写实自然动物摄影，图生视频。参考图是同一只'+petVideoStages[age]+'阶段的'+pet.species+'「'+pet.name+'」，辨识特征：'+pet.features+'。严格保留参考图的面部或独特辨识部位、眼色、毛色/鳞片/羽毛花纹位置与左右方向、体型比例与年龄，不换物种、不换个体、不变形、不长大。保持原图的构图、栖息环境、自然光、色温，固定机位、固定焦距、无运镜、无切镜，尽量完整呈现身体。'+action.motion+(action.loop?' 开头与结尾构图和姿态尽量相同，适合平滑循环。':' 动作在本段内自然完成并保持稳定。')+' 运动幅度适中，真实解剖和物种习性，只有一只动物，无人类手部、无文字、无水印、无额外肢体。';
}
