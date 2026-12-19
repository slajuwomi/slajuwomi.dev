"""Build the Bellwether study in Blender, with Z up and the bow facing -X."""

import bpy
import math
import random
import sys
from pathlib import Path
from math import sin, cos, pi, sqrt, atan2
from mathutils import Vector as V, Matrix, Quaternion

OUT = Path(__file__).resolve().parent
rng = random.Random(204)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.unit_settings.system = "METRIC"
scene.render.fps = 24
scene.frame_start = 0
scene.frame_end = 36 * scene.render.fps
scene.render.engine = "CYCLES"
scene.cycles.samples = 12
scene.cycles.use_denoising = True
scene.cycles.max_bounces = 4
scene.render.resolution_x = 1440
scene.render.resolution_y = 1080
scene.render.resolution_percentage = 100
scene.view_settings.view_transform = "AgX"
scene.view_settings.look = "AgX - Medium High Contrast"
scene.render.image_settings.file_format = "PNG"
bpy.context.preferences.filepaths.save_version = 0
Z = V((0, 0, 1))
X = V((1, 0, 0))
Y = V((0, 1, 0))
tau = 2 * pi
materials = []


def material(name, color, metal=0.1, rough=0.52):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    rgb = tuple((int(color[i : i + 2], 16) / 255) ** 2.2 for i in (0, 2, 4)) + (1,)
    m.diffuse_color = rgb
    shader = m.node_tree.nodes.get("Principled BSDF")
    for key, val in [("Base Color", rgb), ("Metallic", metal), ("Roughness", rough)]:
        shader.inputs[key].default_value = val
    materials.append(m)
    return len(materials) - 1


yellow = material("Ochre enamel", "D58A32", 0.28)
amber = material("Faded paint", "E9AC57", 0.23)
rust = material("Iron oxide", "8F4827", 0.36)
hull = material("Shadow ochre", "A36026", 0.35)
ivory = material("Chalk ceramic", "E9D9BE", 0.13)
bone = material("Spare panels", "C3AB8A", 0.23)
steel = material("Gunmetal", "504A43", 0.64)
rim = material("Burnished brass", "A88861", 0.64)
dark = material("Manganese", "272629", 0.48)
black = material("Rubber", "151519", 0.05)
silver = material("Machined steel", "BEBBB2", 0.86, 0.26)
glass = material("Polarized optics", "153945", 0.56, 0.11)
blue = material("Lens coating", "31667E", 0.58, 0.17)
lamp = material("Marker", "FFBB5B")
emit = materials[lamp].node_tree.nodes.get("Principled BSDF")
emit.inputs["Emission Color"].default_value = (1, 0.32, 0.04, 1)
emit.inputs["Emission Strength"].default_value = 2.5
# One tile across the fleet. Stretched noise simulates runoff in the enamel.
import numpy as np


def weathering():
    size = 512
    rand = np.random.default_rng(715)

    def noise(nx, ny):
        grid = rand.normal(size=(ny, nx))

        def interpolate(a, n):
            t = np.arange(size) * n / size
            i = t.astype(int)
            f = t - i
            return a[:, i] * (1 - f) + a[:, (i + 1) % n] * f

        return interpolate(interpolate(grid, nx).T, ny).T

    grit = noise(512, 512)
    grime = (
        noise(8, 8) * 0.38 + noise(60, 60) * 0.45 + noise(240, 240) * 0.85 + grit * 0.44
    )
    scratches = np.clip((grime - 1.78) * 3.4, 0, 1)
    wear = np.clip(
        0.84
        + 0.07 * noise(9, 9)
        + 0.06 * noise(136, 8)
        + 0.05 * grit
        - 0.54 * scratches,
        0.08,
        1,
    )
    pixels = np.stack(
        [
            wear,
            wear * (1 - 0.23 * scratches),
            wear * (1 - 0.48 * scratches),
            np.ones_like(wear),
        ],
        axis=-1,
    )
    img = bpy.data.images.new("Sun-scoured enamel", width=size, height=size)
    img.pixels.foreach_set(pixels.astype("f").ravel())
    img.pack()
    for idx in (ivory, bone, yellow, hull, amber, steel, rim):
        graph = materials[idx].node_tree
        bs = graph.nodes.get("Principled BSDF")
        tex = graph.nodes.new("ShaderNodeTexImage")
        tex.image = img
        tex.location = (-860, 280)
        blend = graph.nodes.new("ShaderNodeMixRGB")
        blend.blend_type = "MULTIPLY"
        blend.inputs[0].default_value = 1
        blend.location = (-470, 280)
        blend.inputs[2].default_value = materials[idx].diffuse_color
        graph.links.new(tex.outputs[0], blend.inputs[1])
        graph.links.new(blend.outputs[0], bs.inputs["Base Color"])
        bump = graph.nodes.new("ShaderNodeBump")
        bump.location = (-450, -60)
        bump.inputs["Strength"].default_value = 0.32
        bump.inputs["Distance"].default_value = 0.012
        graph.links.new(tex.outputs[0], bump.inputs["Height"])
        graph.links.new(bump.outputs[0], bs.inputs["Normal"])


