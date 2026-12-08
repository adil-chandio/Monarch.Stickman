"""The_Photograph — v6 '3D pilot' hero shot (headless Blender).

10 s @ 24 fps, 9:16, Cycles CPU, OIDN. The whole shot is ONE continuous
extreme close-up of the photograph on the table: window shaft moves,
dust drifts, tea steams at frame-left, camera breathes in slowly.
Build:  cd video_anim && LD_LIBRARY_PATH=/tmp/stublibs /tmp/venv/bin/python pilot_blender.py
Frames → pilot_render/frame_####.png ;  ffmpeg encodes to The_Photograph_3D_pilot_10s.mp4
"""
import bpy, math, os, sys
import numpy as np

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "pilot_render")
os.makedirs(OUT, exist_ok=True)
DIAG = "--diag" in sys.argv
PILOT5 = "--pilot5" in sys.argv
if DIAG:
    W, H = 384, 683
    FRAMES = 240
elif PILOT5:
    W, H = 480, 854
    FRAMES = 120
else:
    W, H = 720, 1280
    FRAMES = 240
FPS = 24
STILLS_ONLY = "--stills" in sys.argv

# ---------- clean scene
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.fps = FPS
scene.render.resolution_x, scene.render.resolution_y = W, H
scene.frame_start, scene.frame_end = 1, FRAMES

# ---------- materials & small helpers
def solid(name, rgb, rough=0.6, metallic=0.0, spec=0.5):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    bsdf = m.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = (*rgb, 1.0)
    bsdf.inputs["Roughness"].default_value = rough
    bsdf.inputs["Metallic"].default_value = metallic
    try: bsdf.inputs["Specular IOR Level"].default_value = spec
    except KeyError: pass
    return m

def emission(name, rgb, strength):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    em = nt.nodes.new("ShaderNodeEmission")
    em.inputs["Color"].default_value = (*rgb, 1.0)
    em.inputs["Strength"].default_value = strength
    nt.links.new(em.outputs["Emission"], out.inputs["Surface"])
    return m

TMPTEX = os.path.join(OUT, "_tex")
os.makedirs(TMPTEX, exist_ok=True)
def image_from_numpy(name, arr):
    """Upload a numpy RGB(A) image via a PNG roundtrip — proven reliable in Cycles."""
    arr = arr.astype(np.float32) / 255.0
    h, w, ch = arr.shape
    if ch == 3:
        rgba = np.concatenate([arr, np.ones((h, w, 1), np.float32)], axis=2)
    else:
        rgba = arr
    path = os.path.join(TMPTEX, name + ".png")
    img = bpy.data.images.new(name + "_tmp", w, h, alpha=(ch == 4))
    img.pixels = rgba[::-1].reshape(-1).tolist()
    img.filepath_raw = path
    img.file_format = 'PNG'
    img.save()
    bpy.data.images.remove(img)
    img = bpy.data.images.load(path)
    img.colorspace_settings.name = "sRGB"
    img.name = name
    return img

rng = np.random.default_rng(20261208)

# ---------- the photograph's beach scene (procedural pixels)
pw, ph = 640, 480
rows = np.linspace(0, 1, ph)[:, None] * np.ones((1, pw))
top = np.array([138, 165, 186]); haze = np.array([198, 186, 158])
grad = np.clip(rows / 0.55, 0, 1)[..., None]
beach = top[None, None, :] * (1 - grad) + haze[None, None, :] * grad
beach = np.broadcast_to(beach.astype(float), (ph, pw, 3)).copy()
# sun disc, upper-right
sy, sx = 0.30 * ph, 0.63 * pw
ry, rx = np.mgrid[0:ph, 0:pw]
sun = np.exp(-(((rx - sx) ** 2 + (ry - sy) ** 2) / (2 * 26.0 ** 2)))
beach += (sun[..., None] * np.array([92, 84, 62])[None, None, :])
# sea band + sand
sea = (rows > 0.52) & (rows <= 0.63)
beach[sea] = np.array([176, 156, 124])
sand_rows = np.clip((rows - 0.63) / 0.37, 0, 1)[..., None]
beach = np.where((rows > 0.63)[..., None],
                 np.array([150, 135, 105])[None, None, :] * (1 - sand_rows * 0.35) +
                 np.array([96, 82, 64])[None, None, :] * sand_rows * 0.35, beach)
