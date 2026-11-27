import { Crosshair, Eye } from 'lucide-react';
import { Badge, Button, Modal } from '@/components/ui';
import { useWorkforceStore } from '@/stores/workforceStore';
import type { WorkforceUniverseLayout } from '../utils/universeLayout';

interface DepartmentComparisonModalProps {
  layout: WorkforceUniverseLayout;
}

export function DepartmentComparisonModal({ layout }: DepartmentComparisonModalProps) {
  const open = useWorkforceStore((s) => s.departmentCompareOpen);
  const setOpen = useWorkforceStore((s) => s.setDepartmentCompareOpen);
  const selectEntity = useWorkforceStore((s) => s.selectEntity);
  const isolateDepartment = useWorkforceStore((s) => s.isolateDepartment);

  const maxHeadcount = Math.max(1, ...layout.departments.map((d) => d.employeeCount));

  return (
    <Modal
      open={open}
      onOpenChange={setOpen}
      title="Department Comparison & Capacity Matrix"
      description="Compare department sizes, team clusters, average workload, bench availability, and overload exposure."
      size="xl"
      footer={
        <Button variant="secondary" size="sm" onClick={() => setOpen(false)}>
          Close
        </Button>
      }
    >
      <div className="space-y-3">
        {layout.departments.map((d) => {
          const sizeRatio = Math.round((d.employeeCount / maxHeadcount) * 100);
          return (
            <div
              key={d.department.id}
              className="rounded-[var(--radius-md)] border border-[rgba(148,163,204,0.16)] bg-[#0A0F1D]/80 p-3.5"
            >
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className="h-3 w-3 rounded-full shrink-0"
                      style={{ backgroundColor: d.department.accentColor }}
                    />
                    <h3 className="text-sm font-bold text-[#F4F6FC]">{d.department.name}</h3>
                    <Badge variant="outline">{d.department.code}</Badge>
                    <span className="text-xs text-[#63708A]">
                      Lead: {d.department.leadDisplayName}
                    </span>
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-[#8D9AB2]">
                    <span>
                      Headcount:{' '}
                      <strong className="font-mono-tech text-[#F4F6FC]">{d.employeeCount}</strong>
                    </span>
                    <span>
                      Teams:{' '}
                      <strong className="font-mono-tech text-[#F4F6FC]">{d.teamCount}</strong>
                    </span>
                    <span>
                      Avg Load:{' '}
                      <strong className="font-mono-tech text-[#F4F6FC]">{d.avgWorkloadPct}%</strong>
                    </span>
                    <span>
                      Available:{' '}
                      <strong className="font-mono-tech text-[#25D9E8]">{d.availableCount}</strong>
                    </span>
                    <span>
                      Overallocated:{' '}
                      <strong className="font-mono-tech text-[#FF5C75]">
                        {d.overallocatedCount}
                      </strong>
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      setOpen(false);
                      selectEntity({ type: 'DEPARTMENT', id: d.department.id }, true);
                    }}
                  >
                    <Crosshair className="h-3.5 w-3.5" />
                    Focus
                  </Button>
                  <Button
                    variant="cyan"
                    size="sm"
                    onClick={() => {
                      setOpen(false);
                      isolateDepartment(d.department.id);
                    }}
                  >
                    <Eye className="h-3.5 w-3.5" />
                    Isolate
                  </Button>
                </div>
              </div>

              {/* Relative Size Comparison Bar */}
              <div className="mt-3 space-y-1">
                <div className="flex items-center justify-between text-[10px] text-[#63708A]">
                  <span>Relative Department Size</span>
                  <span className="font-mono-tech">{sizeRatio}% of largest zone</span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-[#151E30]">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{ width: `${sizeRatio}%`, backgroundColor: d.department.accentColor }}
                  />
                </div>
              </div>

              {d.topSkills.length > 0 && (
                <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                  <span className="text-[10px] uppercase tracking-[0.06em] text-[#63708A]">
                    Top Capabilities:
                  </span>
                  {d.topSkills.map((sk) => (
                    <Badge key={sk.name} variant="default">
                      {sk.name} ({sk.count})
                    </Badge>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </Modal>
  );
}