weathering()


def group(name):
    global collection
    collection = bpy.data.collections.new(name)
    scene.collection.children.link(collection)


def empty(name, pos=(0, 0, 0), parent=None):
    obj = bpy.data.objects.new(name, None)
    collection.objects.link(obj)
    obj.empty_display_size = 0.3
    obj.location = pos
    obj.parent = parent
    return obj


# Batch details by moving assembly so hardware doesn't require a node per bolt.
verts = []
faces = []
indices = []
smooth = []


def face(points, m, s=False):
    faces.append(points)
    indices.append(m)
    smooth.append(s)


def loft(rings, m, soft=False, caps=True):
    n = len(rings[0])
    start = len(verts)
    for ring in rings:
        verts.extend(ring)
    if caps:
        face(list(reversed(range(start, start + n))), m)
    for j in range(len(rings) - 1):
        a = start + j * n
        for i in range(n):
            b = a + i
            c = a + (i + 1) % n
            face((b, c, c + n, b + n), m, soft)
    if caps:
        face(list(range(len(verts) - n, len(verts))), m)


def block(p, d, m, b=0.025, rot=0):
    x, y, z = (v / 2 for v in d)
    b = min(b, x * 0.45, y * 0.45, z * 0.45)
    mat = Matrix.Rotation(rot, 3, "Z")
    rings = []
    for h, inset in (
        [(-z, b), (-z + b, 0), (z - b, 0), (z, b)] if b else [(-z, 0), (z, 0)]
    ):
        a = x - inset
        c = y - inset
        k = b * 0.7
        pts = (
            [
                (-a + k, -c),
                (a - k, -c),
                (a, -c + k),
                (a, c - k),
                (a - k, c),
                (-a + k, c),
                (-a, c - k),
                (-a, -c + k),
            ]
            if b
            else [(-a, -c), (a, -c), (a, c), (-a, c)]
        )
        rings.append([V(p) + mat @ V((u, v, h)) for u, v in pts])
    loft(rings, m)


def tube(a, b, r, m, n=10, r2=None, soft=True):
    a, b = V(a), V(b)
    w = (b - a).normalized()
    u = w.cross(X if abs(w.x) < 0.9 else Y).normalized()
    v = w.cross(u)
    circle = [cos(tau * i / n) * u + sin(tau * i / n) * v for i in range(n)]
    loft(
        [
            [a + r * t for t in circle],
            [b + (r if r2 is None else r2) * t for t in circle],
        ],
        m,
        soft,
    )


def cyl(p, r, h, m, n=24, r2=None, axis=Z):
    tube(V(p) - axis * h / 2, V(p) + axis * h / 2, r, m, n, r2, n > 10)


def pipe(points, r, m, n=7):
    for a, b in zip(points, points[1:]):
        tube(a, b, r, m, n)


def finish(name, parent=None, origin=(0, 0, 0)):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata([V(v) - V(origin) for v in verts], [], faces)
    used = sorted(set(indices))
    for i in used:
        mesh.materials.append(materials[i])
    for f, i, s in zip(mesh.polygons, indices, smooth):
        f.material_index = used.index(i)
        f.use_smooth = s
    mesh.update()
    uv = mesh.uv_layers.new(name="Planar")
    for f in mesh.polygons:
        axis = max(range(3), key=lambda k: abs(f.normal[k]))
        for n in f.loop_indices:
            p = mesh.vertices[mesh.loops[n].vertex_index].co
            uv.data[n].uv = (p[1 if axis == 0 else 0] / 3, p[1 if axis == 2 else 2] / 3)
    obj = bpy.data.objects.new(name, mesh)
    collection.objects.link(obj)
    obj.parent = parent
    obj.location = origin
    for buf in [verts, faces, indices, smooth]:
        buf.clear()
    return obj