# two small figures on the wet sand
def figure(cx, cy_base, hgt, wid, col):
    for yy in range(ph):
        t = 1 - (yy - (cy_base - hgt)) / hgt
        if t <= 0 or t > 1: continue
        half = wid * 0.5 * (0.55 + 0.45 * t)
        x0, x1 = int(cx - half), int(cx + half)
        beach[yy, max(0, x0):min(pw, x1)] = col
    yr = int(cy_base - hgt - int(hgt * 0.16))
    for yy in range(max(0, yr - int(wid * 0.42)), min(ph, yr + int(wid * 0.42))):
        for xx in range(max(0, int(cx - wid * 0.42)), min(pw, int(cx + wid * 0.42))):
            if (xx - cx) ** 2 + (yy - yr) ** 2 <= (wid * 0.42) ** 2:
                beach[yy, xx] = col
figure(0.38 * pw, 0.70 * ph, 46, 15, np.array([74, 68, 56]))
figure(0.54 * pw, 0.70 * ph, 40, 14, np.array([74, 68, 56]))
beach += rng.normal(0, 5, beach.shape)
beach = np.clip(beach, 0, 255)
photo_img = image_from_numpy("beach_photo", beach)

# god-ray alpha gradient (linear + soft core)
gw, gh = 256, 512
ar = np.linspace(0, 1, gw)[None, :] * np.ones((gh, 1))
ay = np.linspace(0, 1, gh)[:, None] * np.ones((1, gw))
alpha = np.exp(-((ar - 0.32) ** 2) / 0.045) * (1 - ay * 0.55)
ray_img_data = np.clip(alpha * 255, 0, 255).astype(np.uint8)
ray_rgba = np.stack([np.full_like(ray_img_data, 255), ray_img_data,
                     np.full_like(ray_img_data, 220), ray_img_data], axis=-1)
ray_img = image_from_numpy("ray_tex", ray_rgba)

# steam streak
sw, sh = 128, 256
sy_x = np.linspace(0, 1, sw)[None, :] * np.ones((sh, 1))
sy_y = np.linspace(0, 1, sh)[:, None] * np.ones((1, sw))
steam = np.exp(-((sy_x - 0.5) ** 2) / 0.030) * np.clip(1.15 - sy_y, 0, 1) * (0.55 + 0.45 * np.sin(sy_y * 9 + 0.8))
steam_rgba = np.stack([np.full(steam.shape, 255), np.full(steam.shape, 255),
                       np.full(steam.shape, 255), np.clip(steam * 255, 0, 255)], axis=-1).astype(np.uint8)
steam_img = image_from_numpy("steam_tex", steam_rgba)

# ---------- geometry
def add_box(name, size, loc, rot=(0, 0, 0), mat=None):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc, rotation=rot)
    o = bpy.context.active_object
    o.name = name
    o.scale = (size[0] / 2, size[1] / 2, size[2] / 2)
    if mat: o.data.materials.append(mat)
    return o

def add_plane(name, size, loc, rot, mat):
    bpy.ops.mesh.primitive_plane_add(size=1, location=loc, rotation=rot)
    o = bpy.context.active_object
    o.name = name
    o.scale = (size[0], size[1], 1)
    o.data.materials.append(mat)
    return o

walnut = solid("walnut", (0.085, 0.052, 0.032), rough=0.48)
# subtle grain: stretch noise into roughness
rngm = walnut.node_tree.nodes["Principled BSDF"]
noise = walnut.node_tree.nodes.new("ShaderNodeTexNoise")
noise.inputs["Scale"].default_value = 34.0
noise.inputs["Detail"].default_value = 2.0
walnut.node_tree.links.new(noise.outputs["Fac"], rngm.inputs["Roughness"])

cream = solid("matboard", (0.93, 0.89, 0.80), rough=0.75)
black_board = solid("backing", (0.79, 0.74, 0.63), rough=0.8)
wall_m = solid("wall", (0.045, 0.052, 0.052), rough=0.9)
ceramic = solid("ceramic", (0.96, 0.95, 0.93), rough=0.22, spec=0.7)
dust_m = emission("dust", (1.0, 0.97, 0.88), 3.6)

# table slab + back wall
add_box("table", (2.4, 1.5, 0.07), (0, 0.25, -0.036), mat=walnut)
add_plane("wall", (6.0, 3.0), (0, 1.55, 1.15), (math.radians(90), 0, 0), wall_m)
# dim framed landscape on the wall — depth + home story
frame_m = solid("frame_wood", (0.35, 0.28, 0.16), rough=0.38, metallic=0.55)
canvas_m = solid("canvas_deep", (0.09, 0.13, 0.14), rough=0.85)
bpy.ops.mesh.primitive_cube_add(size=1, location=(0.185, 1.50, 0.72), rotation=(math.radians(90), 0, math.radians(-4)))
_f = bpy.context.active_object; _f.name = "wall_frame"; _f.scale = (0.055, 0.070, 0.004); _f.data.materials.append(frame_m)
add_plane("wall_canvas", (0.043, 0.058), (0.185, 1.496, 0.72), (math.radians(90), 0, math.radians(-4)), canvas_m)

