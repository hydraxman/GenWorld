"""Bake the two student close-ups with Blender Cycles. The windows stay open to the moving sky."""
import argparse
import json
import sys
from datetime import datetime, timezone
from math import cos, exp, pi, sin, tau
from pathlib import Path

import bpy
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Matrix, Vector

root = Path(__file__).resolve().parents[1]
scenes = {
    'lookout': 'Student at a refracting telescope, viewed from the workbench at night.',
    'dorm': 'The same student asleep beside a 06:00 clock, a quilt and a model rocket.',
}


def rgb(value):
    return tuple((x / 255) ** 2.2 for x in bytes.fromhex(value))


def material(name, color, rough=.55, metal=0, grain=0, glow=0, cloth=False):
    mat = bpy.data.materials.new(name)
    if not mat.node_tree:
        mat.use_nodes = True
    tree = mat.node_tree
    bsdf = tree.nodes.get('Principled BSDF')
    tint = (*rgb(color), 1)
    mat.diffuse_color = tint
    for key, val in [('Base Color', tint), ('Roughness', rough), ('Metallic', metal),
                     ('Emission Color', tint), ('Emission Strength', glow)]:
        bsdf.inputs[key].default_value = val
    if cloth:
        bsdf.inputs['Sheen Weight'].default_value = .24
    if grain:
        tex = tree.nodes.new('ShaderNodeTexNoise')
        tex.inputs['Scale'].default_value = grain
        tex.inputs['Detail'].default_value = 2
        uv = tree.nodes.new('ShaderNodeTexCoord')
        tree.links.new(uv.outputs['Object'], tex.inputs['Vector'])
        bump = tree.nodes.new('ShaderNodeBump')
        bump.inputs['Distance'].default_value = .006 if cloth else .002
        bump.inputs['Strength'].default_value = .36
        tree.links.new(tex.outputs['Fac'], bump.inputs['Height'])
        tree.links.new(bump.outputs['Normal'], bsdf.inputs['Normal'])
        mix = tree.nodes.new('ShaderNodeMapRange')
        mix.inputs['To Min'].default_value = rough - .12
        mix.inputs['To Max'].default_value = rough + .10
        tree.links.new(tex.outputs['Fac'], mix.inputs['Value'])
        tree.links.new(mix.outputs['Result'], bsdf.inputs['Roughness'])
    return mat


def palette():
    global skin, hair, locks, ink, ivory, enamel, orange, alloy, brass, blue, pine, wood, lamp, led
    skin = material('Warm clay', 'efab79', .57, grain=85)
    bsdf = skin.node_tree.nodes.get('Principled BSDF')
    bsdf.inputs['Subsurface Weight'].default_value = .19
    bsdf.inputs['Subsurface Scale'].default_value = .045
    hair = material('Cocoa', '30202a', .43, grain=36)
    locks = material('Chestnut', '41292e', .47, grain=40)
    ink = material('Graphite', '182333', .39, .32)
    ivory = material('Ecru jersey', 'f3e7d4', .77, grain=138, cloth=True)
    enamel = material('Ceramic', 'edf0e6', .32, .1)
    orange = material('Tangerine', 'f26225', .43)
    alloy = material('Brushed aluminium', '91adc2', .33, .76, 156)
    brass = material('Brass', 'e4a55b', .30, .69, 110)
    blue = material('Blue slate', '314261', .64, grain=40)
    pine = material('Pine', '287773', .58)
    wood = material('Walnut', '884c32', .48, grain=12)
    lamp = material('Incandescent', 'ffb85f', .48, glow=4.5)
    led = material('Signal', '76e7ee', .31, glow=2.1)


def put(obj, mat, pos, parent=None):
    obj.parent = parent
    obj.location = pos
    obj.data.materials.append(mat)
    for poly in getattr(obj.data, 'polygons', ()):
        poly.use_smooth = True
    return obj


def group(name, pos, angles=(0, 0, 0)):
    obj = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(obj)
    obj.location = pos
    obj.rotation_euler = angles
    return obj


def bevel(obj, size):
    mod = obj.modifiers.new('Soft edges', 'BEVEL')
    mod.width, mod.segments, mod.harden_normals = size, 5, True
    obj.modifiers.new('Planar faces', 'WEIGHTED_NORMAL')
    return obj


