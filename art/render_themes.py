"""Matching Pangea room themes. No characters, UI or live data are baked in.
Blender -b --python render_themes.py -- --source path/to/pangea-diorama-night.blend --output themes [--preview] [--theme day|factory|white|asian]
"""
import bpy, math, sys, json, hashlib
from pathlib import Path
from mathutils import Vector
from bpy_extras.object_utils import world_to_camera_view
ROOT=Path(__file__).resolve().parent
ARGS=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
def arg(name,default): return ARGS[ARGS.index(name)+1] if name in ARGS else default
SOURCE=Path(arg('--source', str(ROOT/'diorama/pangea-diorama-night.blend')))
OUT=Path(arg('--output',str(ROOT/'themes')));OUT.mkdir(parents=True,exist_ok=True)
PREVIEW='--preview' in ARGS
THEMES=[arg('--theme','day')] if '--theme' in ARGS else ['day','factory','white','asian']

def rgba(h):
    h=h.lstrip('#');rgb=[int(h[i:i+2],16)/255 for i in (0,2,4)]
    return tuple(v/12.92 if v<=.04045 else ((v+.055)/1.055)**2.4 for v in rgb)+(1,)

def paint(mat,color,rough=None,metal=None):
    m=bpy.data.materials.get(mat) if isinstance(mat,str) else mat
    if not m or not m.use_nodes:return
    bs=m.node_tree.nodes.get('Principled BSDF')
    if bs:
        bs.inputs['Base Color'].default_value=rgba(color)
        if rough is not None:bs.inputs['Roughness'].default_value=rough
        if metal is not None:bs.inputs['Metallic'].default_value=metal
    # The original authoring master links noise ramps into its base colors.
    for n in m.node_tree.nodes:
        if n.type=='VALTORGB':
            for i,e in enumerate(n.color_ramp.elements):
                fac=.78+.22*i/max(1,len(n.color_ramp.elements)-1)
                e.color=tuple(v*fac for v in rgba(color)[:3])+(1,)

def material(name,color,rough=.6,metal=0,noise=False,emission=0):
    m=bpy.data.materials.new(name);m.use_nodes=True
    bs=m.node_tree.nodes.get('Principled BSDF');bs.inputs['Base Color'].default_value=rgba(color)
    bs.inputs['Roughness'].default_value=rough;bs.inputs['Metallic'].default_value=metal
    if emission:bs.inputs['Emission Color'].default_value=rgba(color);bs.inputs['Emission Strength'].default_value=emission
    if noise:
        n=m.node_tree.nodes.new('ShaderNodeTexNoise');n.inputs['Scale'].default_value=65;n.inputs['Detail'].default_value=2
        bump=m.node_tree.nodes.new('ShaderNodeBump');bump.inputs['Strength'].default_value=.11;bump.inputs['Distance'].default_value=.008
        m.node_tree.links.new(n.outputs['Fac'],bump.inputs['Height']);m.node_tree.links.new(bump.outputs[0],bs.inputs['Normal'])
    return m

def box(name,loc,dim,mat,bevel=.018):
    dx,dy,dz=(v/2 for v in dim)
    verts=[(x,y,z) for x in (-dx,dx) for y in (-dy,dy) for z in (-dz,dz)]
    mesh=bpy.data.meshes.new(name);mesh.from_pydata(verts,[],[(2,6,4,0),(5,7,3,1),(4,5,1,0),(3,7,6,2),(1,3,2,0),(6,7,5,4)]);mesh.update()
    ob=bpy.data.objects.new(name,mesh);bpy.context.collection.objects.link(ob);ob.location=loc;ob.data.materials.append(mat)
    if bevel:
        m=ob.modifiers.new('Soft manufactured edges','BEVEL');m.width=bevel;m.segments=3
        ob.modifiers.new('Weighted normals','WEIGHTED_NORMAL')
    return ob

