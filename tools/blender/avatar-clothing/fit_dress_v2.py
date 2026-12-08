"""Reproducible offline fitting trial. Output is a candidate, NOT approved apparel.
blender -b -t 2 --python fit_dress.py -- base.glb dress.glb candidate.glb report.json
"""
import bpy, sys, json, hashlib, math
from mathutils import Vector
from mathutils.kdtree import KDTree
from mathutils.bvhtree import BVHTree
from pathlib import Path
base, source, output, report = map(Path, sys.argv[sys.argv.index('--')+1:])
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(base.resolve()))
skin=[o for o in bpy.context.scene.objects if o.type=='MESH' and o.name.startswith('AvatarSkin')]
arm=next(o for o in bpy.context.scene.objects if o.type=='ARMATURE')
# Original body is left untouched. Use torso and legs as the dress weight donor.
donors=[o for o in skin if o.name in ('AvatarSkin04','AvatarSkin11','AvatarSkin12','AvatarSkin14','AvatarSkin15')]
samples=[]
for o in donors:
    for v in o.data.vertices:
        weights={o.vertex_groups[g.group].name:g.weight for g in v.groups if g.weight>0}
        if weights: samples.append((o.matrix_world@v.co,weights))
kd=KDTree(len(samples))
for i,(p,w) in enumerate(samples): kd.insert(p,i)
kd.balance()
old=set(bpy.data.objects)
bpy.ops.import_scene.gltf(filepath=str(source.resolve()))
garment=next(o for o in bpy.data.objects if o not in old and o.type=='MESH')
garment.name='DraftDress_Mint'
coords=[garment.matrix_world@v.co for v in garment.data.vertices]
lo=Vector([min(p[i] for p in coords) for i in range(3)])
hi=Vector([max(p[i] for p in coords) for i in range(3)])
# Keep native topology and UVs. Fit to original avatar units and center on torso.
garment.parent=None
from mathutils import Matrix
garment.matrix_world=Matrix.Identity(4)
bpy.context.view_layer.update()
from collections import defaultdict
bins=defaultdict(list)
for pos,_ in samples: bins[round(pos.z/.035)].append(pos)
for v,p in zip(garment.data.vertices,coords):
    t=(p.z-lo.z)/(hi.z-lo.z)
    # Fit the bodice and skirt separately; skirt hem is above the low hands.
    z=1.15+t*.83
    width= .68 if t<.45 else .87
    depth= .70 if t<.45 else 1.14
    v.co=Vector(((p.x-(lo.x+hi.x)/2)*width,(p.y-(lo.y+hi.y)/2)*depth-.035,z))
    # Expand the cross section only where the torso is present.
    if z>1.36:
        bucket=round(z/.035)
        near=[pos for i in (bucket-1,bucket,bucket+1) for pos in bins[i] if abs(pos.z-z)<.035]
        if near:
            center=Vector((0,-.035,z))
            ray=v.co-center
            if ray.length>.001:
                direction=ray.normalized()
                edge=max((pos-center).dot(direction) for pos in near)
                if edge>0 and ray.length<edge+.025: v.co=center+direction*(edge+.025)
    # Blend six neighboring body weights, normalized. Skirt needs further pose-specific refinement.
    weights={}
    for _,idx,d in kd.find_n(v.co,6):
        k=1/max(d,.005)**2
        for name,w in samples[idx][1].items(): weights[name]=weights.get(name,0)+w*k
    # The skirt is anchored at the pelvis, not divided along the leg seam.
    if t<.38:
        weights={'pelvis':1.0}
    chosen=sorted(weights.items(),key=lambda x:-x[1])[:4]
    total=sum(w for _,w in chosen)
    for name,w in chosen:
        group=garment.vertex_groups.get(name) or garment.vertex_groups.new(name=name)
        group.add([v.index],w/total,'REPLACE')
garment.parent=arm; garment.matrix_parent_inverse=arm.matrix_world.inverted()
mod=garment.modifiers.new('Original avatar skeleton','ARMATURE');mod.object=arm
bpy.context.view_layer.update()
# Count surface intersections against the original skin, both standing and leg swing.
def tree(o):
    deps=bpy.context.evaluated_depsgraph_get()
    evaluated=o.evaluated_get(deps); mesh=evaluated.to_mesh()
    points=[evaluated.matrix_world@v.co for v in mesh.vertices]
    polys=[p.vertices[:] for p in mesh.polygons]
    out=BVHTree.FromPolygons(points,polys);evaluated.to_mesh_clear();return out
def intersections():
    g=tree(garment)
    return {o.name:len(g.overlap(tree(o))) for o in skin if g.overlap(tree(o))}
rest=intersections()
poses={}
for label,angle in [('walk',.40),('run',.78),('sit',1.25),('crouch',.85)]:
    changed=[]
    for b in arm.pose.bones:
        if b.name.startswith(('thigh','shin')):
            changed.append((b,b.rotation_mode,b.rotation_quaternion.copy()))
            b.rotation_mode='QUATERNION'
            from mathutils import Quaternion
            b.rotation_quaternion=Quaternion((1,0,0),angle*(1 if label in ('sit','crouch') or b.name.endswith('.L') else -1))
    bpy.context.view_layer.update();poses[label]=intersections()
    for b,mode,q in changed: b.rotation_quaternion=q;b.rotation_mode=mode
    bpy.context.view_layer.update()
bpy.ops.object.select_all(action='DESELECT')
garment.select_set(True);arm.select_set(True)
bpy.context.view_layer.objects.active=garment
bpy.ops.export_scene.gltf(filepath=str(output.resolve()),use_selection=True,export_format='GLB')
data={'source_sha256':hashlib.sha256(source.read_bytes()).hexdigest(),'vertices':len(garment.data.vertices),'uv_layers':len(garment.data.uv_layers),'weighted_vertices':sum(bool(v.groups) for v in garment.data.vertices),'rest_intersections':rest,'pose_intersections':poses,'approved':not rest and not any(poses.values())}
report.write_text(json.dumps(data,indent=2))
print(json.dumps(data))
