import type { ReactNode } from 'react';
import * as THREE from 'three';
import type { FloorFilter, FloorIndex } from '../types/digitalTwin.types';
import { FLOOR_HEIGHT } from '../types/digitalTwin.types';
import type { ArchitecturalMaterialSet } from './architecturalMaterials';
import {
  ArchitecturalSlab,
  ArchitecturalWall,
  ConferenceTable,
  GlassPartition,
  InteriorPlant,
  LoungeSofa,
  StorageCabinet,
  WallTelemetryBoard,
  WorkstationDesk,
} from './OfficeFurniture';

interface ArchitecturalFloorsProps {
  readonly mats: ArchitecturalMaterialSet;
  readonly activeFloor: FloorFilter;
  readonly floorGroupRefs: React.MutableRefObject<(THREE.Group | null)[]>;
  readonly renderFloorOverlay: (floor: FloorIndex) => ReactNode;
}

export function ArchitecturalFloors({
  mats,
  activeFloor,
  floorGroupRefs,
  renderFloorOverlay,
}: ArchitecturalFloorsProps) {
  const isFloorVisible = (idx: FloorIndex) => activeFloor === 'ALL' || activeFloor === idx;

  return (
    <group>
      {/* =====================================================================
          LEVEL 1 — GROUND FLOOR (Acoustic Pod, Workstations, Verified Desk, Meeting Hub)
          ===================================================================== */}
      <group
        ref={(el) => {
          floorGroupRefs.current[0] = el;
        }}
        position={[0, 0, 0]}
        visible={isFloorVisible(0)}
      >
        <ArchitecturalSlab mats={mats} x={-1.0} z={0.0} w={21.5} d={11.4} />
        <ArchitecturalSlab mats={mats} x={6.2} z={4.3} w={9.6} d={5.2} />
        <ArchitecturalSlab mats={mats} x={-9.8} z={2.2} w={4.4} d={7.0} />

        {/* Rear & Exterior Cutaway Structural Walls */}
        <ArchitecturalWall mats={mats} x={-1.0} z={-5.55} w={21.5} d={0.34} h={3.25} />
        <ArchitecturalWall mats={mats} x={-11.8} z={-0.5} w={0.34} d={10.4} h={3.25} />
        <ArchitecturalWall mats={mats} x={-12.6} z={4.2} w={2.2} d={0.28} h={1.55} />
        <ArchitecturalWall mats={mats} x={9.65} z={-2.0} w={0.34} d={7.2} h={3.25} />

        {/* Internal Architectural Dividers & Glass Partitions */}
        <ArchitecturalWall mats={mats} x={-6.2} z={-1.8} w={0.24} d={7.2} h={3.22} />
        <GlassPartition mats={mats} x={-6.2} z={3.4} length={3.2} rotY={Math.PI / 2} h={2.9} />
        <ArchitecturalWall mats={mats} x={2.4} z={-2.2} w={0.24} d={6.5} h={3.22} />
        <GlassPartition mats={mats} x={4.8} z={1.6} length={4.4} rotY={0} h={2.85} />

        {/* Acoustic Room (Left) — ribbed acoustic panels + focus desk */}
        {Array.from({ length: 6 }).map((_, i) => (
          <mesh
            key={i}
            position={[-11.55, 1.35, -3.5 + i * 0.72]}
            material={mats.accentWall}
          >
            <boxGeometry args={[0.12, 2.4, 0.14]} />
          </mesh>
        ))}
        <WorkstationDesk mats={mats} x={-9.2} z={-1.6} w={2.4} d={0.95} rotY={Math.PI / 2} monitors={1} />
        <StorageCabinet mats={mats} x={-10.6} z={-4.6} w={1.8} h={1.1} d={0.6} />
        <InteriorPlant mats={mats} x={-11.0} z={4.7} scale={0.95} />

        {/* Center-Left Open Workstation Rows */}
        <WorkstationDesk mats={mats} x={-3.0} z={-1.6} w={3.8} d={1.1} rotY={0} monitors={3} />
        <WorkstationDesk mats={mats} x={-2.6} z={2.1} w={4.2} d={1.1} rotY={0} monitors={3} />
        <StorageCabinet mats={mats} x={-4.8} z={-4.9} w={2.2} h={1.35} d={0.55} />
        <StorageCabinet mats={mats} x={0.4} z={-4.9} w={2.2} h={1.35} d={0.55} />
        <InteriorPlant mats={mats} x={1.6} z={-4.7} scale={1.05} />

        {/* Center-Right Verified Ready Desk Zone (Emerald Checkmark Pad + Halo) */}
        <mesh position={[5.4, 0.03, -0.45]} material={mats.verifiedPad} receiveShadow>
          <boxGeometry args={[2.65, 0.06, 2.35]} />
        </mesh>
        <mesh position={[5.4, 0.048, -0.45]} rotation={[-Math.PI / 2, 0, Math.PI / 4]}>
          <ringGeometry args={[1.48, 1.72, 4]} />
          <meshBasicMaterial color="#22c55e" transparent opacity={0.38} side={THREE.DoubleSide} />
        </mesh>
        <WorkstationDesk mats={mats} x={5.4} z={-2.5} w={2.6} d={0.95} rotY={0} monitors={2} />
        <StorageCabinet mats={mats} x={8.5} z={-2.4} w={1.4} h={1.1} d={0.65} rotY={Math.PI / 2} />

        {/* Front-Right Main Meeting Hub / Ops Reception */}
        <WorkstationDesk mats={mats} x={5.6} z={4.6} w={3.4} d={1.1} rotY={0} monitors={2} />
        <WorkstationDesk mats={mats} x={9.1} z={4.1} w={2.2} d={0.95} rotY={-Math.PI / 2} monitors={1} />
        <StorageCabinet mats={mats} x={2.5} z={5.2} w={1.5} h={0.95} d={0.6} />
        <InteriorPlant mats={mats} x={10.2} z={6.1} scale={1.0} />

        {renderFloorOverlay(0)}
      </group>

      {/* =====================================================================
          LEVEL 2 — MEZZANINE / CORE FLOOR (Design Studio, Collaboration Hub, Focus Suite)
          ===================================================================== */}
      <group
        ref={(el) => {
          floorGroupRefs.current[1] = el;
        }}
        position={[0, FLOOR_HEIGHT, 0]}
        visible={isFloorVisible(1)}
      >
        <ArchitecturalSlab mats={mats} x={-1.6} z={-0.6} w={19.8} d={10.2} />
        <ArchitecturalSlab mats={mats} x={6.4} z={0.9} w={6.8} d={6.2} />

        {/* Rear & Cutaway Structural Walls */}
        <ArchitecturalWall mats={mats} x={-1.8} z={-5.55} w={19.6} d={0.34} h={3.25} />
        <ArchitecturalWall mats={mats} x={-11.35} z={-1.6} w={0.34} d={8.2} h={3.25} />
        <ArchitecturalWall mats={mats} x={-3.2} z={-1.8} w={0.24} d={3.4} h={3.22} />
        <ArchitecturalWall mats={mats} x={3.2} z={-3.4} w={0.24} d={4.2} h={3.22} />

        {/* Glass Focus Suite Partitions */}
        <GlassPartition mats={mats} x={3.2} z={0.8} length={4.2} rotY={Math.PI / 2} h={2.85} />
        <GlassPartition mats={mats} x={6.4} z={-2.0} length={5.6} rotY={0} h={2.85} />

        {/* West Mezzanine Product Design Studio */}
        <WorkstationDesk mats={mats} x={-8.3} z={-1.2} w={3.0} d={1.0} rotY={0.12} monitors={2} />
        <StorageCabinet mats={mats} x={-10.5} z={-4.5} w={1.6} h={1.2} d={0.6} />
        <LoungeSofa mats={mats} x={-8.2} z={2.9} rotY={Math.PI} />
        <InteriorPlant mats={mats} x={-10.6} z={2.8} scale={0.95} />

        {/* Central Collaboration Hub (Hero Conference Table + Wall Telemetry Screen) */}
        <ConferenceTable mats={mats} x={-1.2} z={0.8} w={4.2} d={1.85} rotY={0} />
        <WallTelemetryBoard mats={mats} x={-1.2} z={-5.3} w={3.2} h={1.45} rotY={0} />
        <InteriorPlant mats={mats} x={2.4} z={-4.7} scale={0.95} />

        {/* East Glass Focus & Cloud Ops Suite */}
        <WorkstationDesk mats={mats} x={5.6} z={1.4} w={3.5} d={1.05} rotY={0} monitors={2} />
        <WorkstationDesk mats={mats} x={6.8} z={-3.6} w={2.6} d={0.95} rotY={0} monitors={2} />
        <InteriorPlant mats={mats} x={9.1} z={3.2} scale={0.9} />

        {renderFloorOverlay(1)}
      </group>

      {/* =====================================================================
          LEVEL 3 — UPPER DECK (Observation Deck, Analytics Suite, Executive Office)
          ===================================================================== */}
      <group
        ref={(el) => {
          floorGroupRefs.current[2] = el;
        }}
        position={[0, FLOOR_HEIGHT * 2, 0]}
        visible={isFloorVisible(2)}
      >
        <ArchitecturalSlab mats={mats} x={-8.4} z={-2.4} w={6.2} d={6.4} />
        <ArchitecturalSlab mats={mats} x={0.4} z={-3.4} w={11.4} d={4.8} />
        <ArchitecturalSlab mats={mats} x={7.6} z={-1.3} w={6.4} d={6.8} />

        {/* Crisp Upper Parapets & Cutaway Walls */}
        <ArchitecturalWall mats={mats} x={-8.4} z={-5.5} w={6.2} d={0.3} h={2.2} />
        <ArchitecturalWall mats={mats} x={-11.35} z={-2.4} w={0.3} d={6.4} h={2.2} />
        <ArchitecturalWall mats={mats} x={0.4} z={-5.65} w={11.4} d={0.34} h={3.15} />
        <ArchitecturalWall mats={mats} x={7.6} z={-4.55} w={6.4} d={0.34} h={2.85} />
        <ArchitecturalWall mats={mats} x={10.65} z={-1.3} w={0.34} d={6.8} h={2.85} />
        <GlassPartition mats={mats} x={4.5} z={-1.4} length={5.8} rotY={Math.PI / 2} h={2.55} />

        {/* Top-Left Observation Deck */}
        <StorageCabinet mats={mats} x={-9.8} z={-4.4} w={1.8} h={0.95} d={0.65} />
        <LoungeSofa mats={mats} x={-8.4} z={-3.9} rotY={0} />
        <InteriorPlant mats={mats} x={-6.1} z={-4.6} scale={0.95} />

        {/* Back-Center Analytics Command Suite */}
        <WorkstationDesk mats={mats} x={0.2} z={-3.2} w={4.2} d={1.05} rotY={0} monitors={3} />
        <WallTelemetryBoard mats={mats} x={-1.4} z={-5.42} w={2.2} h={1.25} rotY={0} />
        <WallTelemetryBoard mats={mats} x={2.1} z={-5.42} w={2.2} h={1.25} rotY={0} />

        {/* Top-Right Executive Office Deck */}
        <WorkstationDesk
          mats={mats}
          x={7.5}
          z={-1.6}
          w={3.1}
          d={1.1}
          rotY={0}
          monitors={2}
          executive
        />
        <StorageCabinet mats={mats} x={9.8} z={-3.4} w={1.2} h={1.15} d={0.55} rotY={Math.PI / 2} />
        <InteriorPlant mats={mats} x={9.8} z={1.2} scale={1.05} />

        {renderFloorOverlay(2)}
      </group>
    </group>
  );
}
