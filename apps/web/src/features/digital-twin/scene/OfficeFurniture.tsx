import { memo } from 'react';
import type { ArchitecturalMaterialSet } from './architecturalMaterials';

interface MatProp {
  readonly mats: ArchitecturalMaterialSet;
}

export const ArchitecturalSlab = memo(function ArchitecturalSlab({
  mats,
  x,
  z,
  w,
  d,
  thickness = 0.28,
}: MatProp & { x: number; z: number; w: number; d: number; thickness?: number }) {
  return (
    <group>
      <mesh
        position={[x, -thickness / 2, z]}
        material={mats.floorSlab}
        castShadow
        receiveShadow
      >
        <boxGeometry args={[w, thickness, d]} />
      </mesh>
      <mesh position={[x, -thickness + 0.025, z]} material={mats.slabEdge} receiveShadow>
        <boxGeometry args={[w + 0.06, 0.05, d + 0.06]} />
      </mesh>
    </group>
  );
});

export const ArchitecturalWall = memo(function ArchitecturalWall({
  mats,
  x,
  z,
  w,
  d,
  h = 3.22,
  accent = false,
}: MatProp & { x: number; z: number; w: number; d: number; h?: number; accent?: boolean }) {
  return (
    <group>
      <mesh
        position={[x, h / 2, z]}
        material={accent ? mats.accentWall : mats.wall}
        castShadow
        receiveShadow
      >
        <boxGeometry args={[w, h, d]} />
      </mesh>
      <mesh position={[x, h + 0.025, z]} material={mats.wallCap} receiveShadow>
        <boxGeometry args={[w + 0.02, 0.05, d + 0.02]} />
      </mesh>
    </group>
  );
});

export const GlassPartition = memo(function GlassPartition({
  mats,
  x,
  z,
  length,
  rotY = 0,
  h = 2.85,
}: MatProp & { x: number; z: number; length: number; rotY?: number; h?: number }) {
  const posts = Math.max(2, Math.round(length / 2.2) + 1);
  return (
    <group position={[x, 0, z]} rotation={[0, rotY, 0]}>
      <mesh position={[0, h / 2, 0]} material={mats.glass}>
        <boxGeometry args={[length, h - 0.14, 0.05]} />
      </mesh>
      <mesh position={[0, h - 0.035, 0]} material={mats.mullion}>
        <boxGeometry args={[length, 0.07, 0.09]} />
      </mesh>
      <mesh position={[0, 0.035, 0]} material={mats.mullion}>
        <boxGeometry args={[length, 0.07, 0.09]} />
      </mesh>
      {Array.from({ length: posts }).map((_, i) => {
        const px = -length / 2 + (length * i) / (posts - 1);
        return (
          <mesh key={i} position={[px, h / 2, 0]} material={mats.mullion} castShadow>
            <boxGeometry args={[0.06, h, 0.09]} />
          </mesh>
        );
      })}
    </group>
  );
});

export const OfficeChair = memo(function OfficeChair({
  mats,
  x,
  z,
  rotY = 0,
}: MatProp & { x: number; z: number; rotY?: number }) {
  return (
    <group position={[x, 0, z]} rotation={[0, rotY, 0]}>
      <mesh position={[0, 0.03, 0]} material={mats.chairDark}>
        <cylinderGeometry args={[0.24, 0.28, 0.06, 8]} />
      </mesh>
      <mesh position={[0, 0.23, 0]} material={mats.chairDark}>
        <cylinderGeometry args={[0.04, 0.04, 0.4, 8]} />
      </mesh>
      <mesh position={[0, 0.45, 0]} material={mats.chairSlate} castShadow receiveShadow>
        <boxGeometry args={[0.46, 0.07, 0.44]} />
      </mesh>
      <mesh position={[0, 0.72, -0.2]} material={mats.chairSlate} castShadow>
        <boxGeometry args={[0.44, 0.48, 0.07]} />
      </mesh>
    </group>
  );
});

