import bpy, sys, math, json
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from pathlib import Path
src,base,out=sys.argv[sys.argv.index('--')+1:]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=base)
arm=next(o for o in bpy.context.scene.objects if o.type=='ARMATURE')
skin=[o for o in bpy.context.scene.objects if o.type=='MESH' and o.name.startswith('AvatarSkin')]
original=set(bpy.data.objects)
bpy.ops.wm.append(filepath=src+'/Object/Body_B',directory=src+'/Object/',filename='Body_B')
g=bpy.data.objects.get('Body_B'); source=g.parent
if source is None: raise RuntimeError('Missing source skeleton')
bpy.context.view_layer.update()
def joint(rig,name): return rig.matrix_world@rig.data.bones[name].head_local
def mapped(name):
 for a,b in [('UpperArm','upper_arm'),('LowerArm','forearm'),('UpperLeg','thigh'),('LowerLeg','shin'),('Foot','foot'),('Hand','hand'),('Shoulder','clavicle'),('Upper_twist','upper_arm'),('Lower_twist','forearm')]:
  if name.startswith(a+'.'):return b+name[-2:]
 if name.startswith(('Thumb','Index','Middle','Ring','Little')) and name.endswith(('.L','.R')):return 'hand'+name[-2:]
 if name.startswith('ear') or name=='Head':return 'head'
 if name.startswith('tail'):return 'pelvis'
 return {'Hips':'pelvis','Spine':'spine','Chest':'chest','Neck':'neck'}.get(name)
def endpoints(name):
 for a,b in [('UpperArm','LowerArm'),('LowerArm','Hand'),('UpperLeg','LowerLeg'),('LowerLeg','Foot')]:
  if name.startswith(a+'.'):return b+name[-2:]
 return None
def transform(p, n, target):
 if n.startswith(('Thumb','Index','Middle','Ring','Little')): n='Hand'+n[-2:]
 if n.startswith('Upper_twist'): n='UpperArm'+n[-2:]
 if n.startswith('Lower_twist'): n='LowerArm'+n[-2:]
 if n.startswith('ear'):
  # Anchor ear to the hood at its original root, reduce only the local ear span.
  root=joint(source,'ear_001'+n[-2:])
  sh=joint(source,'Head');th=joint(arm,'head')
  d=root-sh;anchor=th+Vector((d.x*4.9,d.y*4.9+.055,d.z*4.85))
  delta=p-root
  # Rotate tips gently upward around their attachment, no change to hood.
  sign=1 if n.endswith('.L') else -1
  from mathutils import Quaternion
  return anchor+Quaternion((0,1,0),-sign*.32)@Vector((delta.x*2.6,delta.y*3.1,delta.z*3.2))
 if n.startswith('tail'): n='Hips'
 if n not in source.data.bones:return p*3
 s=joint(source,n); t=joint(arm,target)
 end=endpoints(n)
 if end:
  a=joint(source,end)-s;b=joint(arm,mapped(end))-t
  if a.length>1e-5 and b.length>1e-5:
   axis=a.normalized();d=p-s;long=d.dot(axis)
   return t+a.rotation_difference(b)@(axis*long*(b.length/a.length)+(d-axis*long)*3.1)
 if n.startswith('Hand'):
  a=joint(source,n)-joint(source,'LowerArm'+n[-2:]);b=joint(arm,target)-joint(arm,'forearm'+n[-2:])
  return t+a.rotation_difference(b)@((p-s)*1.50)
 if n=='Head':return t+Vector(((p.x-s.x)*4.9,(p.y-s.y)*4.9+.055,(p.z-s.z)*4.85))
 return t+(p-s)*3.0
data=[]
for v in g.data.vertices:
 p=g.matrix_world@v.co; ws={}; q=Vector(); total=0
 for w in v.groups:
  n=g.vertex_groups[w.group].name; t=mapped(n)
  if t and t in arm.data.bones and w.weight>0:
   q+=transform(p,n,t)*w.weight;total+=w.weight;ws[t]=ws.get(t,0)+w.weight
 if total<1e-6: q=p*3;ws={'pelvis':1};total=1
 weights=sorted(ws.items(),key=lambda pair:-pair[1])[:4]
 weight_sum=sum(w for _,w in weights)
 data.append((q/total,{k:w/weight_sum for k,w in weights}))
