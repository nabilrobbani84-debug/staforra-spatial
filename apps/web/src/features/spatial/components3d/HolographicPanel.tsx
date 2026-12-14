import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';

interface HolographicPanelProps {
  position: [number, number, number];
  rotation?: [number, number, number];
  title: string;
  metric: string;
  subtitle?: string;
  accentColor?: string;
  reducedMotion?: boolean;
  onClick?: () => void;
}

/**
 * Floating translucent smoked-glass holographic display framed by brushed aluminum rails.
 * Uses a high-DPI CanvasTexture readout plane for crisp PBR rendering with zero React 19 portal races.
 */
export function HolographicPanel({
  position,
  rotation = [0, 0, 0],
  title,
  metric,
  subtitle,
  accentColor = '#4ADFFF',
  reducedMotion = false,
  onClick,
}: HolographicPanelProps) {
  const groupRef = useRef<THREE.Group>(null);

  const readoutTexture = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 280;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.clearRect(0, 0, 512, 280);
      ctx.font = '600 26px "JetBrains Mono", monospace';
      ctx.fillStyle = '#94a3b8';
      ctx.fillText(title.toUpperCase(), 32, 68);

      ctx.font = '800 72px "JetBrains Mono", monospace';
      ctx.fillStyle = accentColor;
      ctx.fillText(metric, 32, 162);

      if (subtitle) {
        ctx.font = '500 24px Inter, system-ui, sans-serif';
        ctx.fillStyle = '#cbd5e8';
        ctx.fillText(subtitle, 32, 224);
      }
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }, [title, metric, subtitle, accentColor]);

  useEffect(() => {
    return () => {
      readoutTexture.dispose();
    };
  }, [readoutTexture]);

  useFrame((state) => {
    if (reducedMotion || !groupRef.current) return;
    groupRef.current.position.y =
      position[1] + Math.sin(state.clock.elapsedTime * 1.3 + position[0]) * 0.14;
  });

  return (
    <group
      ref={groupRef}
      position={position}
      rotation={rotation}
      onClick={(e) => {
        if (!onClick) return;
        e.stopPropagation();
        onClick();
      }}
    >
      {/* Smoked Holographic Glass Pane */}
      <mesh>
        <boxGeometry args={[2.3, 1.25, 0.035]} />
        <meshPhysicalMaterial
          color="#0B1930"
          emissive={accentColor}
          emissiveIntensity={0.16}
          metalness={0.12}
          roughness={0.08}
          clearcoat={1.0}
          transparent
          opacity={0.56}
        />
      </mesh>

      {/* Crisp CanvasTexture Telemetry Readout */}
      <mesh position={[0, 0, 0.025]}>
        <planeGeometry args={[2.16, 1.16]} />
        <meshBasicMaterial map={readoutTexture} transparent depthWrite={false} />
      </mesh>

      {/* Brushed Aluminum Top & Bottom Architectural Rails */}
      <mesh position={[0, 0.65, 0]}>
        <boxGeometry args={[2.42, 0.055, 0.075]} />
        <meshPhysicalMaterial color="#B8C7DB" metalness={0.94} roughness={0.2} envMapIntensity={1.6} />
      </mesh>
      <mesh position={[0, -0.65, 0]}>
        <boxGeometry args={[2.42, 0.055, 0.075]} />
        <meshPhysicalMaterial color="#B8C7DB" metalness={0.94} roughness={0.2} envMapIntensity={1.6} />
      </mesh>

      {/* Thin Emissive Top Edge Strip */}
      <mesh position={[0, 0.68, 0.03]}>
        <boxGeometry args={[1.4, 0.018, 0.02]} />
        <meshBasicMaterial color={accentColor} toneMapped={false} />
      </mesh>
    </group>
  );
}
