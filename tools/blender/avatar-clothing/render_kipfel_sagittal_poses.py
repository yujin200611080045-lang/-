import bpy,sys
from mathutils import Vector
a,b,out=sys.argv[sys.argv.index('--')+1:]
bpy.ops.wm.open_mainfile(filepath=a)
for o in bpy.context.scene.objects:
 if o.type=='MESH' and (o.name.startswith(('AvatarTop','AvatarBottom','AvatarShoes')) or (o.name.startswith('AvatarSkin') and o.name!='AvatarSkin00') or o.name.startswith('Icosphere')):o.hide_render=True
# Reproduce the app's alpha-tested ink treatment, for inspection only.
for mat in bpy.data.materials:
 if 'Ink' not in mat.name or not mat.use_nodes:continue
 nt=mat.node_tree; image=next((n for n in nt.nodes if n.type=='TEX_IMAGE'),None)
 emission=next((n for n in nt.nodes if n.type=='EMISSION'),None)
 if not emission:continue
 output=next(n for n in nt.nodes if n.type=='OUTPUT_MATERIAL')
 if image:
  mix=nt.nodes.new('ShaderNodeMixShader');trans=nt.nodes.new('ShaderNodeBsdfTransparent')
  mask=nt.nodes.new('ShaderNodeMath');mask.operation='GREATER_THAN';mask.inputs[1].default_value=.48
  nt.links.new(image.outputs['Alpha'],mask.inputs[0]);nt.links.new(mask.outputs[0],mix.inputs[0]);nt.links.new(trans.outputs[0],mix.inputs[1]);nt.links.new(emission.outputs[0],mix.inputs[2]);nt.links.new(mix.outputs[0],output.inputs['Surface'])
  if mat.name=='AvatarFaceInk':
   for l in list(emission.inputs['Color'].links):nt.links.remove(l)
   emission.inputs['Color'].default_value=(0,0,0,1)
 else:nt.links.new(emission.outputs[0],output.inputs['Surface'])
scene=bpy.context.scene;scene.render.engine='CYCLES';scene.cycles.samples=32;scene.cycles.use_denoising=False
scene.render.image_settings.file_format='PNG'
for loc,power,size in [((3,-5,7),800,5),((-4,-1,4),500,4),((0,5,5),500,3)]:
 bpy.ops.object.light_add(type='AREA',location=loc);lamp=bpy.context.object;lamp.data.energy=power;lamp.data.shape='DISK';lamp.data.size=size;lamp.rotation_euler=(Vector((0,0,1.8))-lamp.location).to_track_quat('-Z','Y').to_euler()
scene.display.shading.light='STUDIO';scene.display.shading.color_type='TEXTURE';scene.display.shading.show_cavity=True;scene.world=bpy.data.worlds.new('Inspection');scene.world.color=(.18,.18,.18);scene.render.resolution_x=480;scene.render.resolution_y=640;scene.render.resolution_percentage=100
bpy.ops.object.camera_add();cam=bpy.context.object;scene.camera=cam;cam.data.type='ORTHO';cam.data.ortho_scale=5.5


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
for label,legs in poses.items():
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
 cam.location=(5,-8,2.0);cam.rotation_euler=(Vector((0,0,1.75))-cam.location).to_track_quat('-Z','Y').to_euler()
 scene.render.filepath=out+'/'+label+'.png';bpy.ops.render.render(write_still=True)
