import { useEffect } from 'react';
import type { RenderQualityTier } from '@staffora/shared';
import { Button, Modal, Select } from '@/components/ui';
import { useSpatialStore } from '@/features/spatial';
import { useAppStore, type ReducedMotionSetting } from '@/stores/appStore';
import { useNotificationStore } from '@/stores/notificationStore';

const SHORTCUTS = [
  { keys: 'Ctrl / ⌘ + K', desc: 'Open Global Workforce & Command Search' },
  { keys: '[ / ]', desc: 'Navigate Previous / Next Department Zone in 3D Universe' },
  { keys: '1 / 2 / 3 / 4', desc: 'Switch 3D Lab Camera Preset (Overview, Iso, Orbital, Top-Down)' },
  { keys: 'R', desc: 'Reset Camera & Return to Organization Overview' },
  { keys: 'Esc', desc: 'Return to Overview, Clear Selection, or Close Modal' },
  { keys: '?', desc: 'Open Keyboard Shortcuts Reference' },
] as const;

export function PreferencesAndShortcutsModals() {
  const preferencesOpen = useAppStore((s) => s.preferencesModalOpen);
  const setPreferencesOpen = useAppStore((s) => s.setPreferencesModalOpen);
  const shortcutsOpen = useAppStore((s) => s.shortcutsModalOpen);
  const setShortcutsOpen = useAppStore((s) => s.setShortcutsModalOpen);
  const reducedMotionSetting = useAppStore((s) => s.reducedMotionSetting);
  const setReducedMotionSetting = useAppStore((s) => s.setReducedMotionSetting);
  const highContrast = useAppStore((s) => s.highContrast);
  const toggleHighContrast = useAppStore((s) => s.toggleHighContrast);

  const qualityTier = useSpatialStore((s) => s.qualityTier);
  const setQualityTier = useSpatialStore((s) => s.setQualityTier);
  const pushToast = useNotificationStore((s) => s.pushToast);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === '?' && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        setShortcutsOpen(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [setShortcutsOpen]);

  return (
    <>
      <Modal
        open={preferencesOpen}
        onOpenChange={setPreferencesOpen}
        title="Spatial & Interface Preferences"
        description="Configure rendering quality, accessibility motion policy, and contrast tokens."
        footer={
          <Button variant="primary" size="sm" onClick={() => setPreferencesOpen(false)}>
            Done
          </Button>
        }
      >
        <div className="space-y-5">
          <Select
            label="3D Render Quality Tier"
            value={qualityTier}
            onValueChange={(val) => {
              setQualityTier(val as RenderQualityTier);
              pushToast({
                title: `Render Tier Set to ${val}`,
                description:
                  val === 'FALLBACK_2D'
                    ? 'Switched to full-parity 2D SVG/List spatial engine.'
                    : 'WebGL DPR, particles, and selective bloom adjusted.',
                severity: 'INFO',
                category: 'SPATIAL',
              });
            }}
            options={[
              { value: 'AUTO', label: 'Auto (Adaptive Performance)', description: 'Probes GPU & scales automatically via PerformanceMonitor' },
              { value: 'ULTRA', label: 'Ultra (2x DPR + Bloom)', description: 'Maximum desktop fidelity with selective bloom' },
              { value: 'HIGH', label: 'High (1.5x DPR + Bloom)', description: 'Balanced fidelity for integrated GPUs' },
              { value: 'MEDIUM', label: 'Medium (1.25x DPR, No Bloom)', description: 'Optimized for tablets & low-power laptops' },
              { value: 'LOW', label: 'Low (1x DPR, Lightweight)', description: 'Minimal GPU overhead for mobile devices' },
              { value: 'FALLBACK_2D', label: '2D Spatial Fallback', description: 'Zero WebGL usage — interactive 2D sector map & list' },
            ]}
          />

          <Select
            label="Motion & Camera Animation Policy"
            value={reducedMotionSetting}
            onValueChange={(val) => setReducedMotionSetting(val as ReducedMotionSetting)}
            options={[
              { value: 'system', label: 'Follow OS Preference', description: 'Matches prefers-reduced-motion automatically' },
              { value: 'off', label: 'Full Enterprise Motion', description: 'Enable smooth GSAP camera flights & Motion springs' },
              { value: 'on', label: 'Force Reduced Motion', description: 'Instant camera cuts & paused shader pulses' },
            ]}
          />

          <div className="flex items-center justify-between gap-4 rounded-[var(--radius-md)] border border-[rgba(148,163,204,0.16)] bg-[#101626]/80 p-3.5">
            <div>
              <p className="text-xs font-semibold text-[#F4F6FC]">High Contrast Structural Borders</p>
              <p className="mt-0.5 text-[11px] text-[#8D9AB2]">
                Increases divider opacity and secondary text luminance across glass panels.
              </p>
            </div>
            <Button variant={highContrast ? 'cyan' : 'secondary'} size="sm" onClick={toggleHighContrast}>
              {highContrast ? 'Enabled' : 'Disabled'}
            </Button>
          </div>
        </div>
      </Modal>

      <Modal
        open={shortcutsOpen}
        onOpenChange={setShortcutsOpen}
        title="Keyboard Shortcuts"
        description="Rapid navigation across the Application Shell and 3D Spatial Viewport."
        footer={
          <Button variant="secondary" size="sm" onClick={() => setShortcutsOpen(false)}>
            Close
          </Button>
        }
      >
        <div className="divide-y divide-[rgba(148,163,204,0.12)]">
          {SHORTCUTS.map((s) => (
            <div key={s.keys} className="flex items-center justify-between gap-4 py-2.5">
              <span className="text-xs text-[#CBD5E8]">{s.desc}</span>
              <kbd className="font-mono-tech shrink-0 rounded border border-[rgba(148,163,204,0.24)] bg-[#151E30] px-2 py-1 text-[11px] text-[#25D9E8]">
                {s.keys}
              </kbd>
            </div>
          ))}
        </div>
      </Modal>
    </>
  );
}