group("01   /   Pressure hull")
root = empty("BELLWETHER  •  survey platform")
body = empty("Suspension", parent=root)
block((0, 0, 4.53), (9.55, 4.25, 0.85), dark, 0.29)
block((0, 0, 5.2), (10.55, 4.68, 1.69), hull, 0.41)
block((-0.18, 0, 5.38), (10.4, 4.74, 1.36), yellow, 0.27)
block((0, 0, 6.01), (9.6, 4.32, 0.21), steel, 0.095)
for s in (-1, 1):
    for j in range(3):
        x = -3 + j * 3
        for i in range(8):
            t = tau * i / 8
            cyl(
                (x + 0.34 * cos(t), s * 2.59, 4.19 + 0.34 * sin(t)),
                0.04,
                0.06,
                silver,
                6,
                axis=Y,
            )
    for x in (-3.15, 2.98):
        for y in (1.2, 1.98):
            block((x, s * y, 6.24), (0.18, 0.88, 0.5), hull, 0.04)
    for j in range(3):
        x = -4.36 + j * 0.31
        cyl((x, s * 1.3, 6.19), 0.12, 1.43, rim, 12, axis=Y)
        for y in (0.79, 1.65):
            cyl((x, s * y, 6.19), 0.139, 0.08, dark, 10, axis=Y)
    for x in (-4.2, 3.3):
        for z in (4.77, 5.99):
            cyl((x, s * 2.28, z), 0.031, 1.3, rim, 8, axis=X)
    for k in range(4):
        z = 4.78 + 0.105 * k
        pipe(
            [
                (4.6, s * 2.18, z),
                (5.41, s * 2.18, z),
                (5.64, s * 1.74, z),
                (5.64, s * 0.34, z),
            ],
            0.039,
            steel,
        )
for j in range(4):
    y = (j - 1.5) * 0.87
    for k in range(-2, 3):
        block((5.58, y, 5.38 + 0.092 * k), (0.055, 0.45, 0.03), rim, 0)
for side in (-1, 1):
    for i in range(10):
        x = (i - 4.5) * 0.95
        block(
            (x, side * 2.37, 5.39),
            (0.925, 0.105, 1.04),
            [amber, yellow, yellow, bone, bone, yellow, yellow, hull, yellow, amber][i],
            0.04,
        )
        for dx in (-0.38, 0.38):
            for z in (4.98, 5.8):
                cyl((x + dx, side * 2.435, z), 0.037, 0.044, steel, 6, axis=Y)
        for _ in range(9):
            block(
                (
                    x + rng.uniform(-0.4, 0.4),
                    side * 2.426,
                    rng.choice([5, 5.76]) + rng.uniform(-0.07, 0.07),
                ),
                (rng.uniform(0.016, 0.109), 0.008, rng.uniform(0.012, 0.047)),
                rng.choice([hull, rust, bone]),
                0,
            )
        if i in (0, 1, 2, 7, 8):
            block((x, side * 2.44, 5.48), (0.79, 0.12, 0.52), rim, 0.05)
            block((x, side * 2.51, 5.48), (0.68, 0.07, 0.41), black, 0.03)
            block((x, side * 2.55, 5.5), (0.61, 0.025, 0.32), glass, 0.01)
            block((x, side * 2.59, 5.78), (0.85, 0.29, 0.056), hull, 0.02)
        if i == 9:
            for k in range(8):
                block((x, side * 2.46, 5.1 + k * 0.084), (0.67, 0.11, 0.046), dark, 0)
        block((x, side * 2.12, 4.54), (0.77, 0.4, 0.28), steel, 0.05)
    for x in (-3, 0, 3):
        block((x, side * 1.91, 4.23), (1.22, 1, 0.7), steel, 0.13)
        for k in range(3):
            cyl(
                (x, side * (2.27 + 0.11 * k), 4.19),
                0.53 - 0.09 * k,
                0.16,
                [dark, rim, steel][k],
                16,
                axis=Y,
            )
    for k in range(3):
        pipe(
            [
                (-4.3, side * 2.15, 4.36 - 0.12 * k),
                (-3.9, side * 2.38, 4.36 - 0.12 * k),
                (3.95, side * 2.38, 4.36 - 0.12 * k),
                (4.4, side * 2.08, 4.36 - 0.12 * k),
            ],
            0.047,
            [rim, steel, dark][k],
        )
    for x in (-2.4, 2.4):
        cyl((x, side * 1.62, 6.22), 0.21, 2.6, steel, 16, axis=X)
    for j in range(10):
        block((4.37, side * (0.28 + 0.165 * j), 6.14), (0.87, 0.088, 0.08), dark, 0.018)
for j in range(5):
    y = (j - 2) * 0.76
    block((-5.42, y, 5.43), (0.14, 0.73, 0.74), rim, 0.06)
    block((-5.51, y, 5.43), (0.09, 0.64, 0.61), black, 0.035)
    block((-5.56, y, 5.43), (0.025, 0.54, 0.51), glass, 0.01)
    block((-5.54, y, 5.84), (0.49, 0.74, 0.08), yellow, 0.03)
    if j != 2:
        cyl((-5.38, y, 4.96), 0.081, 0.18, lamp, 10, axis=X)
for j in range(4):
    cyl((5.18, (j - 1.5) * 0.87, 5.38), 0.38, 0.6, steel, 16, axis=X)
    cyl((5.51, (j - 1.5) * 0.87, 5.38), 0.29, 0.12, dark, 16, axis=X)
for j in range(7):
    block(((j - 3) * 1.22, 0, 4.01), (0.23, 3.7, 0.22), steel, 0.04)