g.parent=None;from mathutils import Matrix
g.matrix_world=Matrix.Identity(4);g.vertex_groups.clear();g.modifiers.clear()
for v,(p,ws) in zip(g.data.vertices,data):
 v.co=p
 for n,w in ws.items():
  vg=g.vertex_groups.get(n) or g.vertex_groups.new(name=n);vg.add([v.index],w,'REPLACE')
g.parent=arm;g.matrix_parent_inverse=arm.matrix_world.inverted()
m=g.modifiers.new('Original skeleton','ARMATURE');m.object=arm
g.name='KipfelB_FitDraft'
# Source has a Solidify modifier; restore thickness in the fitted world scale.
# Add smooth subdivision before the armature, keeping the original UV coordinates.
sub=g.modifiers.new('Fabric surface smoothing','SUBSURF');sub.levels=1;sub.render_levels=1
g.modifiers.move(len(g.modifiers)-1,0)
solid=g.modifiers.new('Fabric thickness','SOLIDIFY');solid.thickness=.012;solid.offset=-1
g.modifiers.move(len(g.modifiers)-1,1)

# Retain source topology; selectively clear head cap, sides and nape.
head_center=joint(arm,'head')+Vector((0,0,.43))
for v in g.data.vertices:
    h=sum(w.weight for w in v.groups if g.vertex_groups[w.group].name=='head')
    if h<.45: continue
    d=v.co-head_center
    # Leave the face opening at the forward (-Y) side exposed.
    if d.z<.85:
        v.co.x+=d.x*.16*h
        v.co.y+=max(0,d.y)*.36*h
        v.co.z+=max(0,d.z)*.16*h
        if d.y<-.14:
            v.co.x+=d.x*.12*h
            v.co.y+=.065*h

for o in list(bpy.data.objects):
 if o not in original and o!=g:bpy.data.objects.remove(o,do_unlink=True)
bpy.context.view_layer.update()
def tree(o):
 e=o.evaluated_get(bpy.context.evaluated_depsgraph_get());mesh=e.to_mesh();t=BVHTree.FromPolygons([e.matrix_world@v.co for v in mesh.vertices],[p.vertices[:] for p in mesh.polygons]);e.to_mesh_clear();return t
def collisions():
 t=tree(g);return {o.name:len(h) for o in skin if (h:=t.overlap(tree(o)))}
visible=[o for o in bpy.context.scene.objects if o.type=='MESH' and (o.name=='AvatarSkin00' or o.name.startswith('AvatarHair') or o.name=='AvatarFace')]
def visible_collisions():
 t=tree(g);return {o.name:len(h) for o in visible if (h:=t.overlap(tree(o)))}
# Search small local clearance adjustments without changing the character.
original_coords=[v.co.copy() for v in g.data.vertices]
affected=[]
for v in g.data.vertices:
 h=sum(w.weight for w in v.groups if g.vertex_groups[w.group].name=='head')
 d=v.co-head_center
 if h>.45 and d.z<.78: affected.append((v.index,h,d))
def apply_clearance(params):
 x,y,z,opening=params
 for idx,h,d in affected:
  v=g.data.vertices[idx];v.co=original_coords[idx]
  v.co.x+=d.x*x*h
  v.co.y+=max(0,d.y)*y*h
  v.co.z+=max(0,d.z)*z*h
  if d.y<-.14:v.co.y+=opening*h
 g.data.update();bpy.context.view_layer.update()
def score():
 hit=visible_collisions()
 return sum(hit.values())+5*hit.get('AvatarFace',0)
params=[0.,0.,0.,0.];best=score()
for step in (.18,.09,.045):
 for i in range(4):
  base=params.copy()
  for direction in (1,-1):
   trial=base.copy();trial[i]+=direction*step
   if i==3 and not -.1<=trial[i]<=.3:continue
   if i!=3 and not -.12<=trial[i]<=.65:continue
   apply_clearance(trial);value=score()
   if value<best:best=value;params=trial
  apply_clearance(params)
