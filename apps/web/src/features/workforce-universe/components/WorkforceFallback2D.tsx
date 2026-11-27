import { useMemo, useState } from 'react';
import { LayoutGrid, Map as MapIcon } from 'lucide-react';
import { Badge, Button } from '@/components/ui';
import { getVisualStateColor, WORKLOAD_VISUAL_META } from '@/services/workforce/workforceClassifier';
import { matchesWorkforceFilters, useWorkforceStore } from '@/stores/workforceStore';
import type { WorkforceUniverseLayout } from '../utils/universeLayout';
import { cn } from '@/lib/cn';

interface WorkforceFallback2DProps {
  layout: WorkforceUniverseLayout;
  reason: string;
  onAttempt3D?: () => void;
}

export function WorkforceFallback2D({
  layout,
  reason,
  onAttempt3D,
}: WorkforceFallback2DProps) {
  const [viewMode, setViewMode] = useState<'MAP' | 'LIST'>('MAP');
  const filters = useWorkforceStore((s) => s.filters);
  const selection = useWorkforceStore((s) => s.selection);
  const colorMode = useWorkforceStore((s) => s.colorMode);
  const selectEntity = useWorkforceStore((s) => s.selectEntity);

  const filteredEmployeeNodes = useMemo(() => {
    return layout.employees.filter((node) => {
      const deptName = layout.departmentMap.get(node.employee.departmentId)?.department.name;
      const teamName = layout.teamMap.get(node.employee.teamId)?.team.name;
      return matchesWorkforceFilters(node.employee, filters, deptName, teamName);
    });
  }, [layout, filters]);

  // Stratified sampling across all departments when > 600 employees so every department stays populated
  const mapNodes = useMemo(() => {
    const MAX = 600;
    if (filteredEmployeeNodes.length <= MAX) return filteredEmployeeNodes;
    const byDept = new Map<string, typeof filteredEmployeeNodes>();
    for (const n of filteredEmployeeNodes) {
      const arr = byDept.get(n.employee.departmentId);
      if (arr) arr.push(n);
      else byDept.set(n.employee.departmentId, [n]);
    }
    const budget = Math.max(1, Math.floor(MAX / Math.max(1, byDept.size)));
    const out: (typeof filteredEmployeeNodes)[number][] = [];
    for (const bucket of byDept.values()) {
      if (bucket.length <= budget) out.push(...bucket);
      else {
        const step = bucket.length / budget;
        for (let i = 0; i < budget; i++) {
          const picked = bucket[Math.floor(i * step)];
          if (picked) out.push(picked);
        }
      }
    }
    return out;
  }, [filteredEmployeeNodes]);

  const span = layout.employees.length > 700 ? 92 : layout.employees.length > 250 ? 80 : 68;

  return (
    <div className="relative flex h-full w-full flex-col overflow-hidden bg-[#080B14] spatial-grid-backdrop">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[rgba(148,163,204,0.14)] bg-[#101626]/85 px-4 py-2.5">
        <div className="flex items-center gap-2 min-w-0">
          <Badge variant="cyan" dot>
            2D Digital Twin Fallback
          </Badge>
          <span className="truncate text-xs text-[#8D9AB2]">{reason}</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-[var(--radius-sm)] border border-[rgba(148,163,204,0.18)] bg-[#080B14]/70 p-0.5">
            <button
              type="button"
              onClick={() => setViewMode('MAP')}
              className={cn(
                'inline-flex items-center gap-1 rounded px-2.5 py-1 text-xs font-medium cursor-pointer transition-colors',
                viewMode === 'MAP'
                  ? 'bg-[#7867FF]/25 text-[#F4F6FC]'
                  : 'text-[#8D9AB2] hover:text-[#F4F6FC]',
              )}
            >
              <MapIcon className="h-3.5 w-3.5" />
              Org Map
            </button>
            <button
              type="button"
              onClick={() => setViewMode('LIST')}
              className={cn(
                'inline-flex items-center gap-1 rounded px-2.5 py-1 text-xs font-medium cursor-pointer transition-colors',
                viewMode === 'LIST'
                  ? 'bg-[#7867FF]/25 text-[#F4F6FC]'
                  : 'text-[#8D9AB2] hover:text-[#F4F6FC]',
              )}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              Directory ({filteredEmployeeNodes.length})
            </button>
          </div>
          {onAttempt3D && (
            <Button variant="outline" size="sm" onClick={onAttempt3D}>
              Switch to 3D
            </Button>
          )}
        </div>
      </div>

      {viewMode === 'MAP' ? (
        <div className="relative flex-1 overflow-hidden p-3">
          <svg
            viewBox={`${-span / 2} ${-span / 2} ${span} ${span}`}
            className="h-full w-full"
            role="img"
            aria-label="2D Workforce Universe Organizational Map"
          >
            {/* Central Org Hub */}
            <circle
              cx={0}
              cy={0}
              r={layout.hubRadius}
              fill="#10182B"
              stroke="#7867FF"
              strokeWidth={0.4}
            />
            <text
              x={0}
              y={0.5}
              textAnchor="middle"
              fill="#F4F6FC"
              fontSize="1.6"
              fontFamily="var(--font-mono)"
            >
              ORG HUB
            </text>

            {/* Radial Hub-to-Department Spokes */}
            {layout.departments.map((d) => (
              <line
                key={`spoke-${d.department.id}`}
                x1={0}
                y1={0}
                x2={d.center.x}
                y2={d.center.z}
                stroke={d.department.accentColor}
                strokeOpacity={0.28}
                strokeWidth={0.25}
              />
            ))}

            {/* Department Zones */}
            {layout.departments.map((d) => {
              const isSelected =
                selection?.type === 'DEPARTMENT' && selection.id === d.department.id;
              return (
                <g
                  key={d.department.id}
                  className="cursor-pointer"
                  onClick={() => selectEntity({ type: 'DEPARTMENT', id: d.department.id }, false)}
                >
                  <circle
                    cx={d.center.x}
                    cy={d.center.z}
                    r={d.radius}
                    fill="#0E1526"
                    fillOpacity={0.8}
                    stroke={d.department.accentColor}
                    strokeWidth={isSelected ? 0.5 : 0.25}
                  />
                  <text
                    x={d.center.x}
                    y={d.center.z - d.radius - 0.9}
                    textAnchor="middle"
                    fill="#CBD5E8"
                    fontSize="1.65"
                    fontFamily="var(--font-mono)"
                  >
                    {d.department.code} ({d.employeeCount})
                  </text>
                </g>
              );
            })}

            {/* Employees */}
            {mapNodes.map((node) => {
              const { employee, position } = node;
              const isSelected = selection?.type === 'EMPLOYEE' && selection.id === employee.id;
              const deptColor =
                layout.departmentMap.get(employee.departmentId)?.department.accentColor ?? '#7867FF';
              const fill =
                colorMode === 'DEPARTMENT'
                  ? deptColor
                  : colorMode === 'SKILL'
                    ? employee.primarySkill.colorHex
                    : getVisualStateColor(employee.visualState);

              return (
                <g
                  key={employee.id}
                  className="cursor-pointer"
                  onClick={() => selectEntity({ type: 'EMPLOYEE', id: employee.id }, false)}
                >
                  {isSelected && (
                    <circle
                      cx={position.x}
                      cy={position.z}
                      r={1.3}
                      fill="none"
                      stroke="#7867FF"
                      strokeWidth={0.32}
                    />
                  )}
                  <circle cx={position.x} cy={position.z} r={0.62} fill={fill} />
                </g>
              );
            })}
          </svg>
        </div>
      ) : (
        <div className="flex-1 overflow-y-auto p-3 space-y-2">
          {filteredEmployeeNodes.slice(0, 150).map(({ employee }) => {
            const dept = layout.departmentMap.get(employee.departmentId)?.department;
            const meta = WORKLOAD_VISUAL_META[employee.visualState];
            const isSelected = selection?.type === 'EMPLOYEE' && selection.id === employee.id;
            return (
              <button
                key={employee.id}
                type="button"
                onClick={() => selectEntity({ type: 'EMPLOYEE', id: employee.id }, false)}
                className={cn(
                  'flex w-full items-center justify-between gap-3 rounded-[var(--radius-md)] border px-3.5 py-2.5 text-left transition-colors cursor-pointer',
                  isSelected
                    ? 'border-[#7867FF]/60 bg-[#7867FF]/14'
                    : 'border-[rgba(148,163,204,0.14)] bg-[#101626]/80 hover:bg-[#151E30]',
                )}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="truncate text-xs font-semibold text-[#F4F6FC]">
                      {employee.displayName}
                    </span>
                    <span className="font-mono-tech text-[10px] text-[#63708A]">
                      {employee.employeeCode}
                    </span>
                  </div>
                  <p className="mt-0.5 truncate text-[11px] text-[#8D9AB2]">
                    {employee.roleTitle} • {dept?.name} • {employee.primarySkill.name} (L
                    {employee.primarySkill.proficiency})
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <Badge variant={meta.badgeVariant} dot>
                    {employee.workloadPct}%
                  </Badge>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