# Hinged service doors, handrails and exposed fuel returns.
for side in (-1, 1):
    for x in (-1.43, -0.475, 0.475, 1.425):
        for z in (5.08, 5.66):
            cyl((x - 0.39, side * 2.47, z), 0.039, 0.18, steel, 8)
        for dx in (-0.17, 0.17):
            tube((x + dx, side * 2.44, 5.32), (x + dx, side * 2.54, 5.32), 0.026, rim)
        cyl((x, side * 2.54, 5.32), 0.025, 0.36, dark, 8, axis=X)
        for j in range(4):
            block((x, side * 2.446, 5.58 + 0.057 * j), (0.47, 0.041, 0.027), steel, 0)
    for j in range(3):
        y = side * (2.48 + j * 0.081)
        pipe(
            [
                (1.2, y, 4.98),
                (1.4, y, 4.83),
                (3.94, y, 4.83),
                (4.45, y, 4.67),
                (4.66, side * 2.19, 4.57),
            ],
            0.035,
            [dark, rim, steel][j],
        )
    for x in (1.66, 2.85, 3.74):
        block((x, side * 2.55, 4.83), (0.08, 0.31, 0.13), steel)
    for x in (-4.87, 4.87):
        for j in range(4):
            block((x, side * 2.29, 5.02 + 0.19 * j), (0.18, 0.15, 0.08), steel)
    for x in (-4.8, -3.8, -2.8):
        tube((x, side * 2.05, 6), (x, side * 2.05, 6.63), 0.028, steel)
    for h in (6.35, 6.63):
        tube((-4.82, side * 2.05, h), (-2.77, side * 2.05, h), 0.024, rim)
for i in range(5):
    y = (i - 2) * 0.76
    tube((-5.59, y - 0.18, 5.16), (-5.59, y + 0.1, 5.53), 0.018, steel)
    cyl((-5.61, y + 0.1, 5.5), 0.021, 0.4, black, 6, axis=Z)
for side in (-1, 1):
    for j in range(5):
        x = -4.6 + j * 0.19
        block(
            (x, side * 2.454, 5.01), (0.095, 0.037, 0.085), black if j % 2 else amber, 0
        )
    pipe(
        [
            (-5.19, side * 2.01, 4.67),
            (-5.62, side * 1.98, 4.79),
            (-5.62, side * 0.11, 4.79),
        ],
        0.055,
        steel,
    )
finish("Bridge • armored modules and drive train", body)
group("02   /   Observatory")
for z, r, h, m in [
    (6.19, 2.59, 0.23, dark),
    (6.4, 2.81, 0.24, rim),
    (6.59, 3.36, 0.16, steel),
    (6.7, 2.92, 0.17, hull),
    (6.86, 2.84, 0.24, ivory),
]:
    cyl((0, 0, z), r, h, m, 64)
for i in range(40):
    t = tau * i / 40
    d = V((cos(t), sin(t), 0))
    tube(d * 2.48 + 6.07 * Z, d * 3.27 + 6.54 * Z, 0.061, steel, 6)
    tube(d * 3.3 + 6.58 * Z, d * 3.3 + 7.23 * Z, 0.023, rim, 6)
    for z in (6.89, 7.22):
        tube(
            d * 3.3 + z * Z,
            V((3.3 * cos(t + tau / 40), 3.3 * sin(t + tau / 40), z)),
            0.022,
            rim,
            6,
        )
for s in (-1, 1):
    x = -0.75 + 0.26 * s
    pipe(
        [(x, -2.69, 3.49), (x, -2.69, 5.89), (x, -3.39, 6.6), (x, -3.39, 7.27)],
        0.037,
        rim,
    )
for k in range(15):
    z = 3.59 + 0.246 * k
    cyl((-0.75, -2.69 - min(0.7, max(0, z - 5.89)), z), 0.026, 0.52, silver, 7, axis=X)
for x, y, h in [(3.82, -1.2, 4.86), (4.46, -0.4, 3.26), (3.85, 1.22, 2.74)]:
    cyl((x, y, 6.1 + h * 0.5), 0.094, h, steel, 10, 0.018)
    for j in range(5):
        cyl((x, y, 6.32 + h * j * 0.18), 0.14 - j * 0.017, 0.102, rim, 8)
    for sign in (-1, 1):
        tube((x + sign * 0.33, y, 6.09), (x, y, 7.92), 0.031, dark, 6)
    cyl((x, y, 6.12 + h), 0.036, 0.085, lamp, 8)
    cyl((x, y, 6 + h * 0.69), 0.022, 0.66, steel, 6, axis=Y)