# photograph: backing, matboard, image plane
rot_z = math.radians(-5)
bx, by, bz = 0.132, 0.097, 0.0021
add_box("photo_back", (bx, by, bz), (0, 0, bz / 2), (0, 0, rot_z), black_board)
add_box("photo_mat", (bx - 0.010, by - 0.010, bz * 0.7), (0, 0, bz + bz * 0.35), (0, 0, rot_z), cream)
img_mat = bpy.data.materials.new("photo_print")
img_mat.use_nodes = True
nt2 = img_mat.node_tree
if "--diagphoto" in sys.argv:
    nt2.nodes.clear()
    _out = nt2.nodes.new("ShaderNodeOutputMaterial")
    _em = nt2.nodes.new("ShaderNodeEmission")
    if "--redphoto" in sys.argv:
        _em.inputs["Color"].default_value = (1.0, 0.0, 0.0, 1.0)
    else:
        _tex = nt2.nodes.new("ShaderNodeTexImage")
        _tex.image = photo_img
        nt2.links.new(_tex.outputs["Color"], _em.inputs["Color"])
    _em.inputs["Strength"].default_value = 1.0
    nt2.links.new(_em.outputs["Emission"], _out.inputs["Surface"])
else:
    bsdf = nt2.nodes["Principled BSDF"]
    bsdf.inputs["Roughness"].default_value = 0.30
    tex = nt2.nodes.new("ShaderNodeTexImage")
    tex.image = photo_img
    nt2.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
add_plane("photo_img", (bx - 0.020, by - 0.020), (0, 0, bz + bz * 0.72), (0, 0, rot_z), img_mat)

# teacup at left frame edge (out of focus)
bpy.ops.mesh.primitive_cylinder_add(vertices=48, radius=0.027, depth=0.044, location=(-0.052, -0.030, 0.022))
cup = bpy.context.active_object
cup.name = "teacup"
cup.data.materials.append(ceramic)
bpy.ops.mesh.primitive_torus_add(major_radius=0.020, minor_radius=0.005, major_segments=32, minor_segments=10,
                                 location=(-0.079, -0.030, 0.024), rotation=(math.radians(90), 0, 0))
handle = bpy.context.active_object
handle.name = "cup_handle"
handle.data.materials.append(ceramic)

# fake god-ray plane (warm, angled from upper-left)
ray_mat = bpy.data.materials.new("godray")
ray_mat.use_nodes = True
nt = ray_mat.node_tree
nt.nodes.clear()
out = nt.nodes.new("ShaderNodeOutputMaterial")
mix = nt.nodes.new("ShaderNodeMixShader")
texn = nt.nodes.new("ShaderNodeTexImage"); texn.image = ray_img
transp = nt.nodes.new("ShaderNodeBsdfTransparent")
emm = nt.nodes.new("ShaderNodeEmission"); emm.inputs["Color"].default_value = (1.0, 0.83, 0.58, 1.0); emm.inputs["Strength"].default_value = 2.6
nt.links.new(texn.outputs["Alpha"], mix.inputs["Fac"])
nt.links.new(transp.outputs["BSDF"], mix.inputs[1])
nt.links.new(emm.outputs["Emission"], mix.inputs[2])
nt.links.new(mix.outputs["Shader"], out.inputs["Surface"])
# godray plane removed — the dawn SPOT does the raking-light work (faster, cleaner)

