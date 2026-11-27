"""
STAFFORA SPATIAL — Rigged & Animated 3D Executive Employee Avatar Generator
Creates full-body professional business avatars with humanoid Armature + 5 reusable NLA animation clips:
  - Idle
  - Walking
  - Working
  - Greeting
  - Selection

Produces:
  - blender/sources/characters/employee_male.blend   -> apps/web/public/assets/3d/characters/employee_male.glb
  - blender/sources/characters/employee_female.blend -> apps/web/public/assets/3d/characters/employee_female.glb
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


def create_humanoid_armature(name: str):
    arm_data = bpy.data.armatures.new(name)
    arm_obj = bpy.data.objects.new(name, arm_data)
    bpy.context.collection.objects.link(arm_obj)
    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.mode_set(mode="EDIT")

    eb = arm_data.edit_bones

    def add_bone(b_name, head, tail, parent=None):
        bone = eb.new(b_name)
        bone.head = head
        bone.tail = tail
        if parent is not None:
            bone.parent = parent
        return bone

    hips = add_bone("Hips", (0, 0, 0.92), (0, 0, 1.06))
    spine = add_bone("Spine", (0, 0, 1.06), (0, 0, 1.28), hips)
    chest = add_bone("Chest", (0, 0, 1.28), (0, 0, 1.48), spine)
    neck = add_bone("Neck", (0, 0, 1.48), (0, 0, 1.58), chest)
    add_bone("Head", (0, 0, 1.58), (0, 0, 1.78), neck)

    for side, s in [("L", 1.0), ("R", -1.0)]:
        sh = add_bone(f"Shoulder.{side}", (s * 0.08, 0, 1.44), (s * 0.22, 0, 1.44), chest)
        ua = add_bone(f"UpperArm.{side}", (s * 0.22, 0, 1.44), (s * 0.24, 0, 1.15), sh)
        fa = add_bone(f"Forearm.{side}", (s * 0.24, 0, 1.15), (s * 0.25, 0, 0.88), ua)
        add_bone(f"Hand.{side}", (s * 0.25, 0, 0.88), (s * 0.25, 0, 0.78), fa)

        th = add_bone(f"Thigh.{side}", (s * 0.11, 0, 0.92), (s * 0.11, 0, 0.48), hips)
        sn = add_bone(f"Shin.{side}", (s * 0.11, 0, 0.48), (s * 0.11, 0, 0.08), th)
        add_bone(f"Foot.{side}", (s * 0.11, 0, 0.08), (s * 0.11, -0.14, 0.02), sn)

    bpy.ops.object.mode_set(mode="OBJECT")
    return arm_obj


def add_body_part(name, primitive, params, location, scale, mat, armature, bone_name):
    if primitive == "CYLINDER":
        bpy.ops.mesh.primitive_cylinder_add(location=location, **params)
    elif primitive == "UV_SPHERE":
        bpy.ops.mesh.primitive_uv_sphere_add(location=location, **params)
    else:
        bpy.ops.mesh.primitive_cube_add(location=location, **params)

    obj = bpy.context.active_object
    obj.name = name
    obj.scale = scale
    assign_material(obj, mat)
    auto_uv_and_smooth(obj, bevel_width=0.008)

    # Bind directly to the corresponding armature bone for crisp glTF skeletal export
    vg = obj.vertex_groups.new(name=bone_name)
    vg.add(range(len(obj.data.vertices)), 1.0, "REPLACE")
    mod = obj.modifiers.new(name="Armature", type="ARMATURE")
    mod.object = armature
    obj.parent = armature
    return obj


def _set_pose_rot(pose_bone, rx_deg, ry_deg, rz_deg, frame):
    pose_bone.rotation_mode = "XYZ"
    pose_bone.rotation_euler = (math.radians(rx_deg), math.radians(ry_deg), math.radians(rz_deg))
    pose_bone.keyframe_insert(data_path="rotation_euler", frame=frame)


def build_animation_clips(arm_obj):
    """Author 5 named NLA strips exported directly into the GLB for Three.js AnimationMixer."""
    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.mode_set(mode="POSE")
    pb = arm_obj.pose.bones

    def record_action(action_name: str, keyframes_fn):
        action = bpy.data.actions.new(name=action_name)
        arm_obj.animation_data_create()
        arm_obj.animation_data.action = action
        # Reset pose
        for b in pb:
            b.rotation_mode = "XYZ"
            b.rotation_euler = (0.0, 0.0, 0.0)
            b.location = (0.0, 0.0, 0.0)
        keyframes_fn(pb)
        track = arm_obj.animation_data.nla_tracks.new()
        track.name = action_name
        track.strips.new(action_name, 1, action)
        arm_obj.animation_data.action = None

    def idle_kf(p):
        for f, breath, head_yaw in [(1, 0, -4), (30, 3.2, 5), (60, 0, -4)]:
            _set_pose_rot(p["Chest"], breath, 0, 0, f)
            _set_pose_rot(p["Head"], -breath * 0.5, 0, head_yaw, f)
            _set_pose_rot(p["UpperArm.L"], 4, 0, -6, f)
            _set_pose_rot(p["UpperArm.R"], 4, 0, 6, f)

    def walking_kf(p):
        for f, swing in [(1, 24), (15, 0), (30, -24), (45, 0), (60, 24)]:
            _set_pose_rot(p["Thigh.L"], swing, 0, 0, f)
            _set_pose_rot(p["Thigh.R"], -swing, 0, 0, f)
            _set_pose_rot(p["Shin.L"], max(0, -swing * 0.7), 0, 0, f)
            _set_pose_rot(p["Shin.R"], max(0, swing * 0.7), 0, 0, f)
            _set_pose_rot(p["UpperArm.L"], -swing * 0.65, 0, -4, f)
            _set_pose_rot(p["UpperArm.R"], swing * 0.65, 0, 4, f)

    def working_kf(p):
        for f, tap in [(1, -48), (15, -56), (30, -44), (45, -54), (60, -48)]:
            _set_pose_rot(p["Spine"], 6, 0, 0, f)
            _set_pose_rot(p["Head"], 10, 0, 0, f)
            _set_pose_rot(p["UpperArm.L"], -35, 0, 12, f)
            _set_pose_rot(p["Forearm.L"], tap, 0, 14, f)
            _set_pose_rot(p["UpperArm.R"], -35, 0, -12, f)
            _set_pose_rot(p["Forearm.R"], -tap - 96, 0, -14, f)

    def greeting_kf(p):
        for f, wave in [(1, 0), (15, 18), (30, -16), (45, 16), (60, 0)]:
            _set_pose_rot(p["UpperArm.R"], -115, 0, 24, f)
            _set_pose_rot(p["Forearm.R"], -28, 0, wave, f)
            _set_pose_rot(p["Head"], -5, 0, wave * 0.3, f)

    def selection_kf(p):
        for f, lift in [(1, 0), (20, -10), (40, 0)]:
            _set_pose_rot(p["Chest"], lift * 0.4, 0, 0, f)
            _set_pose_rot(p["UpperArm.L"], -12, 0, -12, f)
            _set_pose_rot(p["UpperArm.R"], -12, 0, 12, f)

    record_action("Idle", idle_kf)
    record_action("Walking", walking_kf)
    record_action("Working", working_kf)
    record_action("Greeting", greeting_kf)
    record_action("Selection", selection_kf)

    bpy.ops.object.mode_set(mode="OBJECT")


def build_employee_avatar(root_dir: str, variant: str):
    clear_scene()
    mats = build_material_library()
    is_female = variant == "female"

    arm = create_humanoid_armature(f"Employee_{variant}_Rig")
    suit_mat = mats["suit_slate"] if is_female else mats["suit_navy"]
    skin_mat = mats["skin_warm"] if is_female else mats["skin_olive"]
    shoulder_w = 0.20 if is_female else 0.23
    waist_w = 0.14 if is_female else 0.17

    # Pelvis & Executive Torso Jacket
    add_body_part("Hips_Mesh", "CYLINDER", {"vertices": 20, "radius": waist_w, "depth": 0.22}, (0, 0, 0.96), (1.15, 0.78, 1.0), suit_mat, arm, "Hips")
    add_body_part("Torso_Jacket", "CYLINDER", {"vertices": 24, "radius": shoulder_w, "depth": 0.44}, (0, 0, 1.28), (1.05, 0.68, 1.0), suit_mat, arm, "Chest")
    add_body_part("Shirt_Front", "CUBE", {"size": 0.16}, (0, -0.12, 1.33), (0.65, 0.22, 1.85), mats["shirt_crisp"], arm, "Chest")
    add_body_part("Holo_Badge", "CUBE", {"size": 0.06}, (0.11, -0.145, 1.36), (1.1, 0.18, 0.65), mats["emissive_cyan"], arm, "Chest")

    # Neck, Head & Hair
    add_body_part("Neck_Mesh", "CYLINDER", {"vertices": 16, "radius": 0.055, "depth": 0.11}, (0, 0, 1.53), (1, 1, 1), skin_mat, arm, "Neck")
    add_body_part("Head_Mesh", "UV_SPHERE", {"segments": 24, "ring_count": 16, "radius": 0.115}, (0, 0, 1.67), (0.92, 0.96, 1.12), skin_mat, arm, "Head")
    add_body_part("Hair_Cap", "UV_SPHERE", {"segments": 20, "ring_count": 12, "radius": 0.122}, (0, 0.015, 1.71), (0.96, 1.02, 0.85 if not is_female else 1.15), mats["hair_dark"], arm, "Head")

    # Articulated Arms & Legs
    for side, s in [("L", 1.0), ("R", -1.0)]:
        add_body_part(f"UpperArm_{side}", "CYLINDER", {"vertices": 16, "radius": 0.052, "depth": 0.29}, (s * (shoulder_w + 0.04), 0, 1.30), (1, 1, 1), suit_mat, arm, f"UpperArm.{side}")
        add_body_part(f"Forearm_{side}", "CYLINDER", {"vertices": 16, "radius": 0.044, "depth": 0.27}, (s * (shoulder_w + 0.05), 0, 1.02), (1, 1, 1), suit_mat, arm, f"Forearm.{side}")
        add_body_part(f"Hand_{side}", "UV_SPHERE", {"segments": 12, "ring_count": 8, "radius": 0.042}, (s * (shoulder_w + 0.05), 0, 0.85), (0.85, 0.65, 1.25), skin_mat, arm, f"Hand.{side}")

        add_body_part(f"Thigh_{side}", "CYLINDER", {"vertices": 16, "radius": 0.072, "depth": 0.44}, (s * 0.105, 0, 0.70), (1, 1, 1), mats["dark_titanium"], arm, f"Thigh.{side}")
        add_body_part(f"Shin_{side}", "CYLINDER", {"vertices": 16, "radius": 0.056, "depth": 0.42}, (s * 0.105, 0, 0.28), (1, 1, 1), mats["dark_titanium"], arm, f"Shin.{side}")
        add_body_part(f"Shoe_{side}", "CUBE", {"size": 0.12}, (s * 0.105, -0.05, 0.045), (0.75, 1.65, 0.62), mats["polished_metal"], arm, f"Foot.{side}")

    build_animation_clips(arm)

    fname = f"employee_{variant}"
    save_blend_and_export_glb(
        os.path.join(root_dir, "blender", "sources", "characters", f"{fname}.blend"),
        os.path.join(root_dir, "apps", "web", "public", "assets", "3d", "characters", f"{fname}.glb"),
        export_animations=True,
    )


if __name__ == "__main__":
    project_root = os.path.abspath(os.path.join(SCRIPT_DIR, "..", ".."))
    build_employee_avatar(project_root, "male")
    build_employee_avatar(project_root, "female")