cyl((4.4, -1.76, 6.75), 0.055, 1.34, dark)
# Rotating telemetry array on a fixed fork.
D = V((4.4, -1.76, 7.47))
for offset, r, h, m in [
    (-0.47, 0.18, 0.4, steel),
    (-0.28, 0.215, 0.09, rim),
    (-0.14, 0.095, 0.32, dark),
]:
    cyl(D + Z * offset, r, h, m, 16)
for side in (-1, 1):
    for j in range(3):
        x = 3.82 + side * 0.23
        tube((3.82, -1.2, 8.05 + j * 0.72), (x, -1.2, 8.55 + j * 0.72), 0.022, steel, 6)
        tube((x, -1.2, 8.55 + j * 0.72), (3.82, -1.2, 8.77 + j * 0.72), 0.022, rim, 6)
    pipe(
        [
            (3.82, -1.2, 9.5),
            (3.82 + side * 0.43, -1.2, 7.9),
            (3.82 + side * 0.63, -1.2, 6.11),
        ],
        0.014,
        dark,
        5,
    )
for j in range(60):
    angle = tau * j / 60
    d = V((cos(angle), sin(angle), 0))
    block(
        d * 2.865 + Z * 6.828,
        (0.08, 0.115, 0.21 if j % 5 == 0 else 0.095),
        steel if j % 5 else hull,
        0.009,
        angle,
    )
finish("Gallery • trusses, access ladder and telemetry", body)

dish_axis = V((0.45, -0.68, 0.58)).normalized()
across = Z.cross(dish_axis).normalized()
vertical = dish_axis.cross(across)


def bowl(r, a):
    return (
        D
        + (0.025 + 0.46 * r * r) * dish_axis
        + r * (across * cos(a) + vertical * sin(a))
    )


rings = [
    [bowl(r, tau * i / 32) for i in range(32)]
    for r in (0.07, 0.19, 0.32, 0.46, 0.59, 0.68)
]
loft(rings, ivory, True, False)
pipe(rings[-1] + [rings[-1][0]], 0.025, rim)
for j in range(8):
    a = tau * j / 8
    pipe(
        [bowl(r, a) - dish_axis * 0.025 for r in (0.07, 0.32, 0.52, 0.68)],
        0.025,
        steel,
        6,
    )
    if j % 2 == 0:
        tube(bowl(0.64, a), D + dish_axis * 0.7, 0.014, dark, 6)
cyl(D, 0.13, 0.21, steel, 16, axis=dish_axis)
cyl(D + dish_axis * 0.71, 0.079, 0.18, rim, 12, axis=dish_axis)
receiver = finish("Telemetry • steerable dish", body, D)

R = 2.82
C = Z * 6.96
F = V((-0.89, -0.456, 0)).normalized()
L = Z.cross(F)


def shell(a, t, r):
    return C + r * (sin(a) * L + cos(a) * (F * cos(t) + Z * sin(t)))


# Individual shell panels split around the aperture. The shutter parks aft.
for sign in (-1, 1):
    for j in range(6):
        a = 0.258 + j * (pi / 2 - 0.26) / 6
        b = a + (pi / 2 - 0.26) / 6 - 0.004
        for k in range(6):
            start = k * pi / 6 + 0.002
            stop = (k + 1) * pi / 6 - 0.002
            rows = [
                [
                    shell(
                        sign * (a + (b - a) * u / 4), start + (stop - start) * v / 6, R
                    )
                    for v in range(7)
                ]
                for u in range(5)
            ]
            for u in range(4):
                for v in range(6):
                    idx = len(verts)
                    verts.extend(
                        [rows[u][v], rows[u + 1][v], rows[u + 1][v + 1], rows[u][v + 1]]
                    )
                    face(
                        [idx, idx + 1, idx + 2, idx + 3][::sign],
                        ivory if (j + k) % 8 else bone,
                        True,
                    )
            for v in (0, 6):
                p = rows[0][v]
                tube(p, p + (p - C) * 0.008, 0.029, rim, 6)
    for rad, r, m in [
        (R, 0.086, bone),
        (R + 0.054, 0.038, ivory),
        (R - 0.14, 0.085, dark),
    ]:
        pipe([shell(sign * 0.255, pi * i / 44, rad) for i in range(45)], r, m)
    for i in range(16):
        t = i * pi / 16
        tube(
            shell(sign * 0.255, t, R + 0.06),
            shell(sign * 0.255, t, R + 0.13),
            0.042,
            steel,
            6,
        )
    for i in range(7):
        a = 0.256 + i * (pi / 2 - 0.26) / 6
        pipe(
            [shell(sign * a, pi * j / 24, R - 0.012) for j in range(25)],
            0.017,
            steel,
            5,
        )
for i in range(16):
    t = 1.43 + i * 0.11
    pipe([shell(a * 0.061, t, R - 0.095) for a in range(-5, 6)], 0.101, steel, 8)
