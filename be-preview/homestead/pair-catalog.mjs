// Positions are relative to the two actors, not to the camera. Units are avatar heights.
// Legacy daily behavior is retained independently of the seven photo choices.
const rows=[
 ['肩并肩比耶','side',.65,'peace'],['双人拼心','side',.49,'heart'],['单手托脸','side',.66,'cheek-one'],['双手捧脸','side',.68,'cheek-two'],['歪头贴贴','side',.60,'tilt'],['脸颊相靠','side',.56,'cheek-touch'],['牵手看镜头','side',.63,'hands'],['十指相扣','side',.62,'fingers'],['面对面拥抱','face',.38,'hug'],['侧面拥抱','side',.40,'side-hug'],['背后拥抱','rear',.35,'rear-hug'],['摸头','side',.49,'pat'],['兔耳恶作剧','side',.49,'ears'],['开心大笑','side',.70,'laugh'],['并肩坐在草地上','side',.65,'sit'],['靠着对方肩膀','side',.59,'lean'],['两人一起趴在床上','side',.48,'prone'],['面对面互看','face',.70,'look'],['一起蹦跳','side',.75,'jump'],['自然行走抓拍','side',.74,'walk'],['手牵手转圈','face',.52,'spin'],['一方张开双手，另一方主动靠近拥抱','face',.38,'invite-hug'],['互相摸头','side',.49,'mutual-pat'],['轻轻打闹','face',.65,'playful'],['牵手散步','side',.63,'hand-walk']
];
// Photo library is intentionally separate from daily interaction actions.
export const photoPoses=['肩并肩比耶','双人拼心','面对面拥抱','背后拥抱','单手托脸','双手捧脸','摸头'];
export const soloPhotoPoses=photoPoses.filter(n=>['肩并肩比耶','双人拼心','单手托脸','双手捧脸'].includes(n));
const aliases={'两人一起比心':'双人拼心','拥抱':'面对面拥抱','牵手':'牵手看镜头','并肩散步':'自然行走抓拍','依靠肩膀':'靠着对方肩膀','双人舞':'手牵手转圈'};
const shortNames={'肩并肩比耶':'比耶','双人拼心':'比心','单手托脸':'单手托头','双手捧脸':'双手托头','歪头贴贴':'歪头','脸颊相靠':'贴脸','牵手看镜头':'牵手','十指相扣':'十指相扣','面对面拥抱':'拥抱','侧面拥抱':'侧抱','背后拥抱':'背抱','兔耳恶作剧':'兔耳','开心大笑':'大笑','并肩坐在草地上':'并肩坐','靠着对方肩膀':'靠肩','两人一起趴在床上':'趴下','面对面互看':'对视','一起蹦跳':'蹦跳','自然行走抓拍':'并肩走','手牵手转圈':'转圈','一方张开双手，另一方主动靠近拥抱':'邀请拥抱','互相摸头':'互摸头','轻轻打闹':'打闹','牵手散步':'牵手走'};
export const actionLabel=name=>shortNames[name]??name;
export const pairActions=[...rows.map(r=>r[0]),...Object.keys(aliases)];
export function pairSpec(name){const row=rows.find(r=>r[0]===(aliases[name]??name))??rows.find(r=>shortNames[r[0]]===name);return row&&{name:row[0],layout:row[1],spacing:row[2],motion:row[3],duration:['walk','spin','hand-walk','mutual-pat','playful'].includes(row[3])?4:3.2};}
