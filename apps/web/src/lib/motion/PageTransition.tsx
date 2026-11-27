import type { ReactNode } from 'react';
import { motion } from 'motion/react';
import { createPageVariants } from './presets';
import { useReducedMotionPreference } from './useReducedMotionPreference';
import { cn } from '@/lib/cn';

interface PageTransitionProps {
  children: ReactNode;
  className?: string;
}

export function PageTransition({ children, className }: PageTransitionProps) {
  const reducedMotion = useReducedMotionPreference();
  const variants = createPageVariants(reducedMotion);

  return (
    <motion.div
      variants={variants}
      initial="initial"
      animate="animate"
      exit="exit"
      className={cn('w-full', className)}
    >
      {children}
    </motion.div>
  );
}
