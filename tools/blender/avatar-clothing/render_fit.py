import bpy, sys, math
from mathutils import Vector
from pathlib import Path
a,b,out=sys.argv[sys.argv.index('--')+1:]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=a)
for o in bpy.context.scene.objects:
 if o.type=='MESH':
  if o.name.startswith(('AvatarTop','AvatarBottom')): o.hide_render=True
  if o.name.startswith('AvatarSkin'): o.color=(.85,.65,.53,1)
  elif o.name.startswith('AvatarHair'): o.color=(.05,.035,.03,1)
  elif o.name.startswith('AvatarShoes'): o.color=(.7,.65,.57,1)
  elif o.name=='AvatarFace': o.color=(.08,.06,.05,1)
old=set(bpy.data.objects)
bpy.ops.import_scene.gltf(filepath=b)
for o in set(bpy.data.objects)-old:
 if o.type=='MESH': o.color=(.75,.22,.24,1)
scene=bpy.context.scene
scene.render.engine='BLENDER_WORKBENCH'
scene.display.shading.light='STUDIO'
scene.display.shading.color_type='OBJECT'
scene.display.shading.show_shadows=True
scene.display.shading.show_cavity=True
scene.display.shading.cavity_type='BOTH'
scene.display.shading.background_type='WORLD'
scene.world=bpy.data.worlds.new("Inspection");scene.world.color=(.13,.13,.13)
scene.render.resolution_x=480;scene.render.resolution_y=640;scene.render.resolution_percentage=100
bpy.ops.object.camera_add()
cam=bpy.context.object;scene.camera=cam;cam.data.type='ORTHO';cam.data.ortho_scale=3.5
for name,loc in [('front',(0,-7,1.6)),('side',(7,0,1.6)),('back',(0,7,1.6))]:
 cam.location=loc;cam.rotation_euler=(Vector((0,0,1.53))-cam.location).to_track_quat('-Z','Y').to_euler()
 scene.render.filepath=out+'/'+name+'.png';bpy.ops.render.render(write_still=True)