def box(mat, pos, size, edge=.02, parent=None):
    bpy.ops.mesh.primitive_cube_add(size=1)
    obj = bpy.context.object
    obj.data.transform(Matrix.Diagonal((*size, 1)))
    return bevel(put(obj, mat, pos, parent), min(edge, .49 * min(size)))


def oval(mat, pos, scale, parent=None):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=48, ring_count=24)
    obj = put(bpy.context.object, mat, pos, parent)
    obj.scale = scale
    return obj


def rod(mat, a, b, radius, other=None):
    v = Vector(b) - Vector(a)
    bpy.ops.mesh.primitive_cone_add(vertices=48, radius1=radius, radius2=other or radius, depth=v.length)
    obj = put(bpy.context.object, mat, Vector(a) + v * .5)
    obj.rotation_euler = v.to_track_quat('Z', 'Y').to_euler()
    return bevel(obj, min(radius * .16, v.length * .2, .022))


def line(mat, points, radius, parent=None, widths=None):
    curve = bpy.data.curves.new('Contour', 'CURVE')
    curve.dimensions, curve.bevel_depth, curve.bevel_resolution = '3D', radius, 4
    curve.use_fill_caps = True
    path = curve.splines.new('BEZIER')
    path.bezier_points.add(len(points) - 1)
    for i, (key, point) in enumerate(zip(path.bezier_points, points)):
        key.co = point
        key.handle_left_type = key.handle_right_type = 'AUTO'
        if widths:
            key.radius = widths[i]
    obj = bpy.data.objects.new('Contour', curve)
    bpy.context.collection.objects.link(obj)
    return put(obj, mat, (0, 0, 0), parent)


def head(pos, angles, sleeping):
    face = group('Student', pos, angles)
    box(skin, (0, 0, 0), (1.43, 1.31, 1.42), .46, face)
    box(hair, (0, .12, .37), (1.54, 1.28, .99), .43, face)
    box(hair, (0, .40, .07), (1.48, .79, 1.12), .36, face)
    lip = material('Rosewood', '884130')
    blush = material('Blush', 'f49779', .73)
    iris = material('Iris', '251722', .18)
    for side in [-1, 1]:
        x = side * .265
        oval(skin, (.704 * side, -.028, -.09), (.127, .092, .168), face)
        oval(blush, (.751 * side, -.096, -.09), (.066, .029, .098), face)
        oval(hair, (.665 * side, -.168, .27), (.113, .233, .326), face)
        line(hair, [(x-.113, -.651, .136), (x, -.674, .178), (x+.111, -.651, .142)],
             .024, face, [.3, 1, .3])
        if sleeping:
            line(iris, [(x-.105, -.648, .003), (x, -.664, -.047), (x+.105, -.648, .003)],
                 .026, face, [.34, 1, .34])
        else:
            oval(iris, (x+.018, -.656, -.006), (.066, .034, .097), face)
            oval(enamel, (x+.036, -.687, .034), (.018, .009, .021), face)
        for j in range(3):
            oval(lip, (side*(.248+.044*j), -.656+.003*j, -.182+.029*sin(j*2.4)),
                 (.011, .008, .012), face)
    oval(skin, (0, -.67, -.106), (.077, .074, .063), face)
    line(lip, [(-.092, -.655, -.239), (-.015, -.657, -.262), (.107, -.653, -.225)],
         .018, face, [.4, 1, .24])
    # Tapered, slightly asymmetric locks break the silhouette without particle hair.
    for i in range(7):
        x = -.62+.199*i
        side = 1 if i > 4 else -1
        depth = .26*(x/.62)**4
        line(locks if i in (0, 3, 5) else hair,
             [(x*.51, .16, .778), (x*.83, -.269, .819-.19*x*x),
              (x, -.582+depth, .6-.31*x*x), (x+.045*side, -.66+depth, .407-.096*cos(i*1.6)),
              (x+.155*side, -.65+depth, .275-.102*cos(i*1.6))],
             .183, face, [.58, 1.06, 1.02, .76, .045])
    for j in range(2):
        line(hair, [(.12, .09, .82), (-.08, -.0, 1.035-.047*j), (-.293-.086*j, .04, .996-.11*j)],
             .074, face, [1.3, .68, .025])


