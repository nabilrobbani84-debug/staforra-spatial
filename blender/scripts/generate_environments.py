"""
STAFFORA SPATIAL — Futuristic Corporate Headquarters & Spatial Office Environment Generator
Produces:
  - blender/sources/environments/headquarters.blend -> apps/web/public/assets/3d/environments/headquarters.glb
  - blender/sources/environments/office_environment.blend -> apps/web/public/assets/3d/environments/office_environment.glb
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


def build_headquarters(root_dir: str):
    clear_scene()
    mats = build_material_library()

    root = bpy.data.objects.new("Staffora_HQ_Root", None)
    bpy.context.collection.objects.link(root)

    # 1. Terraced Dark Titanium Plinths
    plinth_tiers = [
        ("HQ_Plinth_Base", 4.6, 0.22, 0.11, "dark_titanium"),
        ("HQ_Plinth_Mid", 3.4, 0.26, 0.35, "dark_titanium"),
        ("HQ_Plinth_Deck", 2.3, 0.22, 0.59, "brushed_aluminum"),
    ]
    for name, radius, depth, z_pos, mat_key in plinth_tiers:
        bpy.ops.mesh.primitive_cylinder_add(vertices=48, radius=radius, depth=depth, location=(0, 0, z_pos))
        obj = bpy.context.active_object
        obj.name = name
        assign_material(obj, mats[mat_key])
        auto_uv_and_smooth(obj, bevel_width=0.025)
        obj.parent = root

    # 2. Recessed Cyan & Violet Emissive Halo Channels
    for name, r_major, z_pos, mat_key in [
        ("HQ_Halo_Outer", 4.45, 0.24, "emissive_cyan"),
        ("HQ_Halo_Mid", 3.28, 0.49, "emissive_violet"),
        ("HQ_Halo_Inner", 2.18, 0.72, "emissive_cyan"),
    ]:
        bpy.ops.mesh.primitive_torus_add(
            major_segments=64,
            minor_segments=12,
            major_radius=r_major,
            minor_radius=0.045,
            location=(0, 0, z_pos),
        )
        ring = bpy.context.active_object
        ring.name = name
        assign_material(ring, mats[mat_key])
        ring.parent = root

    # 3. Smoked Architectural Glass Curtain Tower (Tapered Hexagonal Core)
    bpy.ops.mesh.primitive_cone_add(
        vertices=6,
        radius1=1.65,
        radius2=0.92,
        depth=5.4,
        location=(0, 0, 3.4),
    )
    glass_core = bpy.context.active_object
    glass_core.name = "HQ_Glass_Atrium"
    assign_material(glass_core, mats["smoked_glass"])
    auto_uv_and_smooth(glass_core, bevel_width=0.03)
    glass_core.parent = root

    # 4. 6 Brushed Aluminum Exoskeleton Structural Fins
    for i in range(6):
        angle = (i / 6.0) * math.tau
        x = math.cos(angle) * 1.72
        y = math.sin(angle) * 1.72
        bpy.ops.mesh.primitive_cube_add(size=1.0, location=(x, y, 3.25))
        fin = bpy.context.active_object
        fin.name = f"HQ_ExoRib_{i + 1}"
        fin.scale = (0.14, 0.38, 5.6)
        fin.rotation_euler = (0.0, math.radians(-6.5), angle)
        assign_material(fin, mats["brushed_aluminum"])
        auto_uv_and_smooth(fin, bevel_width=0.012)
        fin.parent = root

    # 5. Internal Glowing Core Column + Floating Spire Crown
    bpy.ops.mesh.primitive_cylinder_add(vertices=24, radius=0.38, depth=4.8, location=(0, 0, 3.2))
    core_col = bpy.context.active_object
    core_col.name = "HQ_Core_Conduit"
    assign_material(core_col, mats["translucent_holo"])
    core_col.parent = root

    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=0.72, location=(0, 0, 6.75))
    crown = bpy.context.active_object
    crown.name = "HQ_Spire_Crystal"
    crown.scale = (0.85, 0.85, 1.35)
    assign_material(crown, mats["emissive_violet"])
    auto_uv_and_smooth(crown, bevel_width=0.01)
    crown.parent = root

    # 6. Cantilevered Orbital Observation Ring
    bpy.ops.mesh.primitive_torus_add(
        major_segments=64,
        minor_segments=16,
        major_radius=2.15,
        minor_radius=0.09,
        location=(0, 0, 4.6),
    )
    obs_ring = bpy.context.active_object
    obs_ring.name = "HQ_Observation_Ring"
    assign_material(obs_ring, mats["polished_metal"])
    obs_ring.parent = root

    save_blend_and_export_glb(
        os.path.join(root_dir, "blender", "sources", "environments", "headquarters.blend"),
        os.path.join(root_dir, "apps", "web", "public", "assets", "3d", "environments", "headquarters.glb"),
    )


def build_office_environment(root_dir: str):
    clear_scene()
    mats = build_material_library()

    root = bpy.data.objects.new("Staffora_CommandDeck_Root", None)
    bpy.context.collection.objects.link(root)

    # Modular circular spatial command floor with titanium structural ribs
    bpy.ops.mesh.primitive_cylinder_add(vertices=64, radius=18.0, depth=0.25, location=(0, 0, -0.15))
    floor = bpy.context.active_object
    floor.name = "CommandDeck_Floor"
    assign_material(floor, mats["dark_titanium"])
    auto_uv_and_smooth(floor, bevel_width=0.03)
    floor.parent = root

    # 8 Radial Brushed Aluminum Conduit Channels
    for i in range(8):
        angle = (i / 8.0) * math.tau
        x = math.cos(angle) * 9.5
        y = math.sin(angle) * 9.5
        bpy.ops.mesh.primitive_cube_add(size=1.0, location=(x, y, 0.0))
        beam = bpy.context.active_object
        beam.name = f"Deck_Conduit_{i + 1}"
        beam.scale = (14.5, 0.24, 0.08)
        beam.rotation_euler = (0, 0, angle)
        assign_material(beam, mats["brushed_aluminum"])
        auto_uv_and_smooth(beam, bevel_width=0.01)
        beam.parent = root

    # Smoked Glass Architectural Perimeter Screens
    for i in range(6):
        angle = (i / 6.0) * math.tau + math.radians(15)
        x = math.cos(angle) * 16.5
        y = math.sin(angle) * 16.5
        bpy.ops.mesh.primitive_cube_add(size=1.0, location=(x, y, 1.2))
        wall = bpy.context.active_object
        wall.name = f"Deck_GlassPartition_{i + 1}"
        wall.scale = (0.08, 4.2, 2.3)
        wall.rotation_euler = (0, 0, angle)
        assign_material(wall, mats["smoked_glass"])
        auto_uv_and_smooth(wall, bevel_width=0.01)
        wall.parent = root

    save_blend_and_export_glb(
        os.path.join(root_dir, "blender", "sources", "environments", "office_environment.blend"),
        os.path.join(root_dir, "apps", "web", "public", "assets", "3d", "environments", "office_environment.glb"),
    )


if __name__ == "__main__":
    project_root = os.path.abspath(os.path.join(SCRIPT_DIR, "..", ".."))
    build_headquarters(project_root)
    build_office_environment(project_root)
