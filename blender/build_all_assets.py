"""
STAFFORA SPATIAL — Master Headless Blender Asset Production Pipeline
Usage:
    blender -b --python blender/build_all_assets.py

Generates all .blend master source files under blender/sources/ and Draco-compressed .glb
runtime assets under apps/web/public/assets/3d/, then updates manifest.json so the
React Three Fiber engine automatically switches from Procedural PBR Fallback to real GLB assets.
"""

import datetime
import json
import os
import sys

ROOT_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
SCRIPTS_DIR = os.path.join(ROOT_DIR, "blender", "scripts")
if SCRIPTS_DIR not in sys.path:
    sys.path.insert(0, SCRIPTS_DIR)

import bpy
from generate_environments import build_headquarters, build_office_environment
from generate_characters import build_employee_avatar
from generate_departments_and_objects import (
    build_capacity_ring,
    build_department_platform,
    build_holographic_panel,
    build_project_node,
)


def main():
    print(f"[STAFFORA BLENDER PIPELINE] Blender {bpy.app.version_string} — Root: {ROOT_DIR}")

    build_headquarters(ROOT_DIR)
    build_office_environment(ROOT_DIR)
    build_employee_avatar(ROOT_DIR, "male")
    build_employee_avatar(ROOT_DIR, "female")
    build_department_platform(ROOT_DIR, "engineering", "emissive_cyan", 6)
    build_department_platform(ROOT_DIR, "product", "emissive_emerald", 48)
    build_department_platform(ROOT_DIR, "marketing", "emissive_violet", 8)
    build_holographic_panel(ROOT_DIR)
    build_capacity_ring(ROOT_DIR)
    build_project_node(ROOT_DIR)

    assets_root = os.path.join(ROOT_DIR, "apps", "web", "public", "assets", "3d")
    entries = {
        "headquarters": "/assets/3d/environments/headquarters.glb",
        "officeEnvironment": "/assets/3d/environments/office_environment.glb",
        "employeeMale": "/assets/3d/characters/employee_male.glb",
        "employeeFemale": "/assets/3d/characters/employee_female.glb",
        "deptEngineering": "/assets/3d/departments/engineering.glb",
        "deptProduct": "/assets/3d/departments/product.glb",
        "deptMarketing": "/assets/3d/departments/marketing.glb",
        "holographicPanel": "/assets/3d/objects/holographic_panel.glb",
        "capacityRing": "/assets/3d/objects/capacity_ring.glb",
        "projectNode": "/assets/3d/objects/project_node.glb",
    }

    manifest = {
        "exported": True,
        "blenderVersion": bpy.app.version_string,
        "generatedAt": datetime.datetime.now(datetime.timezone.utc).isoformat(),
        "animations": ["Idle", "Walking", "Working", "Greeting", "Selection"],
        "assets": {},
    }

    for key, rel_url in entries.items():
        abs_path = os.path.join(ROOT_DIR, "apps", "web", "public", rel_url.lstrip("/").replace("/", os.sep))
        size_bytes = os.path.getsize(abs_path) if os.path.exists(abs_path) else 0
        manifest["assets"][key] = {
            "url": rel_url,
            "available": size_bytes > 0,
            "sizeBytes": size_bytes,
        }

    manifest_path = os.path.join(assets_root, "manifest.json")
    os.makedirs(assets_root, exist_ok=True)
    with open(manifest_path, "w", encoding="utf-8") as f:
        json.dump(manifest, f, indent=2)

    print(f"[STAFFORA BLENDER PIPELINE] Manifest updated: {manifest_path}")


if __name__ == "__main__":
    main()