def model_rocket(x, y, z, size):
    base = Vector((x, y, z))
    for k in range(3):
        a = tau*k/3
        fin = box(orange, base+Vector((.116*cos(a), .116*sin(a), .118))*size,
                  (.19*size, .036*size, .235*size))
        fin.rotation_euler = (0, -.48, a)
    axis = Vector((0, 0, size))
    for m, a, b, r, end in [(ink, .009, .19, .092, .08), (enamel, .13, .73, .123, .123),
                             (orange, .24, .32, .128, .128), (orange, .72, 1, .124, .008)]:
        rod(m, base+axis*a, base+axis*b, r*size, end*size)
    oval(blue, base+Vector((0, -.118, .559))*size, (.059*size, .02*size, .059*size))


def books(x, y, z):
    for j, mat in enumerate([blue, orange, pine]):
        cover = group('Book', (x, y, z+.148*j), (0, 0, .23*cos(4.1*j)))
        box(ivory, (0, 0, .07), (.84, .58, .115), .018, cover)
        for h in [.012, .134]:
            box(mat, (0, 0, h), (.888, .608, .023), .009, cover)
        box(mat, (-.434, 0, .073), (.035, .61, .145), .014, cover)


def window(x, z):
    box(blue, (x-5, 2.56, 2), (10, .22, 8))
    box(blue, (x+4, 2.56, z-2), (8, .23, 4))
    box(wood, (x+3.5, 2.24, z), (7.58, .15, .195))
    box(brass, (x+3.5, 2.16, z+.062), (7.58, .036, .026))
    for bar in (x, x+.15, 4.39):
        box(ink, (bar, 2.43, 2.48), (.088, .25, 6))
        box(alloy, (bar+.039, 2.38, 2.48), (.017, .192, 6))
    for i in range(9):
        obj = oval(pine, (3.812+.27*cos(i*2.43), 2.09+.21*sin(i*2.43), z+.57+.136*sin(i*2)),
                   (.103, .065, .342))
        obj.rotation_euler = (.62*sin(i*2.43), .91*cos(i*2.43), .14)
    rod(orange, (3.81, 2.09, z+.09), (3.81, 2.09, z+.435), .165, .228)


