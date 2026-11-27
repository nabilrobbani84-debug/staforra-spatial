import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

let registered = false;

export function ensureGsapPlugins(): void {
  if (!registered && typeof window !== 'undefined') {
    gsap.registerPlugin(ScrollTrigger);
    registered = true;
  }
}

export interface Vector3Like {
  x: number;
  y: number;
  z: number;
}

export interface CameraFlightOptions {
  duration?: number;
  ease?: string;
  reducedMotion?: boolean;
  onUpdate?: () => void;
  onComplete?: () => void;
}

/**
 * Smooth, interruptible GSAP timeline transitioning camera position and OrbitControls target.
 * Respects reduced-motion by snapping cleanly without motion sickness.
 */
export function runCameraTransition(
  cameraPos: Vector3Like,
  controlsTarget: Vector3Like,
  destinationPos: Vector3Like,
  destinationTarget: Vector3Like,
  options: CameraFlightOptions = {},
): gsap.core.Timeline | null {
  const {
    duration = 0.78,
    ease = 'power3.inOut',
    reducedMotion = false,
    onUpdate,
    onComplete,
  } = options;

  if (reducedMotion || duration <= 0) {
    cameraPos.x = destinationPos.x;
    cameraPos.y = destinationPos.y;
    cameraPos.z = destinationPos.z;
    controlsTarget.x = destinationTarget.x;
    controlsTarget.y = destinationTarget.y;
    controlsTarget.z = destinationTarget.z;
    onUpdate?.();
    onComplete?.();
    return null;
  }

  const tl = gsap.timeline({
    defaults: { duration, ease },
    onUpdate,
    onComplete,
  });

  tl.to(
    cameraPos,
    {
      x: destinationPos.x,
      y: destinationPos.y,
      z: destinationPos.z,
    },
    0,
  ).to(
    controlsTarget,
    {
      x: destinationTarget.x,
      y: destinationTarget.y,
      z: destinationTarget.z,
    },
    0,
  );

  return tl;
}

/**
 * Scroll-triggered staggered reveal for enterprise documentation / workbench sections.
 */
export function bindScrollReveal(
  container: HTMLElement,
  selector: string,
  reducedMotion: boolean,
  scroller?: HTMLElement | Window,
): () => void {
  ensureGsapPlugins();

  if (reducedMotion) {
    const items = container.querySelectorAll<HTMLElement>(selector);
    items.forEach((el) => {
      el.style.opacity = '1';
      el.style.transform = 'none';
    });
    return () => undefined;
  }

  const ctx = gsap.context(() => {
    const targets = gsap.utils.toArray<HTMLElement>(selector);
    targets.forEach((target) => {
      gsap.fromTo(
        target,
        { opacity: 0, y: 20 },
        {
          opacity: 1,
          y: 0,
          duration: 0.55,
          ease: 'power3.out',
          clearProps: 'transform',
          scrollTrigger: {
            trigger: target,
            scroller: scroller ?? window,
            start: 'top 88%',
            once: true,
          },
        },
      );
    });
  }, container);

  return () => {
    ctx.revert();
  };
}
