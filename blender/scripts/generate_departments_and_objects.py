"""
STAFFORA SPATIAL — Modular Department Platforms & Holographic Spatial Objects Generator
Produces:
  - departments/{engineering,product,marketing}.glb (+ .blend)
  - objects/{holographic_panel,capacity_ring,project_node}.glb (+ .blend)
"""

import math
import os
import sys
import bpy

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
if SCRIPT_DIR not in sys.path:
    sys.path.insert(0, SCRIPT_DIR)

from common_materials import (
    assign_material,
    auto_uv_and_smooth,
    build_material_library,
    clear_scene,
    save_blend_and_export_glb,
)


def build_department_platform(root_dir: str, slug: str, accent_key: str, sides: int):
    clear_scene()
    mats = build_material_library()
    root = bpy.data.objects.new(f"Dept_{slug}_Root", None)
    bpy.context.collection.objects.link(root)

    # Chamfered Dark Titanium Platform Deck
    bpy.ops.mesh.primitive_cylinder_add(vertices=sides, radius=5.0, depth=0.22, location=(0, 0, 0.0))
    deck = bpy.context.active_object
    deck.name = f"Dept_{slug}_Deck"
    assign_material(deck, mats["dark_titanium"])
    auto_uv_and_smooth(deck, bevel_width=0.04)
    deck.parent = root

    # Brushed Aluminum Outer Rim
    bpy.ops.mesh.primitive_torus_add(
        major_segments=sides,
        minor_segments=14,
        major_radius=5.06,
        minor_radius=0.09,
        location=(0, 0, 0.08),
    )
    rim = bpy.context.active_object
    rim.name = f"Dept_{slug}_AluminumRim"
    assign_material(rim, mats["brushed_aluminum"])
    rim.parent = root

    # Emissive Accent Perimeter Groove
    bpy.ops.mesh.primitive_torus_add(
        major_segments=sides,
        minor_segments=10,
        major_radius=4.82,
        minor_radius=0.032,
        location=(0, 0, 0.125),
    )
    glow = bpy.context.active_object
    glow.name = f"Dept_{slug}_EmissiveRing"
    assign_material(glow, mats[accent_key])
    glow.parent = root

    # 3 Smoked Glass Architectural Hologram Fins
    for i in range(3):
        a = (i / 3.0) * math.tau
        bpy.ops.mesh.primitive_cube_add(size=1.0, location=(math.cos(a) * 4.75, math.sin(a) * 4.75, 0.72))
        fin = bpy.context.active_object
        fin.name = f"Dept_{slug}_GlassFin_{i + 1}"
        fin.scale = (0.06, 1.35, 1.15)
        fin.rotation_euler = (0, 0, a)
        assign_material(fin, mats["smoked_glass"])
        auto_uv_and_smooth(fin, bevel_width=0.01)
        fin.parent = root

    save_blend_and_export_glb(
        os.path.join(root_dir, "blender", "sources", "departments", f"{slug}.blend"),
        os.path.join(root_dir, "apps", "web", "public", "assets", "3d", "departments", f"{slug}.glb"),
    )


def build_holographic_panel(root_dir: str):
    clear_scene()
    mats = build_material_library()
    root = bpy.data.objects.new("HolographicPanel_Root", None)
    bpy.context.collection.objects.link(root)

    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0, 0, 0))
    glass = bpy.context.active_object
    glass.name = "HoloPanel_Glass"
    glass.scale = (2.4, 0.04, 1.4)
    assign_material(glass, mats["translucent_holo"])
    auto_uv_and_smooth(glass, bevel_width=0.01)
    glass.parent = root

    # Brushed Aluminum Top & Bottom Frame Rails
    for label, z_off in [("Top", 0.73), ("Bottom", -0.73)]:
        bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0, 0, z_off))
        rail = bpy.context.active_object
        rail.name = f"HoloPanel_Rail_{label}"
        rail.scale = (2.52, 0.09, 0.06)
        assign_material(rail, mats["brushed_aluminum"])
        auto_uv_and_smooth(rail, bevel_width=0.01)
        rail.parent = root

    save_blend_and_export_glb(
        os.path.join(root_dir, "blender", "sources", "objects", "holographic_panel.blend"),
        os.path.join(root_dir, "apps", "web", "public", "assets", "3d", "objects", "holographic_panel.glb"),
    )


def build_capacity_ring(root_dir: str):
    clear_scene()
    mats = build_material_library()
    root = bpy.data.objects.new("CapacityRing_Root", None)
    bpy.context.collection.objects.link(root)

    bpy.ops.mesh.primitive_torus_add(major_segments=64, minor_segments=16, major_radius=0.72, minor_radius=0.045)
    housing = bpy.context.active_object
    housing.name = "CapacityRing_TitaniumHousing"
    assign_material(housing, mats["dark_titanium"])
    housing.parent = root

    bpy.ops.mesh.primitive_torus_add(major_segments=64, minor_segments=12, major_radius=0.64, minor_radius=0.025, location=(0, 0, 0.02))
    core = bpy.context.active_object
    core.name = "CapacityRing_EmissiveArc"
    assign_material(core, mats["emissive_cyan"])
    core.parent = root

    save_blend_and_export_glb(
        os.path.join(root_dir, "blender", "sources", "objects", "capacity_ring.blend"),
        os.path.join(root_dir, "apps", "web", "public", "assets", "3d", "objects", "capacity_ring.glb"),
    )


def build_project_node(root_dir: str):
    clear_scene()
    mats = build_material_library()
    root = bpy.data.objects.new("ProjectNode_Root", None)
    bpy.context.collection.objects.link(root)

    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=0.72)
    crystal = bpy.context.active_object
    crystal.name = "ProjectNode_Core"
    assign_material(crystal, mats["emissive_violet"])
    auto_uv_and_smooth(crystal, bevel_width=0.015)
    crystal.parent = root

    for idx, rot in enumerate([(0, 0, 0), (math.radians(60), math.radians(35), 0)]):
        bpy.ops.mesh.primitive_torus_add(major_segments=48, minor_segments=12, major_radius=1.18 + idx * 0.14, minor_radius=0.035)
        gimbal = bpy.context.active_object
        gimbal.name = f"ProjectNode_Gimbal_{idx + 1}"
        gimbal.rotation_euler = rot
        assign_material(gimbal, mats["brushed_aluminum"])
        gimbal.parent = root

    save_blend_and_export_glb(
        os.path.join(root_dir, "blender", "sources", "objects", "project_node.blend"),
        os.path.join(root_dir, "apps", "web", "public", "assets", "3d", "objects", "project_node.glb"),
    )


if __name__ == "__main__":
    project_root = os.path.abspath(os.path.join(SCRIPT_DIR, "..", ".."))
    build_department_platform(project_root, "engineering", "emissive_cyan", 6)
    build_department_platform(project_root, "product", "emissive_emerald", 48)
    build_department_platform(project_root, "marketing", "emissive_violet", 8)
    build_holographic_panel(project_root)
    build_capacity_ring(project_root)
    build_project_node(project_root)
