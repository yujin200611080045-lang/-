// Far overview keeps every canopy instance and its world transform; only
// geometry complexity and subpixel ground details change. Hysteresis avoids
// flipping LOD while pinching near the threshold.
export function overviewLOD({mobile,chunked,zoom,previous=false}){
 return !!mobile&&!chunked&&Number.isFinite(zoom)&&zoom>=(previous?98:112);
}
export function trianglesOf(g){return Math.floor((g?.index?.count??g?.attributes?.position?.count??0)/3)}
