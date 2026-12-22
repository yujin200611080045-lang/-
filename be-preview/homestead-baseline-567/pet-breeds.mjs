const coat=(name,base,cream,dark,iris,nose)=>({name,base,cream,dark,iris,nose});
const orange=[
 coat('蜜橘','#d98b4c','#f3d4a5','#99522e','#779576','#ad685b'),
 coat('焦糖','#bd743f','#e7c394','#824733','#b5945b','#9e6256'),
];
const creams=[
 coat('杏白','#ba884f','#f1dfbc','#865c40','#81664a','#534035'),
 coat('浅蜜','#d3aa73','#f5e5c9','#947457','#896a50','#5c4436'),
];
const white=[
 coat('暖白','#e8dcc3','#f7eddb','#c2ad99','#859da5','#b78a87'),
 coat('雪白','#efe7d5','#f9f1e6','#c5bcc5','#7297ba','#a87f83'),
];
const feline={size:.69,width:.255,length:.43,shoulder:.55,skull:[.312,.276,.30],head:[.764,.45],legs:.34,ear:'cat',earHeight:.235,earWidth:.147,tail:'cat',fur:.15,eyes:1};
const canine={size:.73,width:.29,length:.57,shoulder:.54,skull:[.328,.277,.32],head:[.76,.51],legs:.27,muzzle:[.22,.165,.235],ear:'upright',earHeight:.29,earWidth:.165,tail:'bob',fur:.16,eyes:.86};

export const petBreeds={
 cat:{
  quaternius:{name:'短毛猫',coats:[coat('原始毛色','#9393a0','#f0ece3','#4c4a50','#92a178','#b48c89')]},
  orange:{...feline,name:'橘猫',pattern:'tabby',coats:orange},
  ragdoll:{...feline,name:'布偶猫',size:.77,width:.29,length:.48,skull:[.328,.27,.33],earHeight:.21,tail:'plume',fur:.72,pattern:'point',
   coats:[coat('海豹重点','#e4d3b9','#f3e2c4','#756052','#79a1bd','#755965'),coat('蓝重点','#e6e0d4','#f3e9d7','#898b9c','#789cbe','#8d7183')]},
  tuxedo:{...feline,name:'奶牛猫',size:.68,shoulder:.57,legs:.38,skull:[.296,.26,.3],tail:'curved',pattern:'tux',
   coats:[coat('墨黑白','#514842','#f4e9d5','#302d2d','#a6a16e','#8a6260'),coat('灰白','#777477','#eee4d4','#52515b','#a1a479','#8b696e')]},
  calico:{...feline,name:'三花猫',size:.66,width:.245,length:.46,skull:[.30,.263,.285],earHeight:.27,tail:'curved',pattern:'patch',
   coats:[coat('橘黑三花','#ce925e','#f3e5cd','#62524b','#87996c','#bb8478'),coat('淡三花','#d7a886','#f1e4d4','#8e8993','#829c84','#b68985')]},
  shorthair:{...feline,name:'英国短毛猫',size:.73,width:.305,length:.4,shoulder:.52,skull:[.353,.279,.305],earHeight:.195,earWidth:.145,tail:'stub',fur:.35,pattern:'solid',
   coats:[coat('蓝灰','#9396a3','#c6c0bd','#646b7d','#bf9258','#786c87'),coat('淡紫','#ad9ba0','#d9c7bd','#827589','#b38b5c','#927781')]},
  white:{...feline,name:'白猫',size:.67,width:.242,head:[.79,.44],skull:[.31,.273,.29],earHeight:.28,tail:'cat',pattern:'white',coats:white},
 },
 dog:{
  corgi:{...canine,name:'柯基',pattern:'corgi',coats:creams},
  shiba:{...canine,name:'柴犬',size:.79,width:.256,length:.48,shoulder:.63,legs:.38,head:[.824,.43],skull:[.30,.257,.323],earHeight:.255,earWidth:.13,tail:'curl',fur:.36,pattern:'urajiro',coats:orange},
  husky:{name:'哈士奇',coats:[coat('原始毛色','#b5b0a5','#eee7dc','#444345','#929aa0','#4c4546')]},
  pug:{name:'巴哥犬',coats:[coat('原始毛色','#bf975f','#dfc7a0','#47352f','#796b55','#362c26')]},
  golden:{...canine,name:'金毛',size:.89,width:.30,length:.565,shoulder:.67,legs:.41,head:[.843,.49],skull:[.331,.282,.342],muzzle:[.232,.16,.258],ear:'drop',earHeight:.35,earWidth:.15,tail:'plume',fur:.48,pattern:'golden',coats:creams},
  samoyed:{...canine,name:'萨摩耶',size:.88,width:.335,length:.53,shoulder:.65,legs:.37,head:[.85,.47],skull:[.346,.289,.332],muzzle:[.20,.151,.218],earHeight:.245,earWidth:.142,tail:'curl',fur:.79,pattern:'white',coats:white},
  bichon:{...canine,name:'比熊',size:.65,width:.266,length:.382,shoulder:.55,legs:.28,head:[.804,.370],skull:[.323,.295,.319],muzzle:[.177,.15,.161],ear:'puff',earHeight:.22,earWidth:.148,tail:'curl',fur:.94,pattern:'white',eyes:.92,coats:white},
  dachshund:{...canine,name:'腊肠犬',size:.71,width:.232,length:.66,shoulder:.43,legs:.22,head:[.67,.55],skull:[.257,.244,.29],muzzle:[.167,.138,.287],ear:'long',earHeight:.40,earWidth:.128,tail:'whip',fur:.06,pattern:'saddle',
   coats:[coat('栗棕','#965f42','#c68d63','#60483d','#8a634a','#544039'),coat('黑褐','#62534e','#c49669','#433d3b','#856650','#4c3f3c')]},
 },
};
const legacy={cat:['orange','shorthair','white','tuxedo'],dog:['corgi','golden','shiba','dachshund']};
export const isPetKind=kind=>Object.hasOwn(petBreeds,kind);
export function petAppearance(kind,value,oldColor=0){
 if(!isPetKind(kind))return null;
 const entries=petBreeds[kind],fallback=legacy[kind][Math.abs(oldColor)%4]??Object.keys(entries)[0];
 const breed=Object.hasOwn(entries,value?.breed)?value.breed:fallback;
 const saved=Number.isInteger(value?.coat)?value.coat:0;
 return {breed,coat:Math.max(0,Math.min(entries[breed].coats.length-1,saved))};
}
export function petStageScale(birth,now){
 return .74+.26*Math.max(0,Math.min(1,(now-birth)/43200000));
}