def lookout():
    window(-1.45, 1.34)
    box(wood, (2.25, -.296, .19), (7, 3.39, .24), .063)
    box(wood, (-3.314, -1.578, .19), (4.16, .834, .24), .063)
    for i in range(8):
        box(ink, (-4.88+.385*i, 2.34, 2.8), (.343, .18, 5.7), .057)
    for height in [1.22, 3.64]:
        box(wood, (-3.56, 2.07, height), (3.57, .72, .123))
        box(lamp, (-3.56, 2.03, height-.071), (3.42, .185, .028))
    model_rocket(-3.89, 1.91, 1.283, 1.54)
    books(-2.92, 1.91, 1.29)
    books(2.42, -.07, .31)
    rod(pine, (1.68, .2, .31), (1.68, .2, .95), .19, .225)
    for i, color in enumerate([brass, orange, ivory, ink, alloy]):
        shift = .136*sin(4*i)
        rod(color, (1.68, .2, .45), (1.55+.08*i, .20+shift, 1.36+shift), .034)
    box(blue, (2.2, -1.13, .341), (1.792, .96, .052)).rotation_euler.z = .24
    box(ivory, (2.2, -1.13, .391), (1.74, .93, .056)).rotation_euler.z = .24
    rod(orange, (1.745, -1.382, .455), (2.62, -1.017, .455), .034)
    rod(brass, (1.744, -1.382, .455), (1.656, -1.421, .455), .034, .003)
    # One visible eye and the raised shoulder follow the axis of the eyepiece.
    body = group('Hoodie', (-1.91, .29, .976), (0, .18, 1.07))
    box(ivory, (0, 0, -.424), (1.46, 1.015, 2.378), .362, body)
    oval(ivory, (0, .286, .483), (.865, .66, .56), body)
    oval(orange, (0, .28, .744), (.781, .633, .188), body)
    rod(skin, (-1.82, .08, 1.53), (-1.82, .08, 2.03), .302)
    head((-1.714, .03, 2.347), (-.304, .095, 1.136), False)
    line(ivory, [(-2.241, -.28, 1.26), (-1.966, -.66, .76), (-1.325, -.88, 1.18),
                 (-.797, -.86, 1.778)], .281, widths=[1.15, 1.18, .97, .81])
    rod(orange, (-.977, -.877, 1.56), (-.808, -.86, 1.76), .251)
    rod(ivory, (-.974, -.878, 1.56), (-.94, -.874, 1.603), .254)
    oval(skin, (-.686, -.86, 1.838), (.207, .193, .216))
    for i in range(3):
        oval(skin, (-.60+.071*i, -1.012, 1.927-.036*i), (.064, .068, .088))
    base = Vector((.154, -.94, 1.738))
    for i in range(3):
        a = .61+tau*i/3
        end = Vector((.19+.91*cos(a), -.77+.74*sin(a), .316))
        rod(alloy, base, end, .063)
        rod(ink, base, base.lerp(end, .6), .088)
        rod(brass, base.lerp(end, .59), base.lerp(end, .64), .095)
    rod(ink, base, base+Vector((0, 0, 1)), .14)
    rod(orange, base, base+Vector((0, 0, .158)), .167)
    rod(alloy, (-.6, -.87, 1.881), (.15, -.96, 2.25), .055)
    rod(ink, (.142, -1.31, 2.385), (.142, -.51, 2.385), .298)
    rod(brass, (.142, -1.34, 2.385), (.142, -1.263, 2.385), .215)
    rod(ink, (.142, -1.39, 2.385), (.142, -1.325, 2.385), .113)
    start = Vector((-1.103, -.764, 2.609))
    axis = Vector((.91, -.362, .306)).normalized()

    def barrel(mat, a, b, r, end=None, offset=Vector()):
        return rod(mat, start+axis*a+offset, start+axis*b+offset, r, end)

    for m, a, b, r in [(ink, 0, .198, .141), (alloy, .165, .41, .098), (ink, .328, .599, .193),
                        (brass, .375, .404, .202), (ink, .504, .767, .29), (orange, .592, .789, .33),
                        (enamel, .756, 2.53, .33), (ink, 2.425, 2.81, .41), (brass, 2.56, 2.591, .418),
                        (ink, 2.756, 2.85, .441), (alloy, 2.841, 2.88, .417),
                        (ink, 2.868, 2.901, .394), (blue, 2.9, 2.917, .337)]:
        barrel(m, a, b, r)
    for a in [1.12, 1.997]:
        barrel(ink, a, a+.073, .362)
        barrel(alloy, a+.065, a+.091, .356)
        rod(ink, start+axis*a, start+axis*a+Vector((0, 0, .51)), .044)
    barrel(ink, .955, 2.22, .089, offset=Vector((0, 0, .518)))
    barrel(brass, 2.189, 2.265, .105, offset=Vector((0, 0, .518)))
    for i in range(8):
        barrel(alloy, .435+.008*i, .439+.008*i, .197)
    for i in range(4):
        box(led if i < 3 else orange, (1.029+.069*i, -1.36, .326), (.044, .122, .021))
    return start+axis*2.92


def duvet():
    teal = material('Quilt', '20748a', .8, grain=145, cloth=True)

    def point(u, v):
        x = 1.30+3.91*u+.078*sin(5*v+6*u)+.083*cos(2*v)
        y = -.073+1.86*v
        height = 1.026+.614*exp(-((v-.045)**2)*3.87)*(.99-.29*u)
        height += .149*exp(-((u-.033)**2)*234)-.103*exp(-((u-.118)**2)*365)
        height += .056*sin(21*u+5*v)+.044*sin(16*v-4*u)+.033*cos(29*u+13*v)
        height += .024*sin(6*pi*u)**2*sin(5*pi*v)**2
        height -= .714*max(0, (abs(v)-.68)/.32)**1.46
        return x, y, height

    w, h = 150, 180
    vertices = [point(i/w, j*2/h-1) for j in range(h+1) for i in range(w+1)]
    faces = [(a, a+1, a+w+2, a+w+1) for j in range(h) for i in range(w) for a in [j*(w+1)+i]]
    mesh = bpy.data.meshes.new('Quilt')
    mesh.from_pydata(vertices, [], faces)
    obj = bpy.data.objects.new('Quilt', mesh)
    bpy.context.collection.objects.link(obj)
    put(obj, teal, (0, 0, 0))
    obj.modifiers.new('Batting', 'SOLIDIFY').thickness = .107
    seam = material('Stitch', '4194a5', .86, cloth=True)
    for u, m, r in [(0, seam, .05), (.019, ivory, .016), (.039, orange, .023), (.066, seam, .008)]:
        line(m, [point(u, j/50-1) for j in range(101)], r)
    for i in range(1, 6):
        line(seam, [point(i/6, j/50-1) for j in range(101)], .004)
    for j in range(-4, 5):
        line(seam, [point(.11+i*.0089, j/5) for i in range(101)], .004)