# ---------- lights
bpy.ops.object.light_add(type="SUN", location=(-2, -1.5, 3))
sun = bpy.context.active_object
sun.data.color = (1.0, 0.82, 0.55); sun.data.energy = 2.3
sun.data.angle = math.radians(1.2); sun.rotation_euler = (math.radians(58), math.radians(-12), math.radians(32))
bpy.ops.object.light_add(type="AREA", location=(0.35, -0.4, 0.55))
fill = bpy.context.active_object
fill.data.color = (0.42, 0.52, 0.62); fill.data.energy = 5.5; fill.data.size = 0.9
fill.rotation_euler = (math.radians(62), math.radians(20), 0)
from mathutils import Vector as _V
bpy.ops.object.light_add(type="SPOT", location=(-0.55, -0.38, 0.55))
_s = bpy.context.active_object
_s.name = "dawn_spot"
_s.data.color = (1.0, 0.80, 0.55)
_s.data.energy = 130.0
_s.data.spot_size = 0.62
_s.data.spot_blend = 0.5
_s.data.shadow_soft_size = 0.06
_t = bpy.data.objects.new("spot_target", None)
scene.collection.objects.link(_t)
_t.location = (0.02, 0.02, 0.0)
_s.data.use_shadow = True
_s.rotation_euler = (_V((0.02, 0.02, 0.0)) - _s.location).to_track_quat('-Z', 'Y').to_euler()
bpy.ops.object.light_add(type="POINT", location=(0.28, -0.55, 0.42))
bpy.context.active_object.data.color = (1.0, 0.78, 0.50)
bpy.context.active_object.data.energy = 1.15
bpy.context.active_object.data.shadow_soft_size = 0.05
bpy.ops.object.light_add(type="POINT", location=(0, 0.25, 0.23))
bounce = bpy.context.active_object
bounce.data.color = (0.85, 0.70, 0.50); bounce.data.energy = 0.55; bounce.data.shadow_soft_size = 0.12

# ---------- dust motes (instanced spheres, slow fall + sway)
dust_positions = []
for i in range(90):
    t = rng.random()
    x = -0.42 + rng.random() * 0.62
    z = 0.05 + (1 - t) * 0.62 * rng.random()
    y = -0.35 + rng.random() * 0.5
    r = 0.0009 + rng.random() * 0.0012
    dust_positions.append((x, y, z, r, rng.random() * math.tau))
for i, (x, y, z, r, ph_) in enumerate(dust_positions):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=r, location=(x, y, z))
    d = bpy.context.active_object
    d.name = f"dust_{i:03d}"
    d.data.materials.append(dust_m)
    # animate: slow deterministic fall + lateral sway, baked keys (version-proof)
    base = d.location.copy()
    for f in range(1, FRAMES + 1, 24):
        t = (f - 1) / (FRAMES - 1)
        d.location = (base.x + math.sin(ph_ + t * 6.0) * 0.004,
                      base.y + math.cos(ph_ * 1.7 + t * 5.0) * 0.003,
                      max(0.004, base.z - t * 0.030))
        d.keyframe_insert("location", frame=f)
    d.location = (base.x + math.sin(ph_ + 6.0) * 0.004,
                  base.y + math.cos(ph_ * 1.7 + 5.0) * 0.003,
                  max(0.004, base.z - 0.030))
    d.keyframe_insert("location", frame=FRAMES)

# ---------- camera: ECU 3/4 of the photograph, slow push-in + breath
cam_data = bpy.data.cameras.new("hero_cam")
cam_data.lens = 85
cam_data.sensor_width = 36
cam_data.dof.use_dof = ("--dof" in sys.argv)
cam_data.dof.aperture_fstop = 4.0
cam_data.dof.aperture_blades = 9
cam = bpy.data.objects.new("hero_cam", cam_data)
scene.collection.objects.link(cam)
scene.camera = cam

def cam_loc(t01):
    # from a slightly higher/wider 3/4 to tighter, ~12 mm total push
    a = (0.058, -0.178, 0.150)
    b = (0.044, -0.141, 0.118)
    return tuple(a[i] + (b[i] - a[i]) * t01 for i in range(3))

# focus empty on the photograph
focus = bpy.data.objects.new("photo_focus", None)
scene.collection.objects.link(focus)
focus.location = (0, 0, 0.004)
cam_data.dof.focus_object = focus

from mathutils import Vector
TARGET = Vector((-0.006, 0.0, 0.002))
def aim(c):
    direction = TARGET - c.location
    quat = direction.to_track_quat('-Z', 'Y')
    return quat.to_euler()
for f in (1, FRAMES):
    t01 = (f - 1) / (FRAMES - 1)
    cam.location = cam_loc(t01)
    cam.rotation_euler = aim(cam)
    cam.keyframe_insert("location", frame=f)
    cam.keyframe_insert("rotation_euler", frame=f)
# handheld breath: bake micro sway keys on top of the push (version-proof)
for f in range(1, FRAMES + 1, 12):
    t = (f - 1) / (FRAMES - 1)
    base = cam_loc(t)
    cam.location = (base[0] + math.sin(f * 0.21) * 0.0016,
                    base[1] + math.sin(f * 0.17 + 1.3) * 0.0016,
                    base[2] + math.sin(f * 0.13 + 0.7) * 0.0012)
    cam.rotation_euler = aim(cam)
    cam.keyframe_insert("location", frame=f)
    cam.keyframe_insert("rotation_euler", frame=f)