# Tighten the side silhouette only around the outer hood (not the ears).
for v in g.data.vertices:
 h=sum(w.weight for w in v.groups if g.vertex_groups[w.group].name=='head')
 d=v.co-head_center
 if h>.45 and abs(d.x)>.48 and -.30<d.z<.60:
  f=min(1,(abs(d.x)-.48)/.28)*min(1,(.60-d.z)/.16)
  v.co.x-=d.x*.07*f*h
g.data.update();bpy.context.view_layer.update()
# Bake smoothing/thickness, then reduce triangles. Test actual delivered geometry.
bpy.context.view_layer.objects.active=g
for name in ('Fabric surface smoothing','Fabric thickness'):
 bpy.ops.object.modifier_apply(modifier=name)
dec=g.modifiers.new('Mobile triangle budget','DECIMATE')
dec.ratio=.58
g.modifiers.move(len(g.modifiers)-1,0)
bpy.ops.object.modifier_apply(modifier=dec.name)
for v in g.data.vertices:
 weights=sorted([(w.group,w.weight) for w in v.groups if w.weight>0],key=lambda a:-a[1])[:4]
 total=sum(w for _,w in weights)
 for w in list(v.groups):g.vertex_groups[w.group].remove([v.index])
 for idx,w in weights:g.vertex_groups[idx].add([v.index],w/total,'REPLACE')
bpy.context.view_layer.update()
rest=collisions();visible_rest=visible_collisions();poses={};visible_poses={}
from mathutils import Quaternion
for label,angle in [('walk',.4),('run',.78),('sit',1.25),('crouch',.85)]:
 changed=[]
 for b in arm.pose.bones:
  if b.name.startswith(('thigh','shin','upper_arm','forearm')):
   changed.append((b,b.rotation_mode,b.rotation_quaternion.copy()));b.rotation_mode='QUATERNION';b.rotation_quaternion=Quaternion((1,0,0),angle*(.45 if b.name.startswith(('upper_arm','forearm')) else 1)*(1 if label in ('sit','crouch') or b.name.endswith('.L') else -1))
 bpy.context.view_layer.update();poses[label]=collisions();visible_poses[label]=visible_collisions()
 for b,mode,q in changed:b.rotation_quaternion=q;b.rotation_mode=mode
 bpy.context.view_layer.update()
report={'vertices':len(g.data.vertices),'triangles':sum(len(p.vertices)-2 for p in g.data.polygons),'uv_layers':len(g.data.uv_layers),'weighted_vertices':sum(bool(v.groups) for v in g.data.vertices),'rest':rest,'poses':poses,'visible_rest':visible_rest,'visible_poses':visible_poses,'clearance_params':params,'approved':False}
print(json.dumps(report));Path(out+'/report.json').write_text(json.dumps(report,indent=2))
# Replace the unsupported Unity shader with glTF-compatible material and original UV texture.
texture_path=Path(src).parent.parent/'Material'/'body.png'
if not texture_path.is_file():raise FileNotFoundError(texture_path)
tex=bpy.data.images.load(str(texture_path),check_existing=True)
tex.pack()
mat=bpy.data.materials.new('KipfelB_MatteFabric');mat.use_nodes=True
nodes=mat.node_tree.nodes;bsdf=nodes.get('Principled BSDF')
bsdf.inputs['Roughness'].default_value=.93
bsdf.inputs['Metallic'].default_value=0
bsdf.inputs['Specular IOR Level'].default_value=.22
im=nodes.new('ShaderNodeTexImage');im.image=tex
mat.node_tree.links.new(im.outputs['Color'],bsdf.inputs['Base Color'])
g.data.materials.clear();g.data.materials.append(mat)
for poly in g.data.polygons:poly.material_index=0;poly.use_smooth=True
# Private draft only, no publishing.
bpy.ops.object.select_all(action='DESELECT');g.select_set(True);arm.select_set(True);bpy.context.view_layer.objects.active=g
bpy.ops.export_scene.gltf(filepath=out+'/candidate.glb',use_selection=True,export_format='GLB')