# Dark internal backing and lens barrel.
# A light trap behind the rollers prevents sky leaking through the slot.
loft(
    [[shell(a, pi * i / 32, 1.68) for a in (-0.62, 0.62)] for i in range(33)],
    black,
    False,
    False,
)
cyl(C + Z * 0.02, 2.78, 0.08, black, 48)
for i in range(24):
    t = pi * i / 24
    tube(shell(-0.26, t, 1.82), shell(0.26, t, 1.82), 0.14, black)
# Inspection hatch, cable runs and the rolling shutter guides.
for sign in (-1, 1):
    for angle in (0.43, 0.91, 1.33):
        pipe(
            [shell(sign * angle, j * pi / 32, R + 0.006) for j in range(33)],
            0.014,
            bone,
            5,
        )
    for j in range(11):
        t = 0.065 + j * 0.121
        tube(
            shell(sign * 0.297, t, R), shell(sign * 0.297, t, R + 0.048), 0.046, hull, 8
        )
    for j in range(8):
        a = sign * (0.4 + 0.134 * j)
        pipe([shell(a, t, R + 0.014) for t in (0.044, 0.087, 0.13)], 0.022, rim, 6)
    hatch = C + Z * 0.74
    cyl(hatch + L * sign * 2.707, 0.42, 0.09, bone, 32, axis=L)
    cyl(hatch + L * sign * 2.766, 0.326, 0.05, steel, 32, axis=L)
    cyl(hatch + L * sign * 2.805, 0.245, 0.047, ivory, 24, axis=L)
    for j in range(6):
        a = pi * j / 6
        cyl(
            hatch + L * sign * 2.804 + 0.29 * (F * cos(a) + Z * sin(a)),
            0.027,
            0.05,
            rim,
            6,
            axis=L,
        )
dome = finish("Azimuth • ceramic cladding", body, C)
aim = (F + 0.48 * Z).normalized()
for d, r, h, m in [
    (1.66, 0.6, 1.45, dark),
    (2.18, 0.64, 0.15, rim),
    (2.32, 0.605, 0.18, steel),
    (2.425, 0.56, 0.065, rim),
    (2.46, 0.505, 0.04, black),
    (2.49, 0.431, 0.032, glass),
    (2.51, 0.32, 0.026, blue),
    (2.53, 0.267, 0.028, glass),
]:
    cyl(C + aim * d, r, h, m, 36, axis=aim)
# The optical assembly pivots in elevation inside the dome.
for j in range(16):
    v = L * cos(tau * j / 16) + aim.cross(L) * sin(tau * j / 16)
    cyl(C + aim * 2.48 + v * 0.475, 0.021, 0.034, silver, 6, axis=aim)
    tube(C + aim * 1.86 + v * 0.595, C + aim * 2.11 + v * 0.595, 0.038, steel, 6)
# Longitudinal stays carry the three light baffles ahead of the optic.
for j in range(8):
    a = tau * j / 8
    side = 0.54 * (L * cos(a) + aim.cross(L) * sin(a))
    tube(C + aim * 2.42 + side, C + aim * 2.66 + side, 0.022, steel, 6)
for d, r, m in [(2.56, 0.549, rim), (2.61, 0.537, dark), (2.66, 0.55, steel)]:
    ring = [
        C + aim * d + r * (L * cos(tau * j / 40) + aim.cross(L) * sin(tau * j / 40))
        for j in range(41)
    ]
    pipe(ring, 0.033, m, 6)
cyl(C + aim * 2.535, 0.24, 0.024, blue, 36, 0.17, aim)
cyl(C + aim * 2.56, 0.161, 0.03, glass, 36, axis=aim)
optics = finish("Elevation • optical barrel", dome, C)
optics.location = (0, 0, 0)
optics.rotation_mode = "QUATERNION"

group("03   /   Walking gear")


