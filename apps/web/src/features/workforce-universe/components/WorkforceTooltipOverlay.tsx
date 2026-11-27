import { useMemo } from 'react';
import { WORKLOAD_VISUAL_META } from '@/services/workforce/workforceClassifier';
import { useWorkforceStore } from '@/stores/workforceStore';

export function WorkforceTooltipOverlay() {
  const tooltip = useWorkforceStore((s) => s.tooltip);
  const selection = useWorkforceStore((s) => s.selection);
  const employees = useWorkforceStore((s) => s.employees);
  const departments = useWorkforceStore((s) => s.departments);
  const teams = useWorkforceStore((s) => s.teams);

  const liveAnnouncement = useMemo(() => {
    if (!selection) return '';
    if (selection.type === 'EMPLOYEE') {
      const emp = employees.find((e) => e.id === selection.id);
      if (!emp) return '';
      const dept = departments.find((d) => d.id === emp.departmentId);
      return `Selected employee ${emp.displayName}, ${emp.roleTitle} in ${dept?.name ?? 'department'}, workload ${emp.workloadPct} percent, status ${emp.availabilityStatus}.`;
    }
    if (selection.type === 'DEPARTMENT') {
      const dept = departments.find((d) => d.id === selection.id);
      return dept ? `Selected department ${dept.name}, led by ${dept.leadDisplayName}.` : '';
    }
    if (selection.type === 'TEAM') {
      const team = teams.find((t) => t.id === selection.id);
      return team ? `Selected team ${team.name}, focus ${team.focusArea}.` : '';
    }
    return '';
  }, [selection, employees, departments, teams]);

  const meta = tooltip ? WORKLOAD_VISUAL_META[tooltip.visualState] : null;

  return (
    <>
      <div className="sr-only" aria-live="polite">
        {liveAnnouncement}
      </div>

      {tooltip && meta && (
        <div
          role="tooltip"
          style={{
            transform: `translate3d(${Math.round(tooltip.screenX + 14)}px, ${Math.round(
              Math.max(12, tooltip.screenY - 22),
            )}px, 0)`,
          }}
          className="glass-overlay pointer-events-none absolute left-0 top-0 z-30 w-64 rounded-[var(--radius-md)] px-3 py-2.5 will-change-transform"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="truncate text-xs font-semibold text-[#F4F6FC]">
              {tooltip.displayName}
            </span>
            <span
              className="h-2 w-2 rounded-full shrink-0"
              style={{ backgroundColor: meta.colorHex, boxShadow: `0 0 8px ${meta.colorHex}` }}
            />
          </div>
          <p className="mt-0.5 truncate text-[11px] text-[#8D9AB2]">
            {tooltip.roleTitle} • {tooltip.departmentName}
          </p>
          <div className="mt-2 grid grid-cols-2 gap-2 border-t border-[rgba(148,163,204,0.14)] pt-1.5 text-[11px]">
            <div>
              <span className="block text-[9px] uppercase tracking-[0.06em] text-[#63708A]">
                Primary Skill
              </span>
              <span className="truncate font-medium text-[#CBD5E8]">
                {tooltip.primarySkillName} (L{tooltip.primarySkillProficiency})
              </span>
            </div>
            <div className="text-right">
              <span className="block text-[9px] uppercase tracking-[0.06em] text-[#63708A]">
                Workload
              </span>
              <span className="font-mono-tech font-semibold" style={{ color: meta.colorHex }}>
                {tooltip.workloadPct}% • {meta.shortLabel}
              </span>
            </div>
          </div>
          <p className="mt-1 text-[10px] text-[#63708A]">
            Click to inspect • Double-click to focus camera
          </p>
        </div>
      )}
    </>
  );
}
