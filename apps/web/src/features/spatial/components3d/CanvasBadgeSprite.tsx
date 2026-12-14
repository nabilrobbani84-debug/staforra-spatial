import { useEffect, useMemo } from 'react';
import * as THREE from 'three';

interface CanvasBadgeSpriteProps {
  readonly position: [number, number, number];
  readonly label: string;
  readonly subLabel?: string;
  readonly accentColor: string;
  readonly scale?: [number, number, number];
}

/**
 * Pure Three.js high-DPI CanvasTexture sprite badge.
 * Avoids React 19 synchronous unmount race conditions triggered by Drei <Html> portals.
 */
export function CanvasBadgeSprite({
  position,
  label,
  subLabel,
  accentColor,
  scale = [2.8, 0.72, 1],
}: CanvasBadgeSpriteProps) {
  const texture = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.clearRect(0, 0, 512, 128);

      // Glass pill background
      const r = 28;
      ctx.beginPath();
      ctx.roundRect(14, 22, 484, 84, r);
      ctx.fillStyle = 'rgba(11, 19, 31, 0.88)';
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.34)';
      ctx.stroke();

      // Status dot
      ctx.beginPath();
      ctx.arc(54, 64, 10, 0, Math.PI * 2);
      ctx.fillStyle = accentColor;
      ctx.fill();

      // Primary label
      ctx.font = '700 28px Inter, system-ui, sans-serif';
      ctx.fillStyle = '#f4f7fc';
      ctx.textBaseline = 'middle';
      ctx.fillText(label.slice(0, 22), 78, subLabel ? 52 : 64);

      if (subLabel) {
        ctx.font = '500 20px "JetBrains Mono", monospace';
        ctx.fillStyle = '#94a3b8';
        ctx.fillText(subLabel.slice(0, 28), 78, 84);
      }
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }, [label, subLabel, accentColor]);

  useEffect(() => {
    return () => {
      texture.dispose();
    };
  }, [texture]);

  return (
    <sprite position={position} scale={scale}>
      <spriteMaterial map={texture} transparent depthWrite={false} />
    </sprite>
  );
}
