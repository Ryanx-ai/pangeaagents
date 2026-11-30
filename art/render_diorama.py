"""P3 frontal cutaway: reuse approved native office geometry without monitor UI.
Run Blender -b renders/pangea-office-night.blend -t4 --python render_diorama.py -- --preview
Original scene is read only; output scene is saved separately for provenance.
"""
import bpy, sys, json
from mathutils import Vector
from pathlib import Path
from bpy_extras.object_utils import world_to_camera_view

root=Path(__file__).resolve().parent
out=root/'diorama';out.mkdir(exist_ok=True)
preview='--preview' in sys.argv
scene=bpy.context.scene
for o in scene.objects:
    if o.name.startswith(('City tower','Roof parapet','Terrace ledge','Rooftop mechanical','Rooftop aerial','Distant sky','Moon','Bounded interior atmosphere')):
        o.hide_render=True

# A bounded city view lives behind the room's windows, not across the alpha canvas.
mesh=bpy.data.meshes.new('Bounded window city view')
mesh.from_pydata([(-5.7,4.25,-5.05),(5.7,4.25,-5.05),(5.7,4.25,.71),(-5.7,4.25,.71)],[],[(0,1,2,3)]);mesh.update()
uv=mesh.uv_layers.new(name='Window image UV')
for loop,co in zip(uv.data,[(0,0),(1,0),(1,1),(0,1)]):loop.uv=co
obj=bpy.data.objects.new('Bounded city behind three windows',mesh);scene.collection.objects.link(obj)
mat=bpy.data.materials.new('Soft modern city window plate');mat.use_nodes=True
nodes=mat.node_tree.nodes;nodes.clear();output=nodes.new('ShaderNodeOutputMaterial');emission=nodes.new('ShaderNodeEmission');emission.inputs['Strength'].default_value=.7
texture=nodes.new('ShaderNodeTexImage');texture.image=bpy.data.images.load(str(root.parent/'public/brand/clean-city-night-v3.webp'));texture.image.pack()
mat.node_tree.links.new(texture.outputs['Color'],emission.inputs['Color']);mat.node_tree.links.new(emission.outputs[0],output.inputs['Surface']);mesh.materials.append(mat)

camera=scene.camera
camera.data.lens=45*.57
camera.data.shift_y=(122-325)/1100
scene.render.resolution_x=1100 if preview else 2200
scene.render.resolution_y=650 if preview else 1300
scene.render.resolution_percentage=100
scene.render.film_transparent=True
scene.render.image_settings.color_mode='RGBA'
scene.render.image_settings.file_format='PNG'
scene.cycles.samples=12 if preview else 32
scene.cycles.use_denoising=True
scene.cycles.use_adaptive_sampling=True
scene.cycles.adaptive_threshold=.045
scene.view_settings.exposure=.85
scene.render.filepath=str(out/('pangea-diorama-preview.png' if preview else 'pangea-diorama-night.png'))
bpy.context.view_layer.update()
def point(px,py,depth=0):
    scale=1+depth/13.75
    return ((px-550)/100*scale,depth,(100-py)/100*scale)
positions=[]
for x in [190,270,550,830,910]:
    v=world_to_camera_view(scene,camera,Vector(point(x,600)))
    actual=[v.x*1100,(1-v.y)*650]
    expected=[550+(x-550)*.57,407]
    assert max(abs(a-b) for a,b in zip(actual,expected))<.01,(actual,expected)
    positions.append({'original':[x,600],'position':actual})
manifest={'kind':'native Blender frontal cutaway, transparent plate','logicalSize':[1100,650],'renderSize':[scene.render.resolution_x,scene.render.resolution_y],'levels':1,'desks':3,'feetY':407,'seats':[390.4,550,709.6],'walkingBounds':[344.8,755.2],'spriteScale':.57,'projectionChecks':positions,'source':'renders/pangea-office-night.blend','preview':preview}
(out/('preview-manifest.json' if preview else 'render-manifest.json')).write_text(json.dumps(manifest,indent=2))
if not preview:
    bpy.ops.wm.save_as_mainfile(filepath=str(out/'pangea-diorama-night.blend'),compress=True)
bpy.ops.render.render(write_still=True)
print('PANGEA_DIORAMA_COMPLETE '+json.dumps(manifest))
