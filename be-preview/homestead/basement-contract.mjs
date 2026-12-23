// Below-grade geometry contract. One basement maximum; old plans default to grade 0.
// Runtime construction remains gated until terrain cutouts and navigation are integrated.
export function gradeIndex(plan){return plan?.basement===true&&plan.levels?.length>=2?1:0}
export function levelBase(plan){return gradeIndex(plan)?-(plan.levels[0].height+.16):0}
export function basementConstructionError(plan){return plan?.basement===true&&!(plan.id==='official:modern-canopy-villa-b1'&&plan.levels?.length===3&&plan.levels[0].id==='modern-canopy-villa-floor-b1')?'暂仅支持绿境下沉庭院官方图纸施工':''}
export function belowGradeCells(plan){return gradeIndex(plan)?Object.keys(plan.levels[0].cells??{}):[]}
export function levelDisplayName(plan,index){return index<gradeIndex(plan)?'B1':String(index-gradeIndex(plan)+1)+'F'}
