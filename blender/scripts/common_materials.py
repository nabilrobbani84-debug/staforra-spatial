"""
STAFFORA SPATIAL — Shared Blender 4.x PBR Material & Export Utilities
Run via Blender headless: blender -b --python blender/build_all_assets.py
"""

import os
import math
import bpy


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def ensure_dir(path: str):
    os.makedirs(path, exist_ok=True)


def auto_uv_and_smooth(obj, bevel_width: float = 0.015, bevel_segments: int = 2):
    """Apply clean normals, subtle architectural bevel, and smart UV projection."""
    if obj.type != "MESH":
        return
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)

    if bevel_width > 0:
        mod = obj.modifiers.new(name="Bevel", type="BEVEL")
        mod.width = bevel_width
        mod.segments = bevel_segments
        mod.limit_method = "ANGLE"
        mod.angle_limit = math.radians(32.0)
        bpy.ops.object.modifier_apply(modifier=mod.name)

    bpy.ops.object.shade_smooth()
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(angle_limit=math.radians(66.0), island_margin=0.02)
    bpy.ops.object.mode_set(mode="OBJECT")
    obj.select_set(False)


def _create_principled_material(
    name: str,
    base_color,
    metallic: float = 0.0,
    roughness: float = 0.4,
    emission_color=None,
    emission_strength: float = 0.0,
    alpha: float = 1.0,
    coat_weight: float = 0.0,
    ior: float = 1.45,
    noise_bump: float = 0.0,
):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()

    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Base Color"].default_value = base_color
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["IOR"].default_value = ior
    bsdf.inputs["Alpha"].default_value = alpha

    if "Coat Weight" in bsdf.inputs:
        bsdf.inputs["Coat Weight"].default_value = coat_weight
    if emission_color is not None and emission_strength > 0:
        bsdf.inputs["Emission Color"].default_value = emission_color
        bsdf.inputs["Emission Strength"].default_value = emission_strength

    if alpha < 1.0:
        mat.blend_method = "BLEND"

    if noise_bump > 0:
        tex_coord = nt.nodes.new("ShaderNodeTexCoord")
        noise = nt.nodes.new("ShaderNodeTexNoise")
        noise.inputs["Scale"].default_value = 48.0
        noise.inputs["Detail"].default_value = 6.0
        bump = nt.nodes.new("ShaderNodeBump")
        bump.inputs["Strength"].default_value = noise_bump
        bump.inputs["Distance"].default_value = 0.008
        nt.links.new(tex_coord.outputs["Object"], noise.inputs["Vector"])
        nt.links.new(noise.outputs["Fac"], bump.inputs["Height"])
        nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])

    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return mat


def build_material_library():
    """Create Staffora Spatial enterprise PBR materials (glTF 2.0 compatible)."""
    return {
        "dark_titanium": _create_principled_material(
            "Mat_DarkTitanium",
            base_color=(0.045, 0.068, 0.115, 1.0),
            metallic=0.88,
            roughness=0.28,
            coat_weight=0.25,
            noise_bump=0.06,
        ),
        "brushed_aluminum": _create_principled_material(
            "Mat_BrushedAluminum",
            base_color=(0.68, 0.74, 0.82, 1.0),
            metallic=0.95,
            roughness=0.22,
            coat_weight=0.15,
            noise_bump=0.04,
        ),
        "polished_metal": _create_principled_material(
            "Mat_PolishedMetal",
            base_color=(0.82, 0.86, 0.94, 1.0),
            metallic=0.98,
            roughness=0.09,
            coat_weight=0.35,
        ),
        "smoked_glass": _create_principled_material(
            "Mat_SmokedGlass",
            base_color=(0.05, 0.10, 0.18, 1.0),
            metallic=0.08,
            roughness=0.06,
            alpha=0.42,
            coat_weight=0.9,
            ior=1.52,
        ),
        "translucent_holo": _create_principled_material(
            "Mat_TranslucentHolo",
            base_color=(0.14, 0.65, 0.88, 1.0),
            metallic=0.0,
            roughness=0.12,
            emission_color=(0.29, 0.87, 1.0, 1.0),
            emission_strength=1.1,
            alpha=0.28,
        ),
        "emissive_cyan": _create_principled_material(
            "Mat_EmissiveCyan",
            base_color=(0.29, 0.87, 1.0, 1.0),
            metallic=0.2,
            roughness=0.15,
            emission_color=(0.29, 0.87, 1.0, 1.0),
            emission_strength=3.2,
        ),
        "emissive_violet": _create_principled_material(
            "Mat_EmissiveViolet",
            base_color=(0.545, 0.486, 1.0, 1.0),
            metallic=0.2,
            roughness=0.15,
            emission_color=(0.545, 0.486, 1.0, 1.0),
            emission_strength=2.8,
        ),
        "emissive_emerald": _create_principled_material(
            "Mat_EmissiveEmerald",
            base_color=(0.196, 0.839, 0.631, 1.0),
            metallic=0.2,
            roughness=0.15,
            emission_color=(0.196, 0.839, 0.631, 1.0),
            emission_strength=2.4,
        ),
        "suit_navy": _create_principled_material(
            "Mat_ExecutiveSuitNavy",
            base_color=(0.06, 0.09, 0.16, 1.0),
            metallic=0.05,
            roughness=0.62,
        ),
        "suit_slate": _create_principled_material(
            "Mat_ExecutiveSuitSlate",
            base_color=(0.12, 0.15, 0.22, 1.0),
            metallic=0.06,
            roughness=0.58,
        ),
        "shirt_crisp": _create_principled_material(
            "Mat_ShirtCrisp",
            base_color=(0.86, 0.90, 0.96, 1.0),
            metallic=0.0,
            roughness=0.52,
        ),
        "skin_warm": _create_principled_material(
            "Mat_SkinWarm",
            base_color=(0.72, 0.54, 0.44, 1.0),
            metallic=0.0,
            roughness=0.46,
        ),
        "skin_olive": _create_principled_material(
            "Mat_SkinOlive",
            base_color=(0.58, 0.42, 0.33, 1.0),
            metallic=0.0,
            roughness=0.48,
        ),
        "hair_dark": _create_principled_material(
            "Mat_HairDark",
            base_color=(0.05, 0.05, 0.07, 1.0),
            metallic=0.08,
            roughness=0.38,
        ),
    }


def assign_material(obj, mat):
    if obj.data.materials:
        obj.data.materials[0] = mat
    else:
        obj.data.materials.append(mat)


def save_blend_and_export_glb(blend_path: str, glb_path: str, export_animations: bool = False):
    ensure_dir(os.path.dirname(blend_path))
    ensure_dir(os.path.dirname(glb_path))

    bpy.ops.wm.save_as_mainfile(filepath=blend_path)
    bpy.ops.export_scene.gltf(
        filepath=glb_path,
        export_format="GLB",
        export_yup=True,
        export_apply=not export_animations,
        export_texcoords=True,
        export_normals=True,
        export_materials="EXPORT",
        export_animations=export_animations,
        export_nla_strips=export_animations,
        export_draco_mesh_compression_enable=True,
        export_draco_mesh_compression_level=6,
    )
    print(f"[STAFFORA BLENDER] Exported {glb_path}")