def point(px,py,dep=0):
    scale=1+dep/13.75;return ((px-550)/100*scale,dep,(100-py)/100*scale)

def rect(name,x,y,w,h,dep,thick,mat,bevel=.01):
    s=1+dep/13.75
    return box(name,point(x+w/2,y+h/2,dep),(w/100*s,thick,h/100*s),mat,bevel)

def cyl(name,loc,r,depth,mat,rotation=None):
    bpy.ops.mesh.primitive_cylinder_add(vertices=32,radius=r,depth=depth,location=loc)
    ob=bpy.context.object;ob.name=name;ob.data.materials.append(mat)
    if rotation:ob.rotation_euler=rotation
    b=ob.modifiers.new('Edge bevel','BEVEL');b.width=.008;b.segments=2
    for p in ob.data.polygons:p.use_smooth=True
    return ob

def area(name,loc,target,power,color,size):
    light=bpy.data.lights.new(name,'AREA');light.energy=power;light.color=color;light.shape='DISK';light.size=size
    ob=bpy.data.objects.new(name,light);bpy.context.collection.objects.link(ob);ob.location=loc;ob.rotation_euler=(Vector(target)-ob.location).to_track_quat('-Z','Y').to_euler()
    return ob

def replace_objects(prefix,mat):
    for o in bpy.context.scene.objects:
        if o.type=='MESH' and o.name.startswith(prefix):o.data.materials.clear();o.data.materials.append(mat)

def hide(prefixes):
    for o in bpy.context.scene.objects:
        if o.name.startswith(tuple(prefixes)):o.hide_render=True

def sky(color='#c2d5df',strength=.65):
    o=bpy.data.objects.get('Bounded city behind three windows')
    m=bpy.data.materials.new('Theme daylight outside');m.use_nodes=True;n=m.node_tree.nodes;n.clear();out=n.new('ShaderNodeOutputMaterial');e=n.new('ShaderNodeEmission');e.inputs[0].default_value=rgba(color);e.inputs[1].default_value=strength;m.node_tree.links.new(e.outputs[0],out.inputs[0]);o.data.materials.clear();o.data.materials.append(m)

def lighting(theme):
    scene=bpy.context.scene
    world=scene.world.node_tree.nodes.get('Background');world.inputs[0].default_value=(.57,.69,.83,1);world.inputs[1].default_value=.25
    for o in scene.objects:
        if o.type!='LIGHT':continue
        d=o.data
        if o.name.startswith('Moon through window'):
            d.energy={'day':650,'white':550,'factory':500,'asian':380}[theme];d.color=(1,.9,.73) if theme!='factory' else (.72,.85,1);d.size=.4
        elif o.name.startswith('Gentle camera fill'):
            d.energy={'day':300,'white':480,'factory':330,'asian':270}[theme];d.color=(.82,.91,1)
        elif o.name.startswith('Soft reflected warm fill'):
            d.energy={'day':130,'white':180,'factory':100,'asian':155}[theme];d.color=(1,.84,.65)
        elif o.name.startswith('Pendant light'):
            d.energy=30 if theme in ('day','white') else 55;d.color=(1,.82,.62) if theme!='factory' else (.8,.9,1)
        elif o.name.startswith('Task lamp pool'):d.energy=2.5
    scene.view_settings.exposure={'day':.25,'white':.35,'factory':.4,'asian':.35}[theme]