def dorm():
    window(-.85, 1.36)
    box(wood, (-3.26, 2.399, 2.923), (1.714, .112, 2.18))
    box(ink, (-3.26, 2.33, 2.923), (1.559, .067, 2.035))
    oval(orange, (-3.26, 2.279, 2.946), (.49, .028, .49))
    for i in range(2):
        line(brass, [(-3.26+.728*cos(tau*j/54), 2.223, 2.912+.62*cos(tau*j/54+.58+i*.35))
                     for j in range(55)], .009)
    for i in range(17):
        oval(ivory, (-3.26+.674*cos(2.1*i), 2.264, 2.936+.947*sin(3.65*i)), (.012, .009, .012))
    for i in range(12):
        box(blue, (-1.59+i*.099, 2.07+.117*sin(i*1.13), 2.4), (.242, .235, 4.5), .107)
    box(wood, (-1.365, .03, .721), (.144, 3.23, 2.652), .07)
    box(wood, (1.84, .03, -.124), (6.5, 3.21, .68), .151)
    box(ivory, (1.89, .03, .304), (6.3, 3.12, .63), .254)
    pillow = box(ivory, (.01, .036, .738), (2.51, 2.86, .486), .23)
    pillow.rotation_euler = (0, .056, .184)
    head((.232, -.156, 1.624), (-.274, -1.144, -.078), True)
    oval(ivory, (1.426, -.029, 1.2), (.81, .631, .232))
    line(ivory, [(1.762, -.412, 1.126), (1.356, -.762, 1.055), (.91, -.898, 1.071)], .2)
    rod(orange, (.96, -.888, 1.071), (.828, -.922, 1.068), .186)
    oval(skin, (.685, -.952, 1.058), (.224, .19, .13))
    for i in range(3):
        oval(skin, (.566+.083*i, -1.073, 1.018), (.064, .063, .081))
    duvet()
    box(wood, (-2.75, -.141, -.04), (2.39, 2.2, 1.032), .085)
    box(wood, (-2.75, -.141, .489), (2.49, 2.306, .107), .053)
    box(brass, (-2.75, -1.277, .176), (.46, .134, .055))
    books(-3.283, -.639, .55)
    model_rocket(-3.319, -.573, .984, .764)
    rod(brass, (-2.718, .353, .526), (-2.718, .353, .637), .325)
    rod(brass, (-2.718, .353, .621), (-2.718, .353, 2.001), .039)
    rod(orange, (-2.718, .353, 1.794), (-2.718, .353, 2.193), .512, .298)
    rod(lamp, (-2.718, .353, 1.77), (-2.718, .353, 1.81), .493)
    clock = (-2.108, -.839, .876)
    box(ink, clock, (1.175, .473, .642), .114)
    box(orange, (-2.108, -.842, 1.209), (.317, .121, .044))
    box(hair, (-2.108, -1.061, .893), (1.077, .067, .478), .032)
    font = bpy.data.curves.new('Clock', 'FONT')
    font.align_x, font.align_y, font.body, font.size = 'CENTER', 'CENTER', '06:00', .38
    digits = bpy.data.objects.new('Clock', font)
    bpy.context.collection.objects.link(digits)
    put(digits, lamp, (-2.108, -1.099, .893))
    digits.rotation_euler.x = pi/2
    return digits.location


def light(name, pos, target, power, color, radius):
    data = bpy.data.lights.new(name, 'AREA')
    data.energy, data.color, data.size, data.shape = power, rgb(color), radius, 'DISK'
    obj = bpy.data.objects.new(name, data)
    bpy.context.collection.objects.link(obj)
    obj.location = pos
    obj.rotation_euler = (Vector(target)-Vector(pos)).to_track_quat('-Z', 'Y').to_euler()