cam.location = cam_loc(1.0)
cam.rotation_euler = aim(cam)
cam.keyframe_insert("location", frame=FRAMES)
cam.keyframe_insert("rotation_euler", frame=FRAMES)

# ---------- steam planes (2), above the cup
def steam_plane(name, offset, phase):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    mix = nt.nodes.new("ShaderNodeMixShader")
    texn = nt.nodes.new("ShaderNodeTexImage"); texn.image = steam_img
    transp = nt.nodes.new("ShaderNodeBsdfTransparent")
    emm = nt.nodes.new("ShaderNodeEmission")
    emm.inputs["Color"].default_value = (0.92, 0.93, 0.95, 1.0)
    emm.inputs["Strength"].default_value = 0.38
    nt.links.new(texn.outputs["Alpha"], mix.inputs["Fac"])
    nt.links.new(transp.outputs["BSDF"], mix.inputs[1])
    nt.links.new(emm.outputs["Emission"], mix.inputs[2])
    nt.links.new(mix.outputs["Shader"], out.inputs["Surface"])
    add_plane(name, (0.026, 0.07), (-0.052 + offset, -0.030, 0.082),
              (math.radians(84), 0, math.radians(6 * math.sin(phase))), m)
steam_plane("steam_1", 0.000, 0.0)
steam_plane("steam_2", 0.012, 2.1)
for o in bpy.data.objects:
    if o.name.startswith("steam_"):
        o.rotation_euler.z = math.radians(10 * math.sin(o.location.z * 8))
        # gentle vertical rise loop via keyframes
        z0 = o.location.z
        o.keyframe_insert("location", frame=1)
        o.location.z = z0 + 0.012
        o.keyframe_insert("location", frame=FRAMES)

# ---------- DIAGNOSTIC: bright flat ambient (--diagenv)
if "--diagenv" in sys.argv:
    world = bpy.data.worlds.new("diag_world")
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes["Background"]
    bg.inputs["Color"].default_value = (0.55, 0.55, 0.55, 1.0)
    bg.inputs["Strength"].default_value = 1.0
# ---------- render settings: Cycles CPU + OIDN, motion blur
scene.render.engine = "CYCLES"
scene.cycles.device = "CPU"
scene.cycles.samples = 24 if PILOT5 else 64
scene.cycles.use_adaptive_sampling = True
scene.cycles.adaptive_threshold = 0.02 if PILOT5 else 0.012
scene.cycles.max_bounces = 6 if PILOT5 else 12
scene.cycles.diffuse_bounces = 2 if PILOT5 else 4
scene.cycles.glossy_bounces = 3 if PILOT5 else 4
scene.cycles.transmission_bounces = 4 if PILOT5 else 12
scene.cycles.transparent_max_bounces = 8 if PILOT5 else 32
scene.cycles.use_denoising = True
scene.cycles.denoiser = "OPENIMAGEDENOISE"
scene.render.use_motion_blur = True
scene.render.motion_blur_shutter = 0.5
scene.render.motion_blur_position = 'CENTER'
scene.render.image_settings.file_format = "PNG"
scene.render.filepath = os.path.join(OUT, "frame_")

if "--dump" in sys.argv:
    import math as _m
    scene.frame_set(1)
    print("CAM loc", tuple(round(v,4) for v in cam.location))
    print("CAM rot", tuple(round(_m.degrees(v),2) for v in cam.rotation_euler))
    print("CAM mw", [round(v,4) for v in cam.matrix_world.translation])
    for o in ("table","photo_back","photo_mat","photo_img","teacup","godray","wall"):
        ob = bpy.data.objects.get(o)
        if ob:
            print("OBJ", o, "loc", tuple(round(v,4) for v in ob.location), "scale", tuple(round(v,4) for v in ob.scale))
    print("WORLD", scene.world.name if scene.world else None)
    print("FOCUS ok", cam_data.dof.focus_object)
if STILLS_ONLY:
    for f in ((1, 120, 240) if not DIAG else (1, 120)):
        scene.frame_set(f)
        scene.render.filepath = os.path.join(OUT, f"still_{f:04d}.png")
        if DIAG:
            scene.cycles.samples = 24
        bpy.ops.render.render(write_still=True)
    print("stills done")
else:
    bpy.ops.render.render(animation=True)
    print("animation done ->", OUT)
