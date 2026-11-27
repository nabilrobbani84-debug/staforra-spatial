export const HORIZON_GRID_VERTEX = /* glsl */ `
  varying vec3 vWorldPos;

  void main() {
    vec4 worldPosition = modelMatrix * vec4(position, 1.0);
    vWorldPos = worldPosition.xyz;
    gl_Position = projectionMatrix * viewMatrix * worldPosition;
  }
`;

export const HORIZON_GRID_FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform float uMotionFactor;
  uniform vec3 uMinorColor;
  uniform vec3 uMajorColor;
  uniform vec3 uAxisPrimary;
  uniform vec3 uAxisSecondary;

  varying vec3 vWorldPos;

  float gridLine(vec2 coord, float scale, float lineWidth) {
    vec2 scaled = coord / scale;
    vec2 grid = abs(fract(scaled - 0.5) - 0.5) / max(fwidth(scaled), vec2(0.0001));
    float line = min(grid.x, grid.y);
    return 1.0 - min(line / lineWidth, 1.0);
  }

  void main() {
    vec2 pos = vWorldPos.xz;
    float dist = length(pos);
    float fade = 1.0 - smoothstep(26.0, 92.0, dist);
    if (fade <= 0.002) discard;

    float minor = gridLine(pos, 2.0, 1.0) * 0.24;
    float major = gridLine(pos, 10.0, 1.25) * 0.42;

    float axisX = (1.0 - smoothstep(0.0, 0.09, abs(pos.y))) * 0.45;
    float axisZ = (1.0 - smoothstep(0.0, 0.09, abs(pos.x))) * 0.45;

    // Subtle radial telemetry sweep wave (disabled cleanly when uMotionFactor == 0)
    float sweepWave = 0.0;
    if (uMotionFactor > 0.01) {
      float waveRadius = mod(uTime * 6.0, 72.0);
      sweepWave = exp(-pow(dist - waveRadius, 2.0) * 0.14) * 0.22 * uMotionFactor;
    }

    vec3 color = uMinorColor * minor + uMajorColor * major;
    color += uAxisPrimary * axisX + uAxisSecondary * axisZ;
    color += uAxisSecondary * sweepWave * (minor + major + 0.15);

    float alpha = clamp((minor + major + axisX + axisZ + sweepWave * 0.5) * fade, 0.0, 0.85);
    if (alpha < 0.01) discard;

    gl_FragColor = vec4(color, alpha);
  }
`;

export const CAPACITY_RING_VERTEX = /* glsl */ `
  attribute vec3 aRingColor;
  attribute float aFillRatio;
  attribute float aDimAlpha;
  attribute float aPulseSpeed;

  varying vec2 vUv;
  varying vec3 vRingColor;
  varying float vFillRatio;
  varying float vDimAlpha;
  varying float vPulseSpeed;

  void main() {
    vUv = uv;
    vRingColor = aRingColor;
    vFillRatio = aFillRatio;
    vDimAlpha = aDimAlpha;
    vPulseSpeed = aPulseSpeed;

    vec4 mvPosition = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mvPosition;
  }
`;

export const CAPACITY_RING_FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform float uMotionFactor;

  varying vec2 vUv;
  varying vec3 vRingColor;
  varying float vFillRatio;
  varying float vDimAlpha;
  varying float vPulseSpeed;

  const float PI = 3.14159265359;
  const float TWO_PI = 6.28318530718;

  void main() {
    vec2 centered = vUv * 2.0 - 1.0;
    float r = length(centered);

    // Crisp anti-aliased radial ring band
    float outerMask = 1.0 - smoothstep(0.92, 0.98, r);
    float innerMask = smoothstep(0.68, 0.74, r);
    float ringMask = outerMask * innerMask;
    if (ringMask < 0.01) discard;

    float angle = atan(centered.y, centered.x);
    float normAngle = fract((angle + PI * 0.5) / TWO_PI);
    float clampedFill = clamp(vFillRatio, 0.05, 1.0);

    float activeArc = step(normAngle, clampedFill);
    float pulse = 1.0 + 0.25 * sin(uTime * vPulseSpeed) * uMotionFactor * step(0.1, vPulseSpeed);

    vec3 trackColor = vec3(0.11, 0.16, 0.26);
    vec3 finalColor = mix(trackColor, vRingColor * (1.15 * pulse), activeArc);
    float finalAlpha = ringMask * mix(0.28, 0.92, activeArc) * vDimAlpha;

    gl_FragColor = vec4(finalColor, finalAlpha);
  }
`;
