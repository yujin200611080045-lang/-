import bpy, pathlib, sys
folder=pathlib.Path(sys.argv[-1]).resolve()
for name in ['CommonTree_3','CommonTree_5','Pine_5','TwistedTree_2','DeadTree_1','Bush_Common','Bush_Common_Flowers','Mushroom_Laetiporus']:
 bpy.ops.wm.read_factory_settings(use_empty=True)
 bpy.ops.import_scene.gltf(filepath=str(folder/(name+'.gltf')))
 for obj in [x for x in bpy.context.scene.objects if x.type=='MESH']:
  bpy.context.view_layer.objects.active=obj
  bpy.ops.object.select_all(action='DESELECT');obj.select_set(True)
  bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.mesh.separate(type='MATERIAL');bpy.ops.object.mode_set(mode='OBJECT')
 for obj in [x for x in bpy.context.scene.objects if x.type=='MESH']:
  bpy.context.view_layer.objects.active=obj
  if len(obj.data.polygons)<80:continue
  mat=obj.data.materials[0].name if obj.data.materials else ''
  mod=obj.modifiers.new('Mobile source mesh reduction','DECIMATE')
  mod.ratio=.35 if ('Leaves' in mat or 'Pine' in mat) else .18
  bpy.ops.object.modifier_apply(modifier=mod.name)
 bpy.ops.export_scene.gltf(filepath=str(folder/(name+'_lod.gltf')),export_format='GLTF_SEPARATE',export_keep_originals=True,export_image_format='AUTO')
 print('LOD OK',name,flush=True)
