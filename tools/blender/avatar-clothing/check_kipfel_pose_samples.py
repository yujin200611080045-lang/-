import bpy,sys,json
from mathutils import Vector
from mathutils.bvhtree import BVHTree
source,out=sys.argv[sys.argv.index('--')+1:]
bpy.ops.wm.open_mainfile(filepath=source)
scene=bpy.context.scene
from mathutils import Quaternion
from math import radians
arms=[o for o in scene.objects if o.type=='ARMATURE']
# World sagittal axis expressed in each bone's rest frame; mirrored bone rolls cannot reverse flexion.
poses={
 'stand':((0,0,0),(0,0,0)),
 'walk':((-28,12,5),(23,38,-15)),
 'run':((-52,25,10),(30,95,-35)),
 'sit':((-85,90,0),(-85,90,0)),
 'crouch':((-65,110,-30),(-65,110,-30)),
}

g=next(o for o in scene.objects if o.type=='MESH' and o.name.startswith('KipfelB_FitDraft'))
targets=[o for o in scene.objects if o.type=='MESH' and (o.name.startswith(('AvatarHair','AvatarSkin')) or o.name=='AvatarFace')]
def tree(o):
 e=o.evaluated_get(bpy.context.evaluated_depsgraph_get());m=e.to_mesh();t=BVHTree.FromPolygons([e.matrix_world@v.co for v in m.vertices],[p.vertices[:] for p in m.polygons]);e.to_mesh_clear();return t
results={}
for label,goal in poses.items():
 for step in range(5):
  legs=[[angle*step/4 for angle in side] for side in goal]
  for arm in arms:
   for bone in arm.pose.bones:
    bone.rotation_mode='QUATERNION';bone.rotation_quaternion=Quaternion()
   for side,angles in zip(('L','R'),legs):
    settings=dict(zip(('thigh','shin','foot'),angles))
    settings.update(upper_arm=-angles[0]*.45,forearm=-20 if label in ('walk','run') else 0)
    for name,angle in settings.items():
     bone=arm.pose.bones[name+'.'+side]
     axis=(arm.matrix_world @ bone.bone.matrix_local).to_3x3().inverted() @ Vector((1,0,0))
     bone.rotation_quaternion=Quaternion(axis.normalized(),radians(angle))
  bpy.context.view_layer.update()

  t=tree(g)
  results[label+str(step)]= {o.name:len(t.overlap(tree(o))) for o in targets}
with open(out,'w') as f:json.dump(dict(approved=False,scope='25 independently sampled synthetic poses, not runtime animation',samples=results),f,indent=2)
