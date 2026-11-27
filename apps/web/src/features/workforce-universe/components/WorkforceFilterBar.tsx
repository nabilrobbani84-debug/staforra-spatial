import { useMemo } from 'react';
import { Filter, RotateCcw, Search, Sliders } from 'lucide-react';
import type { AvailabilityStatus, ProficiencyLevel, WorkloadVisualState } from '@staffora/shared';
import { Badge, Button, Input, Select } from '@/components/ui';
import { WORKLOAD_VISUAL_META } from '@/services/workforce/workforceClassifier';
import { matchesWorkforceFilters, useWorkforceStore } from '@/stores/workforceStore';
import type { WorkforceUniverseLayout } from '../utils/universeLayout';

interface WorkforceFilterBarProps {
  layout: WorkforceUniverseLayout;
}

export function WorkforceFilterBar({ layout }: WorkforceFilterBarProps) {
  const departments = useWorkforceStore((s) => s.departments);
  const employees = useWorkforceStore((s) => s.employees);
  const filters = useWorkforceStore((s) => s.filters);
  const setFilter = useWorkforceStore((s) => s.setFilter);
  const resetFilters = useWorkforceStore((s) => s.resetFilters);
  const selectEntity = useWorkforceStore((s) => s.selectEntity);
  const setThresholdsModalOpen = useWorkforceStore((s) => s.setThresholdsModalOpen);

  const uniqueSkills = useMemo(() => {
    const names = new Set<string>();
    for (const emp of employees) {
      for (const sk of emp.skills) names.add(sk.name);
    }
    return Array.from(names).sort();
  }, [employees]);

  const matchedEmployees = useMemo(
    () =>
      employees.filter((emp) => {
        const deptName = layout.departmentMap.get(emp.departmentId)?.department.name;
        const teamName = layout.teamMap.get(emp.teamId)?.team.name;
        return matchesWorkforceFilters(emp, filters, deptName, teamName);
      }),
    [employees, layout, filters],
  );

  const hasActiveFilter = Boolean(
    filters.search.trim() ||
      filters.departmentId ||
      filters.isolatedDepartmentId ||
      filters.skillName ||
      filters.minProficiency ||
      filters.workloadState ||
      filters.availabilityStatus,
  );

  const quickSearchMatches = useMemo(() => {
    if (filters.search.trim().length < 2) return [];
    return matchedEmployees.slice(0, 5);
  }, [filters.search, matchedEmployees]);

  return (
    <div className="glass-panel rounded-[var(--radius-lg)] p-3 space-y-2.5">
      <div className="grid grid-cols-1 gap-2 md:grid-cols-12">
        {/* Search Employee Input */}
        <div className="relative md:col-span-4">
          <Input
            value={filters.search}
            onChange={(e) => setFilter('search', e.target.value)}
            placeholder="Search employee name, code, role, or skill…"
            leadingIcon={<Search className="h-4 w-4" />}
            clearable
            onClear={() => setFilter('search', '')}
            aria-label="Search employee in Workforce Universe"
          />
          {quickSearchMatches.length > 0 && (
            <div className="glass-overlay absolute left-0 right-0 top-10 z-40 rounded-[var(--radius-md)] p-1.5 space-y-0.5">
              <p className="px-2 py-1 text-[10px] font-semibold uppercase tracking-[0.08em] text-[#63708A]">
                Jump &amp; Focus Employee
              </p>
              {quickSearchMatches.map((emp) => {
                const meta = WORKLOAD_VISUAL_META[emp.visualState];
                return (
                  <button
                    key={emp.id}
                    type="button"
                    onClick={() => selectEntity({ type: 'EMPLOYEE', id: emp.id }, true)}
                    className="flex w-full items-center justify-between gap-2 rounded-[var(--radius-sm)] px-2.5 py-1.5 text-left text-xs transition-colors cursor-pointer hover:bg-[#1C2740]"
                  >
                    <span className="truncate font-medium text-[#F4F6FC]">
                      {emp.displayName}{' '}
                      <span className="font-mono-tech text-[10px] text-[#63708A]">
                        {emp.employeeCode}
                      </span>
                    </span>
                    <span
                      className="font-mono-tech text-[11px] font-semibold shrink-0"
                      style={{ color: meta.colorHex }}
                    >
                      {emp.workloadPct}%
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Department Filter */}
        <div className="md:col-span-2">
          <Select
            ariaLabel="Filter by department"
            value={filters.isolatedDepartmentId ?? filters.departmentId ?? 'ALL'}
            onValueChange={(v) => {
              const next = v === 'ALL' ? null : v;
              setFilter('departmentId', next);
              if (filters.isolatedDepartmentId && next !== filters.isolatedDepartmentId) {
                setFilter('isolatedDepartmentId', null);
              }
            }}
            options={[
              { value: 'ALL', label: 'All Departments' },
              ...departments.map((d) => ({ value: d.id, label: d.name })),
            ]}
          />
        </div>

        {/* Skill Filter */}
        <div className="md:col-span-2">
          <Select
            ariaLabel="Filter by skill"
            value={filters.skillName ?? 'ALL'}
            onValueChange={(v) => setFilter('skillName', v === 'ALL' ? null : v)}
            options={[
              { value: 'ALL', label: 'All Skills' },
              ...uniqueSkills.map((sk) => ({ value: sk, label: sk })),
            ]}
          />
        </div>

        {/* Min Proficiency Filter */}
        <div className="md:col-span-1">
          <Select
            ariaLabel="Filter by minimum proficiency"
            value={filters.minProficiency ? String(filters.minProficiency) : 'ALL'}
            onValueChange={(v) =>
              setFilter('minProficiency', v === 'ALL' ? null : (Number(v) as ProficiencyLevel))
            }
            options={[
              { value: 'ALL', label: 'Any Lvl' },
              { value: '2', label: 'L2+' },
              { value: '3', label: 'L3+' },
              { value: '4', label: 'L4+' },
              { value: '5', label: 'L5 Max' },
            ]}
          />
        </div>

        {/* Workload Visual State Filter */}
        <div className="md:col-span-2">
          <Select
            ariaLabel="Filter by workload state"
            value={filters.workloadState ?? 'ALL'}
            onValueChange={(v) =>
              setFilter('workloadState', v === 'ALL' ? null : (v as WorkloadVisualState))
            }
            options={[
              { value: 'ALL', label: 'All Workloads' },
              { value: 'AVAILABLE', label: 'Available (Cyan)' },
              { value: 'SUFFICIENT', label: 'Sufficient (Green)' },
              { value: 'ALLOCATED', label: 'Allocated (Purple)' },
              { value: 'NEARING_CAPACITY', label: 'Nearing Cap (Amber)' },
              { value: 'OVERALLOCATED', label: 'Overallocated (Red)' },
            ]}
          />
        </div>

        {/* Availability Filter */}
        <div className="md:col-span-1">
          <Select
            ariaLabel="Filter by availability"
            value={filters.availabilityStatus ?? 'ALL'}
            onValueChange={(v) =>
              setFilter('availabilityStatus', v === 'ALL' ? null : (v as AvailabilityStatus))
            }
            options={[
              { value: 'ALL', label: 'Avail' },
              { value: 'AVAILABLE', label: 'Available' },
              { value: 'PARTIAL', label: 'Partial' },
              { value: 'LIMITED', label: 'Limited' },
              { value: 'UNAVAILABLE', label: 'Full' },
              { value: 'ON_LEAVE', label: 'On Leave' },
            ]}
          />
        </div>
      </div>

      {/* Filter Status Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#8D9AB2]">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5">
            <Filter className="h-3.5 w-3.5 text-[#7867FF]" />
            <span>
              Matching{' '}
              <strong className="font-mono-tech text-[#F4F6FC]">
                {matchedEmployees.length.toLocaleString()}
              </strong>{' '}
              of <span className="font-mono-tech">{employees.length.toLocaleString()}</span>{' '}
              employees
            </span>
          </span>
          {filters.isolatedDepartmentId && (
            <Badge variant="primary" dot>
              Department Isolated
            </Badge>
          )}
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setThresholdsModalOpen(true)}
            className="h-7 px-2.5 text-[11px]"
          >
            <Sliders className="h-3 w-3 text-[#25D9E8]" />
            Thresholds
          </Button>
          {hasActiveFilter && (
            <Button
              variant="secondary"
              size="sm"
              onClick={resetFilters}
              className="h-7 px-2.5 text-[11px]"
            >
              <RotateCcw className="h-3 w-3" />
              Clear Filters
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
