import { useEffect, useState } from 'react';
import type { WorkforceThresholds } from '@staffora/shared';
import { Button, Modal } from '@/components/ui';
import { WORKLOAD_VISUAL_META } from '@/services/workforce/workforceClassifier';
import { useWorkforceStore } from '@/stores/workforceStore';
import { useNotificationStore } from '@/stores/notificationStore';

export function ThresholdsConfigModal() {
  const open = useWorkforceStore((s) => s.thresholdsModalOpen);
  const setOpen = useWorkforceStore((s) => s.setThresholdsModalOpen);
  const thresholds = useWorkforceStore((s) => s.thresholds);
  const updateThresholds = useWorkforceStore((s) => s.updateThresholds);
  const resetThresholds = useWorkforceStore((s) => s.resetThresholds);
  const pushToast = useNotificationStore((s) => s.pushToast);

  const [draft, setDraft] = useState<WorkforceThresholds>(thresholds);

  useEffect(() => {
    setDraft(thresholds);
  }, [thresholds, open]);

  const isValid =
    draft.availableMaxPct >= 10 &&
    draft.availableMaxPct < draft.sufficientMaxPct &&
    draft.sufficientMaxPct < draft.allocatedMaxPct &&
    draft.allocatedMaxPct < draft.nearingCapacityMaxPct &&
    draft.nearingCapacityMaxPct <= 130;

  return (
    <Modal
      open={open}
      onOpenChange={setOpen}
      title="Visual Intelligence Thresholds"
      description="Configure workload percentage boundaries driving live 3D avatar color encoding and capacity classification."
      footer={
        <>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              resetThresholds();
              pushToast({
                title: 'Thresholds Restored to Defaults',
                description: '40% / 75% / 90% / 100% classification bands active.',
                severity: 'INFO',
                category: 'SPATIAL',
              });
              setOpen(false);
            }}
          >
            Reset Defaults
          </Button>
          <Button
            variant="primary"
            size="sm"
            disabled={!isValid}
            onClick={() => {
              updateThresholds(draft);
              pushToast({
                title: 'Visual Intelligence Thresholds Updated',
                description: 'All 3D avatars and 2D telemetry badges reclassified instantaneously.',
                severity: 'SUCCESS',
                category: 'SPATIAL',
              });
              setOpen(false);
            }}
          >
            Apply Live
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {(
          [
            {
              key: 'availableMaxPct' as const,
              state: 'AVAILABLE' as const,
              rangeLabel: `0% – ${draft.availableMaxPct}%`,
              min: 10,
              max: 60,
            },
            {
              key: 'sufficientMaxPct' as const,
              state: 'SUFFICIENT' as const,
              rangeLabel: `${draft.availableMaxPct + 1}% – ${draft.sufficientMaxPct}%`,
              min: 30,
              max: 85,
            },
            {
              key: 'allocatedMaxPct' as const,
              state: 'ALLOCATED' as const,
              rangeLabel: `${draft.sufficientMaxPct + 1}% – ${draft.allocatedMaxPct}%`,
              min: 50,
              max: 98,
            },
            {
              key: 'nearingCapacityMaxPct' as const,
              state: 'NEARING_CAPACITY' as const,
              rangeLabel: `${draft.allocatedMaxPct + 1}% – ${draft.nearingCapacityMaxPct}%`,
              min: 80,
              max: 120,
            },
          ] as const
        ).map((row) => {
          const meta = WORKLOAD_VISUAL_META[row.state];
          return (
            <div
              key={row.key}
              className="rounded-[var(--radius-md)] border border-[rgba(148,163,204,0.14)] bg-[#0A0F1D]/80 p-3 space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span
                    className="h-3 w-3 rounded-full"
                    style={{ backgroundColor: meta.colorHex }}
                  />
                  <span className="text-xs font-semibold text-[#F4F6FC]">{meta.label}</span>
                </div>
                <span className="font-mono-tech text-xs text-[#25D9E8]">{row.rangeLabel}</span>
              </div>
              <input
                type="range"
                aria-label={`${meta.label} maximum percentage`}
                min={row.min}
                max={row.max}
                value={draft[row.key]}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, [row.key]: Number(e.target.value) }))
                }
                className="w-full accent-[#7867FF] cursor-pointer"
              />
            </div>
          );
        })}

        <div className="flex items-center justify-between rounded-[var(--radius-md)] border border-[#FF5C75]/35 bg-[#FF5C75]/10 px-3 py-2.5 text-xs">
          <div className="flex items-center gap-2">
            <span className="h-3 w-3 rounded-full bg-[#FF5C75]" />
            <span className="font-semibold text-[#F4F6FC]">Overallocated</span>
          </div>
          <span className="font-mono-tech font-semibold text-[#FF8C9E]">
            &gt; {draft.nearingCapacityMaxPct}%
          </span>
        </div>

        {!isValid && (
          <p className="text-xs text-[#FF8C9E]">
            Threshold bounds must stay strictly ascending (Available &lt; Sufficient &lt; Allocated
            &lt; Nearing Capacity).
          </p>
        )}
      </div>
    </Modal>
  );
}