def day():
    sky('#b9d7e4')
    paint('Sage mineral plaster','#aaa99a');paint('Inset slate plaster','#8e9a94')
    paint('Warm oak / fine grain','#c6a472');paint('Dark stained oak','#746149')
    # Reveal the original layered city geometry, recolored for daylight.
    bpy.data.objects['Bounded city behind three windows'].hide_render=True
    for o in bpy.context.scene.objects:
        if o.name.startswith(('City tower','Roof parapet','Terrace ledge','Rooftop mechanical','Rooftop aerial','Distant sky')):o.hide_render=False
    for m in bpy.data.materials:
        if not m.use_nodes:continue
        if m.name.startswith('Facade'):
            tier=int(m.name.split()[1].split('-')[0]);color=['#a9bac4','#829ca9','#6e8794'][tier]
            paint(m,color)
            for n in m.node_tree.nodes:
                if n.type=='MIX_RGB':n.inputs[1].default_value=rgba(color)
            bs=m.node_tree.nodes.get('Principled BSDF')
            if bs:
                for l in list(bs.inputs['Emission Strength'].links):m.node_tree.links.remove(l)
                bs.inputs['Emission Strength'].default_value=.3
        elif m.name.startswith('Roof '):paint(m,'#8b9fa8')
        elif m.name=='Atmospheric exterior sky':
            paint(m,'#bdd8e4');bs=m.node_tree.nodes.get('Principled BSDF');bs.inputs['Emission Color'].default_value=rgba('#bdd8e4');bs.inputs['Emission Strength'].default_value=.7
    # Hold out the exterior everywhere except the three registered openings.
    # This keeps the cutaway alpha exact while using genuine layered city meshes.
    cut=bpy.data.materials.new('Exterior only through windows');cut.use_nodes=True
    nodes=cut.node_tree.nodes;nodes.clear();out=nodes.new('ShaderNodeOutputMaterial');hold=nodes.new('ShaderNodeHoldout');cut.node_tree.links.new(hold.outputs[0],out.inputs[0])
    for x,y,w,h in [(-5000,-5000,10000,5200),(-5000,440,10000,5000),(-5000,200,5170,240),(390,200,50,240),(660,200,50,240),(930,200,5000,240)]:
        ob=rect('Exterior alpha mask',x,y,w,h,4.3,.002,cut,0);ob.visible_shadow=False

def white():
    sky('#e5e9e9',.7)
    for name in ['Sage mineral plaster','Inset slate plaster']:paint(name,'#f1f0e9',rough=.75)
    paint('Warm oak / fine grain','#edece4',rough=.4);paint('Dark stained oak','#bdbeb6',rough=.5)
    paint('Brushed charcoal metal','#b5bdc1',rough=.3,metal=.25)
    paint('Aged brass','#c7bfa9',rough=.38,metal=.35)
    paint('Sage woven upholstery','#dedfd8');paint('Golden linen cushions','#eee6cf')
    paint('Ivory ceramic','#f3f0e8');paint('Warm white paper','#eeede7')
    tile=material('Warm white microcement','#e7e7df',rough=.6,noise=True)
    replace_objects('Ground floor plank',tile)
    hide(['Desk paper stack','Sofa loose cushion'])
    # A quiet narrow skylight line emphasizes the minimal architecture.
    lightmat=material('Minimal ceiling wash','#eef5f7',emission=1)
    box('Minimal ceiling strip',(0,1.85,.58),(9.5,.025,.025),lightmat,.004)