def bake(name, options):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.world = bpy.data.worlds.new('Twilight')
    scene.world.color = (.017, .027, .059)
    scene.render.engine = 'CYCLES'
    if options.gpu:
        devices = bpy.context.preferences.addons['cycles'].preferences
        devices.compute_device_type = 'OPTIX'
        devices.refresh_devices()
        for d in devices.devices:
            d.use = d.type == 'OPTIX'
        if not any(d.use for d in devices.devices):
            raise RuntimeError('OptiX unavailable. Run without --gpu to use the CPU.')
        scene.cycles.device = 'GPU'
    scene.cycles.samples = 32 if options.publish else 6
    scene.cycles.max_bounces = 5
    scene.cycles.use_denoising = True
    scene.render.film_transparent = True
    scene.render.resolution_x, scene.render.resolution_y = 1920, 1080
    scene.render.resolution_percentage = 100 if options.publish else 60
    scene.render.image_settings.file_format = 'WEBP'
    scene.render.image_settings.color_mode = 'RGBA'
    scene.render.image_settings.quality = 83
    scene.view_settings.view_transform = 'AgX'
    scene.view_settings.look = 'AgX - Medium High Contrast'
    palette()
    asleep = name == 'dorm'
    marker = dorm() if asleep else lookout()
    aim = (.24, 0, 1.66) if asleep else (-1.68, -.18, 2.26)
    if options.rig == 'final':
        light('Window', (2.26, 2.16, 3.66), aim, 316 if asleep else 536,
              'ffbc84' if asleep else '85c8ff', 2.6)
        light('Sky', (.36, -3.7, 4.25), aim, 93 if asleep else 185, '85b9ff', 4.8)
        if asleep:
            light('Reading lamp', (-2.72, .32, 1.725), (-1.3, -.56, .62), 48, 'ff9b51', .59)
            light('Cotton bounce', (-1.9, -2.65, 1.83), aim, 32, 'ffc894', 2.09)
        else:
            light('Desk lamp', (-.352, -2.193, 1.922), aim, 32, 'ffac5f', 1.44)
            light('Shelf', (-3.53, 1.9, 3.49), (-3.6, 1.67, 1.35), 65, 'ffaa5e', 1.48)
            light('Rim', (-3.38, 1.035, 3.419), aim, 81, 'ffbd73', 1.4)
    else:
        grazing = options.rig == 'grazing'
        light('Test key', (4, -.5 if grazing else -4, 2.68 if grazing else 6), aim, 390,
              'fffaf2', 1.62 if grazing else 4)
        light('Test fill', (-3.5, -3.5, 3.5), aim, 132, 'f5f7ff', 4)
    bpy.ops.object.camera_add(location=(0, -11.42, 4.27 if asleep else 3.43))
    camera = scene.camera = bpy.context.object
    camera.rotation_euler = (Vector((0, 0, 1.68 if asleep else 2.17))-camera.location).to_track_quat('-Z', 'Y').to_euler()
    camera.data.dof.use_dof = True
    camera.data.dof.focus_distance = (camera.location-Vector(aim)).length-.54
    camera.data.dof.aperture_fstop = .32
    bpy.context.view_layer.update()
    target = world_to_camera_view(scene, camera, Vector(marker))
    print(f'{name}: at 1600x900, anchor {target.x*1600:.1f} {(1-target.y)*900:.1f}')
    directory = root / ('art' if options.publish else 'qa')
    directory.mkdir(exist_ok=True)
    output = directory / (name + ('' if options.publish else '-'+options.rig) + '.webp')
    scene.render.filepath = str(output)
    bpy.ops.render.render(write_still=True)
    if options.publish:
        info = dict(prompt=scenes[name] + ' Original Blender Cycles camera bake from scripts/student.py.',
                    createdAt=datetime.now(timezone.utc).isoformat())
        output.with_suffix('.webp.json').write_text(json.dumps(info, indent=2)+'\n', encoding='utf8')


if __name__ == '__main__':
    if not bpy.app.background or bpy.data.filepath:
        raise RuntimeError('Start a new background Blender process, without a .blend file.')
    parser = argparse.ArgumentParser()
    parser.add_argument('--gpu', action='store_true', help='Render with OptiX')
    parser.add_argument('--publish', action='store_true', help='Write final plates instead of QA previews')
    parser.add_argument('--rig', default='final', choices=['neutral', 'grazing', 'final'])
    parser.add_argument('--scene', choices=scenes)
    args = parser.parse_args(sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else [])
    if args.publish and args.rig != 'final':
        parser.error('Only the final lighting may be published')
    for item in [args.scene] if args.scene else scenes:
        bake(item, args)
