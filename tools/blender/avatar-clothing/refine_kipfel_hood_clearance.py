"""Private hood fit refinement. Keep original body and hair intact; use preview copy."""
import bpy,sys,json
from mathutils import Vector,Quaternion
from mathutils.bvhtree import BVHTree
from pathlib import Path
source,out=sys.argv[sys.argv.index('--')+1:]
bpy.ops.wm.open_mainfile(filepath=source)
g=next(o for o in bpy.context.scene.objects if o.type=='MESH' and o.name.startswith('KipfelB_FitDraft'))
head=bpy.data.objects['AvatarSkin00'];face=bpy.data.objects['AvatarFace']
hair=[o for o in bpy.context.scene.objects if o.type=='MESH' and o.name.startswith('AvatarHair')]
targets=[head,face,*hair]
def tree(o):
 e=o.evaluated_get(bpy.context.evaluated_depsgraph_get());m=e.to_mesh();t=BVHTree.FromPolygons([e.matrix_world@v.co for v in m.vertices],[p.vertices[:] for p in m.polygons]);e.to_mesh_clear();return t
def hits():
 t=tree(g);return {o.name:t.overlap(tree(o)) for o in targets}
def score(h):return sum(len(v) for v in h.values())+6*len(h[face.name])
def counts(h):return {k:len(v) for k,v in h.items()}
initial=hits();best=score(initial);history=[best]
center=Vector((0,.015,2.53));inv=g.matrix_world.inverted()
adj=[set() for v in g.data.vertices]
for e in g.data.edges:
 a,b=e.vertices;adj[a].add(b);adj[b].add(a)
for iteration in range(12):
 h=hits();indices=set(a for pairs in h.values() for a,b in pairs)
 seeds=set(v for i in indices for v in g.data.polygons[i].vertices)
 expanded=set(seeds)
 for i in seeds:expanded.update(adj[i])
 old={i:g.data.vertices[i].co.copy() for i in expanded}
 accepted=False
 for step in (.035,.018,.009):
  for i in expanded:
   v=g.data.vertices[i];p=g.matrix_world@old[i];d=p-center
   if p.z<1.90 or p.z>3.18:continue
   # Face opening never moved toward the face; expand side/nape surfaces.
   if d.y<-.25 and abs(d.x)<.40:continue
   weight=1 if i in seeds else .45
   if d.length>1e-5:v.co=inv@(p+d.normalized()*step*weight)
  g.data.update();bpy.context.view_layer.update()
  result=hits();n=score(result)
  if n<best and not result[face.name]:
   best=n;history.append(n);accepted=True;break
  for i,p in old.items():g.data.vertices[i].co=p
  g.data.update();bpy.context.view_layer.update()
 if not accepted:break
rest=hits();data={'initial':counts(initial),'standing':counts(rest),'objective_history':history,'poses':{},'approved':False}
arms=[o for o in bpy.context.scene.objects if o.type=='ARMATURE']
for label,angle in [('walk',.4),('run',.78),('sit',1.25),('crouch',.85)]:
 changed=[]
 for arm in arms:
  for b in arm.pose.bones:
   if b.name.startswith(('thigh','shin','upper_arm','forearm')):
    changed.append((b,b.rotation_mode,b.rotation_quaternion.copy()));b.rotation_mode='QUATERNION';b.rotation_quaternion=Quaternion((1,0,0),angle*(.45 if b.name.startswith(('upper_arm','forearm')) else 1)*(1 if label in ('sit','crouch') or b.name.endswith('.L') else -1))
 bpy.context.view_layer.update();data['poses'][label]=counts(hits())
 for b,mode,q in changed:b.rotation_quaternion=q;b.rotation_mode=mode
 bpy.context.view_layer.update()
Path(out+'/clearance-report.json').write_text(json.dumps(data,indent=2))
print(json.dumps(data));bpy.ops.wm.save_as_mainfile(filepath=out+'/private-preview.blend')