def factory():
    sky('#b1c3d0',.55)
    paint('Sage mineral plaster','#8e9697');paint('Inset slate plaster','#64767c')
    paint('Warm oak / fine grain','#596b70',rough=.4,metal=.45);paint('Dark stained oak','#35484f',rough=.4,metal=.35)
    paint('Brushed charcoal metal','#324951',rough=.32,metal=.65);paint('Aged brass','#c8a04c',rough=.32,metal=.6)
    paint('Sage woven upholstery','#475d62')
    concrete=material('Factory polished concrete','#8a9699',rough=.62,noise=True)
    hide(['Ground floor plank','Sofa','Coffee','Cabinet','Glazed planter','Planter rim','Plant stem','Broad wax leaf','Desk paper stack'])
    box('Factory seamless slab',(0,-.5,-5.055),(11.4,9.2,.11),concrete,.005)
    iron=material('Conveyor brushed steel','#778a91',rough=.3,metal=.68)
    dark=material('Conveyor charcoal rubber','#27373a',rough=.68)
    yellow=material('Workshop safety ochre','#e5b54d',rough=.62)
    carton=material('Recycled kraft cartons','#bc9464',rough=.9,noise=True)
    tape=material('Parcel paper seam','#ddbd86',rough=.8)
    # Low conveyor in the foreground leaves the three workstation anchors untouched.
    for x in [-2.45,2.45]:
        for y in [-2.25,-1.25]:box('Conveyor upright',(x,y,-4.7),(.075,.075,.6),iron,.012)
    for y in [-2.30,-1.20]:box('Conveyor side rail',(0,y,-4.36),(5.35,.09,.17),iron,.025)
    box('Conveyor rubber bed',(0,-1.75,-4.36),(5.15,1,.07),dark,.02)
    for x in [-2.45+i*.21 for i in range(24)]:
        cyl('Conveyor roller',(x,-1.75,-4.31),.035,.98,iron,(math.pi/2,0,0))
    for x,size in [(-1.55,.49),(.1,.64),(1.65,.42)]:
        box('Conveyor kraft parcel',(x,-1.75,-4.25+size/2),(size,.58,size),carton,.018)
        box('Parcel seam',(x,-1.75,-4.245+size),(.04,.58,.008),tape,.002)
    # Floor guides and storage are intentional workshop accents, not noisy clutter.
    for x in [-2.88,2.88]:box('Safety walking border',(x,-1.7,-4.993),(.055,2.05,.012),yellow,.001)
    for x in [-4.2,4.2]:
        box('Workshop cabinet',(x,-2.65,-4.45),(1.05,.7,1.1),iron,.035)
        for z in [-4.7,-4.35]:box('Cabinet recessed drawer',(x,-3.01,z),(.9,.015,.28),dark,.012)
        for z in [-4.7,-4.35]:box('Cabinet handle',(x,-3.04,z+.07),(.18,.04,.025),yellow,.006)
    # Overhead cable tray is well above activity/character positions.
    box('Overhead industrial beam',(0,1.75,.34),(10.6,.12,.22),iron,.015)
    for x in [-4.5,-3,-1.5,0,1.5,3,4.5]:box('Cable tray slot',(x,1.67,.34),(.6,.025,.045),dark,.003)

def asian():
    sky('#f1e8ce',.6)
    paint('Sage mineral plaster','#d5c7a6');paint('Inset slate plaster','#a4a991')
    paint('Warm oak / fine grain','#a9814f');paint('Dark stained oak','#5d4933')
    paint('Brushed charcoal metal','#514f42',rough=.48,metal=.2)
    paint('Sage woven upholstery','#9a9e85');paint('Golden linen cushions','#d0b78a')
    paint('Aged brass','#927344',rough=.5,metal=.35)
    wood=material('Shoji warm cedar','#957448',rough=.65,noise=True)
    paper=material('Shoji softly lit rice paper','#eee3c5',rough=.85,emission=.07)
    # Same three openings, now fitted with light-filtering shoji panels.
    for x in [170,440,710]:
        rect('Shoji rice paper',x,200,220,240,3.94,.018,paper,.004)
        for xx in [x+i*55 for i in range(5)]:rect('Shoji vertical cedar lattice',xx-1.3,200,2.6,240,3.76,.045,wood,.002)
        for yy in [200+i*40 for i in range(7)]:rect('Shoji horizontal cedar lattice',x,yy-1,220,2,3.75,.045,wood,.002)
    hide(['Brushed dome pendant','Pendant warm underside'])
    lamp=material('Pleated ivory paper lantern','#f7e6bd',rough=.9,emission=.17)
    rib=material('Lantern bamboo ribs','#c1a572',rough=.78)
    for px in [270,550,830]:
        center=Vector(point(px,87,.65))
        bpy.ops.mesh.primitive_uv_sphere_add(segments=32,ring_count=20,location=center)
        ob=bpy.context.object;ob.name='Soft paper lantern';ob.scale=(.27,.27,.28);ob.data.materials.append(lamp)
        for p in ob.data.polygons:p.use_smooth=True
        for k in [-.2,-.13,-.06,.01,.08,.15,.22]:
            radius=.27*math.sqrt(max(.05,1-(k/.28)**2))
            bpy.ops.mesh.primitive_torus_add(major_radius=radius,minor_radius=.0035,major_segments=32,minor_segments=6,location=center+Vector((0,0,k)))
            ob=bpy.context.object;ob.name='Paper lantern fine rib';ob.data.materials.append(rib)
    tatami=material('Tatami woven rush','#b7b48b',rough=.92,noise=True)
    border=material('Tatami muted woven border','#575f49',rough=.9)
    for x in [-1.2,1.2]:
        box('Foreground tatami mat',(x,-2.65,-4.988),(2.35,1.28,.025),tatami,.009)
        for xx in [x-1.17,x+1.17]:box('Tatami edge',(xx,-2.65,-4.97),(.04,1.28,.012),border,.002)