def link(length, thigh):
    w = 0.43 if thigh else 0.34
    for end, r in [(0, w), (length, w * 0.86)]:
        for width, radius, m in [
            (1.75, r, dark),
            (1.97, r * 0.78, steel),
            (2.07, r * 0.58, rim),
            (2.16, r * 0.38, steel),
            (2.22, r * 0.22, silver),
        ]:
            cyl((0, 0, end), radius, w * width, m, 16, axis=X)
    block((0, 0, length * 0.5), (w * 1.38, w * 1.43, length - 0.27), steel, 0.085)
    for s in (-1, 1):
        block(
            (s * w * 0.69, 0, length * 0.5),
            (0.125, w * 1.53, length - 0.54),
            yellow if thigh else hull,
            0.053,
        )
        block(
            (s * w * 0.86, 0, length * 0.5),
            (0.04, w * 0.85, length - 0.88),
            amber if thigh else steel,
            0.018,
        )
        for h in (0.45, length - 0.45):
            cyl((s * w * 0.95, 0, h), 0.067, 0.055, steel, 6, axis=X)
        for offset, r, h, m in [
            (0.39, 0.088, 0.65, dark),
            (0.36, 0.069, 0.59, rim),
            (0.73, 0.044, 0.42, silver),
        ]:
            cyl((s * 0.16, w + 0.14, length * offset), r, h * length, m, 10)
    for h in (0.18, length - 0.18):
        block((0, w * 0.65, h), (0.53, w + 0.34, 0.15), steel, 0.047)
    pipe(
        [
            (-0.21, -w * 0.85, 0.15),
            (-0.21, -w * 1.38, 0.48),
            (-0.21, -w * 1.28, length - 0.52),
            (-0.21, -w * 0.83, length - 0.14),
        ],
        0.045,
        black,
    )
    for z in (0.52, length - 0.52):
        block((0, 0, z), (w * 1.96, w * 1.68, 0.09), rim, 0.022)
    for side in (-1, 1):
        for j in range(6):
            a = tau * j / 6
            cyl(
                (side * w * 1.055, 0.245 * w * cos(a), 0.245 * w * sin(a)),
                0.029,
                0.04,
                dark,
                6,
                axis=X,
            )
        for j in range(5):
            block(
                (side * w * 0.91, 0, 0.69 + j * 0.086),
                (0.037, w * 0.69, 0.041),
                steel,
                0,
            )
        for j in range(3):
            cyl(
                (side * 0.16, w + 0.14, length * 0.63 + 0.068 * j), 0.103, 0.04, rim, 10
            )
    return finish("Femur" if thigh else "Tibia", root)


upper, lower = 2.29, 2.62
templates = [link(upper, True), link(lower, False)]
for h, r, d, m, rt in [
    (0.075, 0.71, 0.15, black, 0.71),
    (0.18, 0.69, 0.12, steel, 0.6),
    (0.32, 0.56, 0.22, rim, 0.39),
    (0.51, 0.31, 0.23, dark, 0.31),
]:
    cyl((0, 0, h), r, d, m, 10, rt)
for j in range(10):
    t = tau * j / 10
    block((0.54 * cos(t), 0.54 * sin(t), 0.23), (0.23, 0.23, 0.22), steel, 0.032, t)
templates.append(finish("Shoe", root))
legs = []
for s in (-1, 1):
    for i in (-1, 0, 1):
        parts = []
        for base, name in zip(templates, ["Hip", "Knee", "Sole"]):
            obj = base if not legs else base.copy()
            if obj != base:
                collection.objects.link(obj)
            obj.name = (
                ("Port" if s < 0 else "Starboard")
                + " / "
                + ["Bow", "Mid", "Aft"][i + 1]
                + " / "
                + name
            )
            obj.rotation_mode = "QUATERNION"
            parts.append(obj)
        legs.append((s, i, *parts))


def pose(obj, a, b, out, frame):
    z = (b - a).normalized()
    x = z.cross(out).normalized()
    y = z.cross(x)
    q = Matrix((x, y, z)).transposed().to_quaternion()
    q.make_compatible(obj.rotation_quaternion)
    obj.location = a
    obj.rotation_quaternion = q
    obj.keyframe_insert(data_path="location", frame=frame)
    obj.keyframe_insert(data_path="rotation_quaternion", frame=frame)


# In-place three-second stride. Translate the root -2.4 m/cycle to plant the feet.
# Timed observations (seconds, bearing, elevation). Repeated values are dwells.
targets = [
    (0, 0, 25.64),
    (7, 32, 16),
    (10, 32, 16),
    (12, 28, 20),
    (15, 28, 20),
    (21, 53, 46),
    (23, 53, 46),
    (32, -7, 33),
    (34, -7, 33),
    (36, 0, 25.64),
]
for frame in range(scene.frame_end + 1):
    sec = frame / scene.render.fps
    for (start, a, b), (end, c, d) in zip(targets, targets[1:]):
        if sec <= end:
            f = (sec - start) / (end - start)
            ease = f * f * (3 - 2 * f)
            dome.rotation_euler.z = math.radians(a + (c - a) * ease)
            pitch = math.radians(b + (d - b) * ease) - math.atan(0.48)
            optics.rotation_quaternion = Quaternion(-L, pitch)
            break
    optics.keyframe_insert(data_path="rotation_quaternion", frame=frame)
    receiver.rotation_euler.z = math.radians(
        43 * sin(tau * sec / 12) + 12 * sin(tau * sec / 9)
    )
    receiver.keyframe_insert(data_path="rotation_euler", frame=frame)
    t = frame / 72
    body.location.z = 0.064 * sin(2 * tau * t)
    body.keyframe_insert(data_path="location", frame=frame)
    dome.keyframe_insert(data_path="rotation_euler", frame=frame)
    for s, i, top, shin, shoe in legs:
        phase = (t + (0 if s * (-1) ** i == 1 else 0.5)) % 1
        f = max(0, (phase - 0.5) * 2)
        stride = 2.4 * phase - 0.6 - 2.4 * (3 * f * f - 2 * f * f * f)
        a = V((i * 3, s * 2.32, 4.19 + body.location.z))
        b = V(
            (
                i * 4.33 + stride,
                s * (3.66 if i else 4.04),
                0.55 + 0.51 * sin(pi * f) ** 2,
            )
        )
        d = b - a
        out = V((i * 0.86, s, 0)).normalized()
        u = d.normalized()
        along = (upper**2 - lower**2 + d.length_squared) / (2 * d.length)
        knee = (
            a
            + along * u
            + sqrt(max(0, upper**2 - along**2)) * (out - u * out.dot(u)).normalized()
        )
        pose(top, a, knee, out, frame)
        pose(shin, knee, b, out, frame)
        shoe.location = b - Z * 0.55
        shoe.keyframe_insert(data_path="location", frame=frame)