export const WorkstationDesk = memo(function WorkstationDesk({
  mats,
  x,
  z,
  w = 2.0,
  d = 0.9,
  rotY = 0,
  monitors = 2,
  withChairs = true,
  executive = false,
}: MatProp & {
  x: number;
  z: number;
  w?: number;
  d?: number;
  rotY?: number;
  monitors?: number;
  withChairs?: boolean;
  executive?: boolean;
}) {
  const monitorSpacing = monitors > 0 ? w / (monitors + 0.6) : 0;
  const chairCount = withChairs ? Math.max(1, Math.min(monitors || 1, 3)) : 0;
  const chairSpacing = chairCount > 0 ? w / (chairCount + 0.4) : 0;

  return (
    <group position={[x, 0, z]} rotation={[0, rotY, 0]}>
      <mesh
        position={[0, 0.74, 0]}
        material={executive ? mats.deskExecutive : mats.deskWhite}
        castShadow
        receiveShadow
      >
        <boxGeometry args={[w, 0.07, d]} />
      </mesh>
      <mesh position={[-w / 2 + 0.08, 0.36, 0]} material={mats.cabinet} castShadow>
        <boxGeometry args={[0.08, 0.72, d - 0.08]} />
      </mesh>
      <mesh position={[w / 2 - 0.08, 0.36, 0]} material={mats.cabinet} castShadow>
        <boxGeometry args={[0.08, 0.72, d - 0.08]} />
      </mesh>
      <mesh position={[0, 0.5, -d / 2 + 0.08]} material={mats.wall}>
        <boxGeometry args={[w - 0.16, 0.42, 0.05]} />
      </mesh>

      {Array.from({ length: monitors }).map((_, i) => {
        const mx = monitors === 1 ? 0 : -((monitors - 1) * monitorSpacing) / 2 + i * monitorSpacing;
        return (
          <group key={i}>
            <mesh position={[mx, 0.86, -d * 0.18]} material={mats.monitorFrame}>
              <boxGeometry args={[0.06, 0.18, 0.06]} />
            </mesh>
            <mesh position={[mx, 1.04, -d * 0.18]} material={mats.monitorFrame} castShadow>
              <boxGeometry args={[0.56, 0.34, 0.04]} />
            </mesh>
            <mesh position={[mx, 1.04, -d * 0.18 + 0.022]} material={mats.monitorScreen}>
              <boxGeometry args={[0.51, 0.29, 0.01]} />
            </mesh>
            <mesh position={[mx, 0.785, d * 0.14]} material={mats.chairDark}>
              <boxGeometry args={[0.32, 0.02, 0.12]} />
            </mesh>
          </group>
        );
      })}

      {Array.from({ length: chairCount }).map((_, i) => {
        const cx =
          chairCount === 1 ? 0 : -((chairCount - 1) * chairSpacing) / 2 + i * chairSpacing;
        return <OfficeChair key={i} mats={mats} x={cx} z={d * 0.58} rotY={Math.PI} />;
      })}
    </group>
  );
});

export const ConferenceTable = memo(function ConferenceTable({
  mats,
  x,
  z,
  w = 3.6,
  d = 1.65,
  rotY = 0,
}: MatProp & { x: number; z: number; w?: number; d?: number; rotY?: number }) {
  const cols = Math.max(2, Math.floor(w / 1.15));
  return (
    <group position={[x, 0, z]} rotation={[0, rotY, 0]}>
      <mesh position={[0, 0.75, 0]} material={mats.deskWhite} castShadow receiveShadow>
        <boxGeometry args={[w, 0.09, d]} />
      </mesh>
      <mesh position={[-w * 0.3, 0.36, 0]} material={mats.cabinet} castShadow>
        <boxGeometry args={[0.22, 0.72, d * 0.55]} />
      </mesh>
      <mesh position={[w * 0.3, 0.36, 0]} material={mats.cabinet} castShadow>
        <boxGeometry args={[0.22, 0.72, d * 0.55]} />
      </mesh>
      <mesh position={[0, 0.8, 0]} material={mats.chairSlate}>
        <boxGeometry args={[w * 0.65, 0.015, 0.16]} />
      </mesh>

      {Array.from({ length: cols }).map((_, i) => {
        const cx = -((cols - 1) * 1.05) / 2 + i * 1.05;
        return (
          <group key={i}>
            <OfficeChair mats={mats} x={cx} z={d / 2 + 0.38} rotY={Math.PI} />
            <OfficeChair mats={mats} x={cx} z={-d / 2 - 0.38} rotY={0} />
          </group>
        );
      })}

      {[-0.85, 0.75].map((lx) => (
        <group key={lx}>
          <mesh position={[lx, 0.81, 0.38]} material={mats.chairDark}>
            <boxGeometry args={[0.36, 0.02, 0.25]} />
          </mesh>
          <mesh position={[lx, 0.92, 0.26]} rotation={[-0.25, 0, 0]} material={mats.monitorFrame}>
            <boxGeometry args={[0.36, 0.24, 0.02]} />
          </mesh>
        </group>
      ))}
    </group>
  );
});