receipts=[]
for theme in THEMES:
    bpy.ops.wm.open_mainfile(filepath=str(SOURCE))
    scene=bpy.context.scene
    camera_before=(tuple(scene.camera.location),tuple(scene.camera.rotation_euler),scene.camera.data.lens,scene.camera.data.shift_y)
    lighting(theme);globals()[theme]()
    assert camera_before==(tuple(scene.camera.location),tuple(scene.camera.rotation_euler),scene.camera.data.lens,scene.camera.data.shift_y)
    desks=[o for o in scene.objects if 'oak tabletop' in o.name]
    assert len(desks)==3
    checks=[]
    bpy.context.view_layer.update()
    for x in [270,550,830]:
        uv=world_to_camera_view(scene,scene.camera,Vector(point(x,600)))
        actual=[uv.x*1100,(1-uv.y)*650];expected=[550+(x-550)*.57,407]
        error=max(abs(a-b) for a,b in zip(actual,expected));assert error<.01
        checks.append({'deskOrigin':x,'projection':actual,'maxError':error})
    scene.render.engine='CYCLES';scene.cycles.device='CPU';scene.cycles.samples=10 if PREVIEW else 32
    scene.cycles.use_denoising=True;scene.cycles.use_adaptive_sampling=True;scene.cycles.adaptive_threshold=.05
    scene.render.threads_mode='FIXED';scene.render.threads=4
    scene.render.resolution_x=1100 if PREVIEW else 2200;scene.render.resolution_y=650 if PREVIEW else 1300
    scene.render.resolution_percentage=100;scene.render.image_settings.color_mode='RGBA';scene.render.film_transparent=True
    stem='pangea-diorama-'+theme+('-preview' if PREVIEW else '')
    scene.render.filepath=str(OUT/(stem+'.png'))
    if not PREVIEW:bpy.ops.wm.save_as_mainfile(filepath=str(OUT/(stem+'.blend')),compress=True)
    print('THEME_RENDER_START '+theme,flush=True)
    bpy.ops.render.render(write_still=True)
    receipt={'theme':theme,'source':str(SOURCE.name),'blender':bpy.app.version_string,'logicalSize':[1100,650],'renderSize':[scene.render.resolution_x,scene.render.resolution_y],'preview':PREVIEW,'desks':3,'levels':1,'projectionChecks':checks,'cameraUnchanged':True,'image':stem+'.png','nativeScene':None if PREVIEW else stem+'.blend'}
    (OUT/(stem+'.json')).write_text(json.dumps(receipt,indent=2)+'\n');receipts.append(receipt)
    print('THEME_RENDER_COMPLETE '+json.dumps(receipt),flush=True)
(OUT/('preview-manifest.json' if PREVIEW else 'theme-manifest.json')).write_text(json.dumps(receipts,indent=2)+'\n')
