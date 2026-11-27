import type { Transition, Variants } from 'motion/react';

export const ENTERPRISE_EASE: readonly [number, number, number, number] = [0.22, 1, 0.36, 1];

export function getSpringTransition(reducedMotion: boolean): Transition {
  if (reducedMotion) {
    return { duration: 0.01 };
  }
  return {
    type: 'spring',
    stiffness: 380,
    damping: 32,
    mass: 0.85,
  };
}

export function getEaseTransition(reducedMotion: boolean, duration = 0.24): Transition {
  if (reducedMotion) {
    return { duration: 0.01 };
  }
  return {
    duration,
    ease: ENTERPRISE_EASE,
  };
}

export function createPageVariants(reducedMotion: boolean): Variants {
  if (reducedMotion) {
    return {
      initial: { opacity: 0 },
      animate: { opacity: 1, transition: { duration: 0.01 } },
      exit: { opacity: 0, transition: { duration: 0.01 } },
    };
  }
  return {
    initial: { opacity: 0, y: 10 },
    animate: {
      opacity: 1,
      y: 0,
      transition: { duration: 0.28, ease: ENTERPRISE_EASE },
    },
    exit: {
      opacity: 0,
      y: -6,
      transition: { duration: 0.18, ease: ENTERPRISE_EASE },
    },
  };
}

export function createModalVariants(reducedMotion: boolean): Variants {
  if (reducedMotion) {
    return {
      initial: { opacity: 0 },
      animate: { opacity: 1, transition: { duration: 0.01 } },
      exit: { opacity: 0, transition: { duration: 0.01 } },
    };
  }
  return {
    initial: { opacity: 0, scale: 0.96, y: 10 },
    animate: {
      opacity: 1,
      scale: 1,
      y: 0,
      transition: { duration: 0.24, ease: ENTERPRISE_EASE },
    },
    exit: {
      opacity: 0,
      scale: 0.97,
      y: 6,
      transition: { duration: 0.16, ease: ENTERPRISE_EASE },
    },
  };
}

export function createStaggerContainer(reducedMotion: boolean, stagger = 0.045): Variants {
  return {
    initial: {},
    animate: {
      transition: {
        staggerChildren: reducedMotion ? 0 : stagger,
        delayChildren: reducedMotion ? 0 : 0.04,
      },
    },
  };
}

export function createStaggerItem(reducedMotion: boolean): Variants {
  if (reducedMotion) {
    return {
      initial: { opacity: 1 },
      animate: { opacity: 1 },
    };
  }
  return {
    initial: { opacity: 0, y: 12 },
    animate: {
      opacity: 1,
      y: 0,
      transition: { duration: 0.28, ease: ENTERPRISE_EASE },
    },
  };
}