export const StorageCabinet = memo(function StorageCabinet({
  mats,
  x,
  z,
  w = 1.4,
  h = 1.15,
  d = 0.55,
  rotY = 0,
}: MatProp & { x: number; z: number; w?: number; h?: number; d?: number; rotY?: number }) {
  return (
    <group position={[x, 0, z]} rotation={[0, rotY, 0]}>
      <mesh position={[0, h / 2, 0]} material={mats.cabinet} castShadow receiveShadow>
        <boxGeometry args={[w, h, d]} />
      </mesh>
      <mesh position={[0, h + 0.02, 0]} material={mats.deskWhite}>
        <boxGeometry args={[w + 0.02, 0.04, d + 0.02]} />
      </mesh>
    </group>
  );
});

export const WallTelemetryBoard = memo(function WallTelemetryBoard({
  mats,
  x,
  z,
  w = 2.4,
  h = 1.25,
  rotY = 0,
}: MatProp & { x: number; z: number; w?: number; h?: number; rotY?: number }) {
  return (
    <group position={[x, 1.85, z]} rotation={[0, rotY, 0]}>
      <mesh material={mats.monitorFrame}>
        <boxGeometry args={[w, h, 0.06]} />
      </mesh>
      <mesh position={[0, 0, 0.032]} material={mats.monitorScreen}>
        <boxGeometry args={[w - 0.12, h - 0.12, 0.02]} />
      </mesh>
    </group>
  );
});

export const InteriorPlant = memo(function InteriorPlant({
  mats,
  x,
  z,
  scale = 1,
}: MatProp & { x: number; z: number; scale?: number }) {
  return (
    <group position={[x, 0, z]} scale={scale}>
      <mesh position={[0, 0.24, 0]} material={mats.plantPot} castShadow receiveShadow>
        <cylinderGeometry args={[0.25, 0.19, 0.48, 12]} />
      </mesh>
      <mesh position={[0, 0.62, 0]} material={mats.plantLeafDeep} castShadow>
        <dodecahedronGeometry args={[0.28, 0]} />
      </mesh>
      <mesh position={[0.12, 0.85, 0.08]} material={mats.plantLeaf} castShadow>
        <dodecahedronGeometry args={[0.22, 0]} />
      </mesh>
      <mesh position={[-0.12, 0.78, -0.06]} material={mats.plantLeaf} castShadow>
        <dodecahedronGeometry args={[0.2, 0]} />
      </mesh>
    </group>
  );
});

export const LoungeSofa = memo(function LoungeSofa({
  mats,
  x,
  z,
  rotY = 0,
}: MatProp & { x: number; z: number; rotY?: number }) {
  return (
    <group position={[x, 0, z]} rotation={[0, rotY, 0]}>
      <mesh position={[0, 0.22, 0]} material={mats.loungeFabric} castShadow receiveShadow>
        <boxGeometry args={[1.95, 0.34, 0.78]} />
      </mesh>
      <mesh position={[0, 0.56, -0.3]} material={mats.loungeFabric} castShadow>
        <boxGeometry args={[1.95, 0.44, 0.18]} />
      </mesh>
      <mesh position={[-0.9, 0.42, 0.04]} material={mats.loungeFabric} castShadow>
        <boxGeometry args={[0.16, 0.28, 0.7]} />
      </mesh>
      <mesh position={[0.9, 0.42, 0.04]} material={mats.loungeFabric} castShadow>
        <boxGeometry args={[0.16, 0.28, 0.7]} />
      </mesh>
      {/* Minimalist side coffee table */}
      <mesh position={[0, 0.28, 0.82]} material={mats.deskWhite} castShadow receiveShadow>
        <boxGeometry args={[1.1, 0.06, 0.52]} />
      </mesh>
      <mesh position={[-0.44, 0.14, 0.82]} material={mats.chairDark}>
        <cylinderGeometry args={[0.03, 0.03, 0.26, 8]} />
      </mesh>
      <mesh position={[0.44, 0.14, 0.82]} material={mats.chairDark}>
        <cylinderGeometry args={[0.03, 0.03, 0.26, 8]} />
      </mesh>
    </group>
  );
});
