"""Private fit preview: only mask intersecting hair faces behind the hood opening."""
import bpy,sys,json
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from pathlib import Path
base,garment,out=sys.argv[sys.argv.index('--')+1:]
bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.gltf(filepath=base)
hair=[o for o in bpy.context.scene.objects if o.type=='MESH' and o.name.startswith('AvatarHair')]
skin=next(o for o in bpy.context.scene.objects if o.name=='AvatarSkin00')
face=next(o for o in bpy.context.scene.objects if o.name=='AvatarFace')
old=set(bpy.data.objects);bpy.ops.import_scene.gltf(filepath=garment)
g=next(o for o in bpy.data.objects if o not in old and o.type=='MESH' and o.name.startswith('KipfelB_FitDraft'))
def tree(o):
 e=o.evaluated_get(bpy.context.evaluated_depsgraph_get());m=e.to_mesh()
 v=[e.matrix_world@v.co for v in m.vertices];p=[p.vertices[:] for p in m.polygons];t=BVHTree.FromPolygons(v,p);e.to_mesh_clear();return t
gt=tree(g);report={}
for o in hair:
 hits=gt.overlap(tree(o));indices=set(b for a,b in hits)
 eligible=[]
 for p in o.data.polygons:
  i=p.index;c=o.matrix_world@p.center
  # Preserve all forward fringe and facial silhouette. Restrict to lower side/nape hair.
  if o.name=='AvatarHair1' or (o.name in ('AvatarHair2','AvatarHair3') and c.y>-.19 and c.z<2.73) or (o.name=='AvatarHair4' and c.y>-.12):eligible.append(i)
 report[o.name]={'intersecting_faces':len(indices),'mask_faces':sorted(eligible),'remaining_intersecting_faces':len(indices-set(eligible))}
 print(o.name,report[o.name]['intersecting_faces'],len(eligible))
# Keep original mesh objects unchanged; preview copies and per-outfit face masks only.
Path(out+'/hair-mask.json').write_text(json.dumps(report,indent=2))
print('skin and face overlap pairs',len(gt.overlap(tree(skin))),len(gt.overlap(tree(face))))
for o in hair:
 indices=set(report[o.name]['mask_faces'])
 if not indices:continue
 import bmesh
 o.data=o.data.copy();bm=bmesh.new();bm.from_mesh(o.data);bm.faces.ensure_lookup_table()
 bmesh.ops.delete(bm,geom=[bm.faces[i] for i in sorted(indices)],context='FACES_ONLY');bm.to_mesh(o.data);bm.free()
bpy.context.view_layer.update()
def stats():
 t=tree(g)
 return {o.name:len(t.overlap(tree(o))) for o in [skin,face,*hair]}
after={'standing':stats()}
from mathutils import Quaternion
arms=[o for o in bpy.context.scene.objects if o.type=='ARMATURE']
for label,angle in [('walk',.4),('run',.78),('sit',1.25),('crouch',.85)]:
 changed=[]
 for arm in arms:
  for b in arm.pose.bones:
   if b.name.startswith(('thigh','shin','upper_arm','forearm')):
    changed.append((b,b.rotation_mode,b.rotation_quaternion.copy()));b.rotation_mode='QUATERNION'
    b.rotation_quaternion=Quaternion((1,0,0),angle*(.45 if b.name.startswith(('upper_arm','forearm')) else 1)*(1 if label in ('sit','crouch') or b.name.endswith('.L') else -1))
 bpy.context.view_layer.update();after[label]=stats()
 for b,mode,q in changed:b.rotation_quaternion=q;b.rotation_mode=mode
 bpy.context.view_layer.update()
Path(out+'/masked-pose-report.json').write_text(json.dumps(after,indent=2))
bpy.ops.wm.save_as_mainfile(filepath=out+'/private-preview.blend')