scene.frame_set(0)
bpy.ops.export_scene.gltf(
    filepath=str(OUT / "bellwether.glb"),
    export_format="GLB",
    export_animation_mode="SCENE",
    export_anim_scene_split_object=False,
    export_frame_range=True,
    export_frame_step=2,
    export_force_sampling=True,
    export_optimize_animation_size=True,
    export_extras=False,
)
# Blender's glTF exporter loses the MixRGB multiplier and interprets the
# grayscale bump input as a tangent-space normal. Restore the PBR factors.
import json
import struct

path = OUT / "bellwether.glb"
binary = path.read_bytes()
end = 20 + struct.unpack_from("<I", binary, 12)[0]
doc = json.loads(binary[20:end])
for mat in doc["materials"]:
    pbr = mat["pbrMetallicRoughness"]
    if "baseColorTexture" in pbr:
        pbr["baseColorFactor"] = list(bpy.data.materials[mat["name"]].diffuse_color)
        pbr["baseColorTexture"]["index"] = 0
        mat.pop("normalTexture", None)
doc["textures"] = doc["textures"][:1]
doc["animations"][0]["name"] = "Survey stride"
data = json.dumps(doc, separators=(",", ":")).encode()
data += b" " * (-len(data) % 4)
path.write_bytes(
    struct.pack(
        "<4sIII4s", b"glTF", 2, 20 + len(data) + len(binary) - end, len(data), b"JSON"
    )
    + data
    + binary[end:]
)

group("04   /   Render stage • excluded from GLB")
sand = material("Windblown sand", "DCA875", 0, 0.91)
block((0, 0, -0.12), (200, 200, 0.24), sand, 0)
finish("Sand table")
scene.world = bpy.data.worlds.new("Skylight")
scene.world.use_nodes = True
bg = scene.world.node_tree.nodes.get("Background")
bg.inputs[0].default_value = (0.65, 0.76, 1, 1)
bg.inputs[1].default_value = 0.54


def point(obj, target):
    obj.rotation_euler = (V(target) - obj.location).to_track_quat("-Z", "Y").to_euler()


def light(name, pos, color, power, size, kind="AREA"):
    data = bpy.data.lights.new(name, kind)
    data.energy = power
    data.color = color
    if kind == "AREA":
        data.size = size
    else:
        data.angle = size
    obj = bpy.data.objects.new(name, data)
    collection.objects.link(obj)
    obj.location = pos
    point(obj, (0, 0, 4))


light("Late sun", (-14, 6, 12), (1, 0.73, 0.46), 6, 0.098, "SUN")
light("Sky bounce", (-6, -11, 14), (1, 0.87, 0.73), 1550, 11)
light("Rim", (7, 4, 10), (1, 0.64, 0.31), 1700, 7)
cam = bpy.data.objects.new("Survey camera", bpy.data.cameras.new("Portrait"))
collection.objects.link(cam)
scene.camera = cam
cam.data.lens = 54


def view(pos):
    cam.location = pos
    point(cam, (0, 0, 4.9))


view((-15, -27, 10))
for area in bpy.context.screen.areas:
    if area.type == "VIEW_3D":
        area.spaces.active.region_3d.view_perspective = "CAMERA"
        area.spaces.active.shading.color_type = "MATERIAL"
        area.spaces.active.overlay.show_overlays = False
bpy.ops.wm.save_as_mainfile(filepath=str(OUT / "Bellwether.blend"), compress=True)
for name, pos, frame in [
    ("bow", (-15, -27, 10), 0),
    ("stern", (19, 22, 17), 21),
    ("profile", (0, -30, 6), 504),
    ("optics", (-6, -11, 10.65), 192),
]:
    view(pos)
    if name == "optics":
        point(cam, (0, 0, 7.86))
    scene.frame_set(frame)
    scene.render.filepath = str(OUT / (name + ".png"))
    bpy.ops.render.render(write_still=True)
