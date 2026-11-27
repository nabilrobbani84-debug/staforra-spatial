import { useEffect, useState } from 'react';
import { useAppStore } from '@/stores/appStore';

export function useReducedMotionPreference(): boolean {
  const setting = useAppStore((s) => s.reducedMotionSetting);
  const [systemPrefersReduced, setSystemPrefersReduced] = useState<boolean>(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mql = window.matchMedia('(prefers-reduced-motion: reduce)');
    const handler = (event: MediaQueryListEvent) => setSystemPrefersReduced(event.matches);
    setSystemPrefersReduced(mql.matches);
    mql.addEventListener('change', handler);
    return () => mql.removeEventListener('change', handler);
  }, []);

  if (setting === 'on') return true;
  if (setting === 'off') return false;
  return systemPrefersReduced;
}

export function useSyncDocumentAccessibility(): void {
  const reducedMotion = useReducedMotionPreference();
  const highContrast = useAppStore((s) => s.highContrast);

  useEffect(() => {
    document.documentElement.dataset.reducedMotion = reducedMotion ? 'true' : 'false';
  }, [reducedMotion]);

  useEffect(() => {
    document.documentElement.dataset.highContrast = highContrast ? 'true' : 'false';
  }, [highContrast]);
}
