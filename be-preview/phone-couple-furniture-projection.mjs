// Map an interactive transparent DOM surface to the four projected mesh vertices.
// Corners: top-left, top-right, bottom-right, bottom-left.
export function surfaceMatrix(points,w,h){
 if(points.length!==4||!w||!h||points.some(p=>!p||!Number.isFinite(p[0])||!Number.isFinite(p[1])))return null;
 const [[x0,y0],[x1,y1],[x2,y2],[x3,y3]]=points;
 const dx1=x1-x2,dx2=x3-x2,dy1=y1-y2,dy2=y3-y2,dx3=x0-x1+x2-x3,dy3=y0-y1+y2-y3,det=dx1*dy2-dx2*dy1;
 if(Math.abs(det)<1e-7)return null;
 const g=(dx3*dy2-dx2*dy3)/det,hp=(dx1*dy3-dx3*dy1)/det;
 const a=x1-x0+g*x1,b=x3-x0+hp*x3,c=y1-y0+g*y1,d=y3-y0+hp*y3;
 return 'matrix3d('+[a/w,c/w,0,g/w,b/h,d/h,0,hp/h,0,0,1,0,x0,y0,0,1].join(',')+')';
}
