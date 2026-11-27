import { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import gsap from 'gsap';
import { Play, RotateCcw, Sparkles, Zap } from 'lucide-react';
import { Badge, Button, DataCard, OrbitalSpinner } from '@/components/ui';
import { bindScrollReveal } from '@/lib/motion/gsapUtils';
import { PageTransition } from '@/lib/motion/PageTransition';
import { createStaggerContainer, createStaggerItem } from '@/lib/motion/presets';
import { useReducedMotionPreference } from '@/lib/motion/useReducedMotionPreference';
import { useAppStore } from '@/stores/appStore';

const MOTION_PRINCIPLES = [
  {
    code: '01',
    title: 'Page & Route Transitions',
    engine: 'Motion for React',
    detail: '280ms enterprise cubic-bezier [0.22, 1, 0.36, 1] vertical micro-glide without layout jitter.',
  },
  {
    code: '02',
    title: 'Sidebar & Drawer Choreography',
    engine: 'Motion for React',
    detail: '240ms deterministic width interpolation (260px <-> 72px) synced with icon tooltips.',
  },
  {
    code: '03',
    title: 'Interruptible 3D Camera Flights',
    engine: 'GSAP Timeline',
    detail: '780ms power3.inOut dual-target camera/OrbitControls tween killed immediately on user pointerdown.',
  },
  {
    code: '04',
    title: 'Scroll-Triggered Section Reveals',
    engine: 'GSAP ScrollTrigger',
    detail: 'One-shot viewport reveals with transform cleanup so glass backdrop-filter remains sharp.',
  },
] as const;

export function MotionSystemPage() {
  const reducedMotion = useReducedMotionPreference();
  const reducedMotionSetting = useAppStore((s) => s.reducedMotionSetting);
  const setReducedMotionSetting = useAppStore((s) => s.setReducedMotionSetting);

  const [staggerKey, setStaggerKey] = useState(0);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const cameraDotRef = useRef<HTMLDivElement>(null);
  const cameraTrackRef = useRef<HTMLDivElement>(null);

  // Bind real GSAP ScrollTrigger reveals
  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    return bindScrollReveal(el, '[data-scroll-reveal]', reducedMotion);
  }, [reducedMotion]);

  const replayCameraCurve = () => {
    const dot = cameraDotRef.current;
    const track = cameraTrackRef.current;
    if (!dot || !track) return;
    const maxX = Math.max(0, track.clientWidth - dot.clientWidth - 8);
    gsap.killTweensOf(dot);

    if (reducedMotion) {
      gsap.set(dot, { x: maxX });
      return;
    }

    gsap.fromTo(
      dot,
      { x: 0 },
      {
        x: maxX,
        duration: 0.78,
        ease: 'power3.inOut',
        yoyo: true,
        repeat: 1,
        repeatDelay: 0.2,
      },
    );
  };

  return (
    <PageTransition className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <Badge variant="primary" dot>
            Motion + GSAP Architecture
          </Badge>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-[#F4F6FC] sm:text-3xl">
            Enterprise Motion &amp; Choreography Lab
          </h1>
          <p className="mt-1 max-w-2xl text-xs leading-relaxed text-[#8D9AB2]">
            Purposeful kinetic feedback powered by Motion for React and GSAP ScrollTrigger, with
            unified reduced-motion compliance across DOM and WebGL layers.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant={reducedMotion ? 'cyan' : 'outline'}
            size="sm"
            onClick={() => setReducedMotionSetting(reducedMotion ? 'off' : 'on')}
          >
            <Zap className="h-3.5 w-3.5" />
            Reduced Motion: {reducedMotion ? 'ON' : 'OFF'} ({reducedMotionSetting})
          </Button>
        </div>
      </div>

      {/* Interactive Motion Stagger Grid */}
      <DataCard
        title="Staggered Micro-Interaction Reveal"
        subtitle="Hover cards for subtle elevation lift • Click Replay to re-run Motion stagger"
        accent="primary"
        badge={
          <Button variant="secondary" size="sm" onClick={() => setStaggerKey((k) => k + 1)}>
            <RotateCcw className="h-3.5 w-3.5" />
            Replay
          </Button>
        }
      >
        <motion.div
          key={`${staggerKey}-${reducedMotion}`}
          variants={createStaggerContainer(reducedMotion, 0.06)}
          initial="initial"
          animate="animate"
          className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4"
        >
          {MOTION_PRINCIPLES.map((item) => (
            <motion.div
              key={item.code}
              variants={createStaggerItem(reducedMotion)}
              whileHover={reducedMotion ? undefined : { y: -3, transition: { duration: 0.18 } }}
              className="rounded-[var(--radius-md)] border border-[rgba(148,163,204,0.16)] bg-[#0A0F1D]/80 p-4 transition-colors hover:border-[#7867FF]/45"
            >
              <div className="flex items-center justify-between">
                <span className="font-mono-tech text-xs font-bold text-[#7867FF]">{item.code}</span>
                <Badge variant="outline">{item.engine}</Badge>
              </div>
              <h3 className="mt-3 text-sm font-semibold text-[#F4F6FC]">{item.title}</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-[#8D9AB2]">{item.detail}</p>
            </motion.div>
          ))}
        </motion.div>
      </DataCard>

      {/* GSAP Camera Curve + Loading Animations */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <DataCard
          title="GSAP Camera Flight Curve (power3.inOut • 780ms)"
          subtitle="Same easing profile driving SpatialCameraRig transitions"
          accent="cyan"
          className="lg:col-span-8"
          badge={
            <Button variant="cyan" size="sm" onClick={replayCameraCurve}>
              <Play className="h-3.5 w-3.5" />
              Simulate Flight
            </Button>
          }
        >
          <div className="space-y-3">
            <div
              ref={cameraTrackRef}
              className="relative flex h-14 items-center rounded-[var(--radius-md)] border border-[rgba(148,163,204,0.18)] bg-[#080B14] px-1"
            >
              <div
                ref={cameraDotRef}
                className="flex h-10 w-24 items-center justify-center rounded-[var(--radius-sm)] border border-[#25D9E8]/55 bg-[#25D9E8]/20 font-mono-tech text-[11px] font-semibold text-[#7CF0FA] shadow-[0_0_20px_rgba(37,217,232,0.3)]"
              >
                CAM RIG
              </div>
            </div>
            <p className="text-xs text-[#8D9AB2]">
              When Reduced Motion is active, camera rigs execute zero-duration coordinate snaps
              rather than continuous orbital interpolation.
            </p>
          </div>
        </DataCard>

        <DataCard
          title="Loading & Micro-Motion"
          subtitle="Reduced-motion safe indicators"
          accent="success"
          className="lg:col-span-4"
        >
          <div className="flex h-full flex-col items-center justify-center py-4">
            <OrbitalSpinner size="lg" label="Spatial Pipeline Ready" />
          </div>
        </DataCard>
      </div>

      {/* GSAP ScrollTrigger Reveals */}
      <div ref={scrollContainerRef} className="space-y-3">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-[#25D9E8]" />
          <h2 className="text-sm font-semibold uppercase tracking-[0.08em] text-[#8D9AB2]">
            GSAP ScrollTrigger Revealed Architecture Bands
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {[
            {
              title: 'Zero Per-Frame React Re-renders',
              body: 'All Three.js animation ticks mutate matrices and shader uniforms directly on GPU refs without calling setState.',
            },
            {
              title: 'GPU-Safe Backdrop Layers',
              body: 'ScrollTrigger clears inline transforms after entrance so glass backdrop-filter compositing stays crisp on Chromium & Safari.',
            },
            {
              title: 'Global Accessibility Sync',
              body: 'A single data-reduced-motion attribute synchronizes CSS keyframes, Motion springs, GSAP timelines, and GLSL pulse shaders.',
            },
          ].map((card) => (
            <div
              key={card.title}
              data-scroll-reveal
              className="glass-card rounded-[var(--radius-lg)] p-5"
            >
              <h3 className="text-sm font-semibold text-[#F4F6FC]">{card.title}</h3>
              <p className="mt-2 text-xs leading-relaxed text-[#8D9AB2]">{card.body}</p>
            </div>
          ))}
        </div>
      </div>
    </PageTransition>
  );
}
