import * as T from '../park-vendor/three.module.js';
// On-demand depth-of-field pass; never adds a render pass to normal gameplay.
export function renderPhotoDepth(renderer,scene,camera,focus,strength){
 const size=renderer.getDrawingBufferSize(new T.Vector2());
 const target=new T.WebGLRenderTarget(size.x,size.y,{depthBuffer:true});
 target.depthTexture=new T.DepthTexture(size.x,size.y,T.UnsignedIntType);
 const shader=new T.ShaderMaterial({
  uniforms:{tex:{value:target.texture},depth:{value:target.depthTexture},resolution:{value:size},near:{value:camera.near},far:{value:camera.far},focus:{value:focus},strength:{value:strength}},
  vertexShader:'varying vec2 vUV; void main(){vUV=uv;gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader:`uniform sampler2D tex,depth;uniform vec2 resolution;uniform float near,far,focus,strength;varying vec2 vUV;
  float distanceAt(vec2 uv){float d=texture2D(depth,uv).r;return near*far/(far-d*(far-near));}
  void main(){float z=distanceAt(vUV);float blur=clamp((z-focus-0.65)/max(z,0.1),0.,1.)*strength*12.;vec2 stepUV=vec2(blur)/resolution;vec4 sum=texture2D(tex,vUV)*4.;float weights=4.;
  for(int i=0;i<8;i++){float a=float(i)*0.785398;vec2 uv=vUV+vec2(cos(a),sin(a))*stepUV;float w=step(focus-.25,distanceAt(uv));sum+=texture2D(tex,uv)*w;weights+=w;}
  gl_FragColor=sum/weights;
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  }`,depthTest:false,depthWrite:false
 });
 const quad=new T.Mesh(new T.PlaneGeometry(2,2),shader),pass=new T.Scene(),eye=new T.Camera();pass.add(quad);
 const old=renderer.getRenderTarget();
 try{renderer.setRenderTarget(target);renderer.render(scene,camera);renderer.setRenderTarget(null);renderer.render(pass,eye)}finally{renderer.setRenderTarget(old);quad.geometry.dispose();shader.dispose();target.dispose();target.depthTexture?.dispose()}
}
