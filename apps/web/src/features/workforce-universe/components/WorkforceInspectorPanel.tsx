import { useState } from 'react';
import { Link } from 'react-router';
import {
  BarChart3,
  Building2,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Crosshair,
  ExternalLink,
  Eye,
  FolderKanban,
  Globe,
  MapPin,
  Minus,
  Plus,
  ShieldCheck,
  Sparkles,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { Badge, Button, DataCard, ProgressBar, Select } from '@/components/ui';
import { WORKLOAD_VISUAL_META } from '@/services/workforce/workforceClassifier';
import { useWorkforceStore } from '@/stores/workforceStore';
import { useNotificationStore } from '@/stores/notificationStore';
import type { WorkforceUniverseLayout } from '../utils/universeLayout';
import { cn } from '@/lib/cn';

interface WorkforceInspectorPanelProps {
  layout: WorkforceUniverseLayout;
}

export function WorkforceInspectorPanel({ layout }: WorkforceInspectorPanelProps) {
  const selection = useWorkforceStore((s) => s.selection);
  const employees = useWorkforceStore((s) => s.employees);
  const projects = useWorkforceStore((s) => s.projects);
  const filters = useWorkforceStore((s) => s.filters);
  const orgName = useWorkforceStore((s) => s.orgName);

  const selectEntity = useWorkforceStore((s) => s.selectEntity);
  const isolateDepartment = useWorkforceStore((s) => s.isolateDepartment);
  const stepDepartment = useWorkforceStore((s) => s.stepDepartment);
  const returnToOrgOverview = useWorkforceStore((s) => s.returnToOrgOverview);
  const setDepartmentCompareOpen = useWorkforceStore((s) => s.setDepartmentCompareOpen);
  const updateAllocationPct = useWorkforceStore((s) => s.updateAllocationPct);
  const addAllocation = useWorkforceStore((s) => s.addAllocation);
  const removeAllocation = useWorkforceStore((s) => s.removeAllocation);
  const toggleEmployeeLeave = useWorkforceStore((s) => s.toggleEmployeeLeave);
  const pushToast = useNotificationStore((s) => s.pushToast);

  const [newAllocProjectId, setNewAllocProjectId] = useState(projects[0]?.id ?? '');

  // 1. EMPLOYEE DETAIL PANEL (Task 6 + Task 8 Live Sync)
  if (selection?.type === 'EMPLOYEE') {
    const empNode = layout.employeeMap.get(selection.id);
    if (empNode) {
      const { employee } = empNode;
      const deptNode = layout.departmentMap.get(employee.departmentId);
      const teamNode = layout.teamMap.get(employee.teamId);
      const meta = WORKLOAD_VISUAL_META[employee.visualState];

      return (
        <DataCard
          title="Employee Intelligence Panel"
          subtitle={`${employee.employeeCode} • Public-Safe Twin View`}
          accent={
            meta.badgeVariant === 'danger'
              ? 'danger'
              : meta.badgeVariant === 'warning'
                ? 'warning'
                : meta.badgeVariant === 'success'
                  ? 'success'
                  : meta.badgeVariant === 'cyan'
                    ? 'cyan'
                    : 'primary'
          }
          badge={
            <Badge variant={meta.badgeVariant} dot>
              {meta.label}
            </Badge>
          }
          footer={
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <Button
                  variant="cyan"
                  size="sm"
                  onClick={() => selectEntity({ type: 'EMPLOYEE', id: employee.id }, true)}
                >
                  <Crosshair className="h-3.5 w-3.5" />
                  Focus 3D
                </Button>
                {useWorkforceStore.getState().sourceMode === 'LIVE_API' && (
                  <Link to={`/employees/${employee.id}`}>
                    <Button variant="primary" size="sm">
                      <ExternalLink className="h-3.5 w-3.5" />
                      Open Profile
                    </Button>
                  </Link>
                )}
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    toggleEmployeeLeave(employee.id);
                    pushToast({
                      title: employee.onLeave
                        ? `${employee.displayName} Returned to Active Pool`
                        : `${employee.displayName} Marked On Leave`,
                      description: '3D avatar availability and capacity rings updated live.',
                      severity: 'INFO',
                      category: 'SPATIAL',
                    });
                  }}
                >
                  {employee.onLeave ? 'End Leave' : 'Mark Leave'}
                </Button>
              </div>
              <Button variant="ghost" size="sm" onClick={() => selectEntity(null)}>
                <X className="h-3.5 w-3.5" />
                Close
              </Button>
            </div>
          }
        >
          <div className="space-y-4">
            {/* Profile Summary */}
            <div className="flex items-start gap-3">
              <div
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border font-bold text-sm text-[#080B14]"
                style={{
                  backgroundColor: meta.colorHex,
                  borderColor: 'rgba(255,255,255,0.28)',
                  boxShadow: `0 0 18px ${meta.colorHex}55`,
                }}
              >
                {employee.displayName
                  .split(' ')
                  .slice(0, 2)
                  .map((p) => p[0])
                  .join('')}
              </div>
              <div className="min-w-0 flex-1">
                <h2 className="truncate text-base font-bold text-[#F4F6FC]">
                  {employee.displayName}
                </h2>
                <p className="truncate text-xs font-medium text-[#CBD5E8]">{employee.roleTitle}</p>
                <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-[#8D9AB2]">
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3 w-3 text-[#63708A]" />
                    {employee.location}
                  </span>
                  <span className="font-mono-tech text-[10px] text-[#63708A]">
                    {employee.seniority}
                  </span>
                </div>
              </div>
            </div>

            {/* Department & Team Navigation Pills */}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() =>
                  deptNode && selectEntity({ type: 'DEPARTMENT', id: deptNode.department.id }, true)
                }
                className="rounded-[var(--radius-sm)] border border-[rgba(148,163,204,0.16)] bg-[#0A0F1D]/80 p-2.5 text-left transition-colors cursor-pointer hover:border-[#7867FF]/50"
              >
                <span className="block text-[9px] uppercase tracking-[0.06em] text-[#63708A]">
                  Department
                </span>
                <span className="mt-0.5 block truncate text-xs font-semibold text-[#F4F6FC]">
                  {deptNode?.department.name ?? 'Department'}
                </span>
              </button>
              <button
                type="button"
                onClick={() =>
                  teamNode && selectEntity({ type: 'TEAM', id: teamNode.team.id }, true)
                }
                className="rounded-[var(--radius-sm)] border border-[rgba(148,163,204,0.16)] bg-[#0A0F1D]/80 p-2.5 text-left transition-colors cursor-pointer hover:border-[#25D9E8]/50"
              >
                <span className="block text-[9px] uppercase tracking-[0.06em] text-[#63708A]">
                  Team Cluster
                </span>
                <span className="mt-0.5 block truncate text-xs font-semibold text-[#F4F6FC]">
                  {teamNode?.team.name ?? 'Team'}
                </span>
              </button>
            </div>

            {/* Workload, Availability & Remaining Capacity */}
            <div className="rounded-[var(--radius-md)] border border-[rgba(148,163,204,0.14)] bg-[#0A0F1D]/80 p-3 space-y-2.5">
              <ProgressBar
                label={`Current Workload (${employee.allocatedHours}h / ${employee.netAvailableHours}h)`}
                value={employee.workloadPct}
                max={130}
                tone={
                  employee.visualState === 'OVERALLOCATED'
                    ? 'danger'
                    : employee.visualState === 'NEARING_CAPACITY'
                      ? 'warning'
                      : employee.visualState === 'ALLOCATED'
                        ? 'primary'
                        : employee.visualState === 'SUFFICIENT'
                          ? 'success'
                          : 'cyan'
                }
              />
              <div className="grid grid-cols-3 gap-2 pt-1 text-center">
                <div>
                  <span className="block text-[9px] uppercase tracking-[0.06em] text-[#63708A]">
                    Availability
                  </span>
                  <span className="font-mono-tech text-[11px] font-semibold text-[#F4F6FC]">
                    {employee.availabilityStatus}
                  </span>
                </div>
                <div>
                  <span className="block text-[9px] uppercase tracking-[0.06em] text-[#63708A]">
                    Remaining
                  </span>
                  <span className="font-mono-tech text-[11px] font-semibold text-[#25D9E8]">
                    {employee.remainingHours > 0 ? `+${employee.remainingHours}h` : `${employee.remainingHours}h`}
                  </span>
                </div>
                <div>
                  <span className="block text-[9px] uppercase tracking-[0.06em] text-[#63708A]">
                    Headroom
                  </span>
                  <span className="font-mono-tech text-[11px] font-semibold text-[#35C98A]">
                    {employee.remainingCapacityPct}%
                  </span>
                </div>
              </div>
            </div>

            {/* Skills & Proficiency */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-semibold uppercase tracking-[0.08em] text-[#8D9AB2]">
                  Skills &amp; Proficiency (1–5)
                </span>
                <span className="inline-flex items-center gap-1 text-[10px] text-[#35C98A]">
                  <ShieldCheck className="h-3 w-3" />
                  Verified
                </span>
              </div>
              <div className="space-y-1.5">
                {employee.skills.map((skill) => (
                  <div
                    key={skill.skillId}
                    className="flex items-center justify-between gap-2 rounded-[var(--radius-sm)] border border-[rgba(148,163,204,0.12)] bg-[#0A0F1D]/70 px-2.5 py-1.5"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="h-2 w-2 rounded-full shrink-0"
                        style={{ backgroundColor: skill.colorHex }}
                      />
                      <span className="truncate text-xs font-medium text-[#F4F6FC]">
                        {skill.name}
                      </span>
                      {skill.isPrimary && (
                        <Badge variant="primary" className="px-1.5 py-0 text-[9px]">
                          Primary
                        </Badge>
                      )}
                      {skill.verified && (
                        <CheckCircle2 className="h-3 w-3 text-[#35C98A] shrink-0" />
                      )}
                    </div>
                    <div className="flex items-center gap-1 shrink-0" aria-label={`Level ${skill.proficiency} of 5`}>
                      {[1, 2, 3, 4, 5].map((lvl) => (
                        <span
                          key={lvl}
                          className={cn(
                            'h-1.5 w-2.5 rounded-full',
                            lvl <= skill.proficiency ? 'bg-[#25D9E8]' : 'bg-[#1C2740]',
                          )}
                        />
                      ))}
                      <span className="font-mono-tech ml-1 text-[10px] text-[#8D9AB2]">
                        L{skill.proficiency}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Current Projects & Live Allocation Sync Controls (Task 8) */}
            <div className="space-y-2 border-t border-[rgba(148,163,204,0.12)] pt-3">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-semibold uppercase tracking-[0.08em] text-[#8D9AB2]">
                  Active Projects ({employee.allocations.length})
                </span>
                <span className="font-mono-tech text-[10px] text-[#25D9E8]">Live 3D Sync</span>
              </div>

              {employee.allocations.length === 0 ? (
                <p className="rounded-[var(--radius-sm)] border border-dashed border-[rgba(148,163,204,0.2)] px-3 py-2 text-xs text-[#63708A]">
                  No active project allocations — available on bench.
                </p>
              ) : (
                <div className="space-y-1.5">
                  {employee.allocations.map((alloc) => (
                    <div
                      key={alloc.id}
                      className="flex items-center justify-between gap-2 rounded-[var(--radius-sm)] border border-[rgba(148,163,204,0.14)] bg-[#0A0F1D]/80 px-2.5 py-2"
                    >
                      <button
                        type="button"
                        onClick={() => selectEntity({ type: 'PROJECT', id: alloc.projectId }, false)}
                        className="min-w-0 flex-1 text-left cursor-pointer"
                      >
                        <p className="truncate text-xs font-semibold text-[#F4F6FC]">
                          <span
                            className="mr-1.5 inline-block h-2 w-2 rounded-full"
                            style={{ backgroundColor: alloc.projectColor }}
                          />
                          {alloc.projectName}
                        </p>
                        <p className="font-mono-tech text-[10px] text-[#63708A]">
                          {alloc.projectCode} • {alloc.roleOnProject}
                        </p>
                      </button>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          aria-label={`Decrease allocation on ${alloc.projectName}`}
                          onClick={() => updateAllocationPct(alloc.id, alloc.allocationPct - 10)}
                          className="rounded border border-[rgba(148,163,204,0.2)] p-1 text-[#8D9AB2] hover:bg-[#1C2740] hover:text-[#F4F6FC] cursor-pointer"
                        >
                          <Minus className="h-3 w-3" />
                        </button>
                        <span className="font-mono-tech w-9 text-center text-xs font-semibold text-[#F4F6FC]">
                          {alloc.allocationPct}%
                        </span>
                        <button
                          type="button"
                          aria-label={`Increase allocation on ${alloc.projectName}`}
                          onClick={() => updateAllocationPct(alloc.id, alloc.allocationPct + 10)}
                          className="rounded border border-[rgba(148,163,204,0.2)] p-1 text-[#8D9AB2] hover:bg-[#1C2740] hover:text-[#F4F6FC] cursor-pointer"
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Remove allocation from ${alloc.projectName}`}
                          onClick={() => {
                            removeAllocation(alloc.id);
                            pushToast({
                              title: `Released from ${alloc.projectCode}`,
                              description: '3D avatar load, capacity ring, and project spline updated.',
                              severity: 'INFO',
                              category: 'SPATIAL',
                            });
                          }}
                          className="rounded p-1 text-[#63708A] hover:bg-[#FF5C75]/16 hover:text-[#FF8C9E] cursor-pointer"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Quick Live Allocation Assign */}
              <div className="flex items-center gap-1.5 pt-1">
                <div className="flex-1 min-w-0">
                  <Select
                    ariaLabel="Select project to allocate"
                    value={newAllocProjectId}
                    onValueChange={setNewAllocProjectId}
                    options={projects.map((p) => ({ value: p.id, label: `${p.code} — ${p.name}` }))}
                  />
                </div>
                <Button
                  variant="primary"
                  size="sm"
                  className="h-9 shrink-0"
                  onClick={() => {
                    if (!newAllocProjectId) return;
                    addAllocation(employee.id, newAllocProjectId, 25);
                    pushToast({
                      title: `Allocated +25% to ${employee.displayName}`,
                      description: '3D scene color, avatar height, and project spline synchronized.',
                      severity: 'SUCCESS',
                      category: 'SPATIAL',
                    });
                  }}
                >
                  <Plus className="h-3.5 w-3.5" />
                  +25%
                </Button>
              </div>
            </div>
          </div>
        </DataCard>
      );
    }
  }

  // 2. DEPARTMENT DETAIL PANEL (Task 5)
  if (selection?.type === 'DEPARTMENT') {
    const deptNode = layout.departmentMap.get(selection.id);
    if (deptNode) {
      const deptTeams = layout.teams.filter(
        (t) => t.team.departmentId === deptNode.department.id,
      );
      const isIsolated = filters.isolatedDepartmentId === deptNode.department.id;

      return (
        <DataCard
          title="Department Spatial Zone"
          subtitle={`${deptNode.department.code} • Lead: ${deptNode.department.leadDisplayName}`}
          accent="primary"
          badge={<Badge variant="primary">{deptNode.employeeCount} People</Badge>}
          footer={
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1">
                <Button
                  variant="secondary"
                  size="icon-sm"
                  aria-label="Previous department"
                  onClick={() => stepDepartment('prev')}
                >
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <Button
                  variant="secondary"
                  size="icon-sm"
                  aria-label="Next department"
                  onClick={() => stepDepartment('next')}
                >
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
              <Button variant="ghost" size="sm" onClick={returnToOrgOverview}>
                Overview
              </Button>
            </div>
          }
        >
          <div className="space-y-4">
            <div>
              <h2 className="text-lg font-bold text-[#F4F6FC]">{deptNode.department.name}</h2>
              <p className="mt-1 text-xs leading-relaxed text-[#8D9AB2]">
                {deptNode.department.description}
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              <Button
                variant={isIsolated ? 'cyan' : 'primary'}
                size="sm"
                onClick={() => isolateDepartment(isIsolated ? null : deptNode.department.id)}
              >
                <Eye className="h-3.5 w-3.5" />
                {isIsolated ? 'Exit Isolation' : 'Isolate Department'}
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setDepartmentCompareOpen(true)}
              >
                <BarChart3 className="h-3.5 w-3.5" />
                Compare Sizes
              </Button>
            </div>

            <ProgressBar
              label="Department Mean Workload"
              value={deptNode.avgWorkloadPct}
              max={120}
              tone={
                deptNode.avgWorkloadPct > 100
                  ? 'danger'
                  : deptNode.avgWorkloadPct > 85
                    ? 'warning'
                    : 'primary'
              }
            />

            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="rounded-[var(--radius-sm)] border border-[rgba(148,163,204,0.14)] bg-[#0A0F1D]/80 p-2">
                <span className="block text-[9px] uppercase text-[#63708A]">Teams</span>
                <span className="font-mono-tech text-sm font-bold text-[#F4F6FC]">
                  {deptNode.teamCount}
                </span>
              </div>
              <div className="rounded-[var(--radius-sm)] border border-[rgba(148,163,204,0.14)] bg-[#0A0F1D]/80 p-2">
                <span className="block text-[9px] uppercase text-[#63708A]">Available</span>
                <span className="font-mono-tech text-sm font-bold text-[#25D9E8]">
                  {deptNode.availableCount}
                </span>
              </div>
              <div className="rounded-[var(--radius-sm)] border border-[rgba(148,163,204,0.14)] bg-[#0A0F1D]/80 p-2">
                <span className="block text-[9px] uppercase text-[#63708A]">Overload</span>
                <span className="font-mono-tech text-sm font-bold text-[#FF5C75]">
                  {deptNode.overallocatedCount}
                </span>
              </div>
            </div>

            {/* Teams inside Department */}
            <div className="space-y-1.5">
              <span className="text-[10px] font-semibold uppercase tracking-[0.08em] text-[#8D9AB2]">
                Team Clusters (Click for Team Overview)
              </span>
              {deptTeams.map((t) => (
                <button
                  key={t.team.id}
                  type="button"
                  onClick={() => selectEntity({ type: 'TEAM', id: t.team.id }, true)}
                  className="flex w-full items-center justify-between gap-2 rounded-[var(--radius-sm)] border border-[rgba(148,163,204,0.14)] bg-[#0A0F1D]/80 px-3 py-2 text-left text-xs transition-colors cursor-pointer hover:border-[#25D9E8]/50 hover:bg-[#151E30]"
                >
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-[#F4F6FC]">{t.team.name}</p>
                    <p className="truncate text-[10px] text-[#63708A]">{t.team.focusArea}</p>
                  </div>
                  <span className="font-mono-tech text-[11px] text-[#25D9E8] shrink-0">
                    {t.employeeCount}p • {t.avgWorkloadPct}%
                  </span>
                </button>
              ))}
            </div>
          </div>
        </DataCard>
      );
    }
  }

  // 3. TEAM CLUSTER DETAIL PANEL (Task 5 & Task 7 Team Overview)
  if (selection?.type === 'TEAM') {
    const teamNode = layout.teamMap.get(selection.id);
    if (teamNode) {
      const parentDept = layout.departmentMap.get(teamNode.team.departmentId);
      const members = employees.filter((e) => e.teamId === teamNode.team.id);
      const relatedLinks = layout.teamLinks.filter(
        (l) => l.teamAId === teamNode.team.id || l.teamBId === teamNode.team.id,
      );

      return (
        <DataCard
          title="Team Cluster Overview"
          subtitle={`${teamNode.team.code} • ${parentDept?.department.name ?? ''}`}
          accent="cyan"
          badge={<Badge variant="cyan">{members.length} Members</Badge>}
          footer={
            <div className="flex items-center justify-between gap-2">
              {parentDept && (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() =>
                    selectEntity({ type: 'DEPARTMENT', id: parentDept.department.id }, true)
                  }
                >
                  Parent Dept
                </Button>
              )}
              <Button variant="ghost" size="sm" onClick={returnToOrgOverview}>
                Org Overview
              </Button>
            </div>
          }
        >
          <div className="space-y-4">
            <div>
              <h2 className="text-lg font-bold text-[#F4F6FC]">{teamNode.team.name}</h2>
              <p className="mt-0.5 text-xs text-[#8D9AB2]">Focus: {teamNode.team.focusArea}</p>
            </div>

            <ProgressBar
              label="Team Mean Workload"
              value={teamNode.avgWorkloadPct}
              max={120}
              tone="cyan"
            />

            {relatedLinks.length > 0 && (
              <div className="space-y-1">
                <span className="text-[10px] font-semibold uppercase tracking-[0.08em] text-[#8D9AB2]">
                  Cross-Team Project Links ({relatedLinks.length})
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {relatedLinks.slice(0, 5).map((link) => {
                    const peerId = link.teamAId === teamNode.team.id ? link.teamBId : link.teamAId;
                    const peer = layout.teamMap.get(peerId);
                    if (!peer) return null;
                    return (
                      <button
                        key={link.id}
                        type="button"
                        onClick={() => selectEntity({ type: 'TEAM', id: peer.team.id }, true)}
                        className="rounded-full border border-[#25D9E8]/35 bg-[#25D9E8]/12 px-2.5 py-0.5 text-[10px] font-medium text-[#7CF0FA] cursor-pointer hover:bg-[#25D9E8]/22"
                      >
                        {peer.team.name} ({link.sharedProjectCount})
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="space-y-1.5 max-h-60 overflow-y-auto pr-1">
              <span className="text-[10px] font-semibold uppercase tracking-[0.08em] text-[#8D9AB2]">
                Team Members (Click to Inspect)
              </span>
              {members.slice(0, 30).map((emp) => {
                const meta = WORKLOAD_VISUAL_META[emp.visualState];
                return (
                  <button
                    key={emp.id}
                    type="button"
                    onClick={() => selectEntity({ type: 'EMPLOYEE', id: emp.id }, true)}
                    className="flex w-full items-center justify-between gap-2 rounded-[var(--radius-sm)] border border-transparent bg-[#0A0F1D]/70 px-2.5 py-1.5 text-left text-xs transition-colors cursor-pointer hover:border-[#7867FF]/45 hover:bg-[#151E30]"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-medium text-[#F4F6FC]">{emp.displayName}</p>
                      <p className="truncate text-[10px] text-[#63708A]">{emp.roleTitle}</p>
                    </div>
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
          </div>
        </DataCard>
      );
    }
  }

  // 4. PROJECT CONSTELLATION HUB DETAIL PANEL
  if (selection?.type === 'PROJECT') {
    const projNode = layout.projectMap.get(selection.id);
    if (projNode) {
      const assigned = employees.filter((e) =>
        e.allocations.some((a) => a.projectId === projNode.project.id),
      );
      return (
        <DataCard
          title="Project Constellation Hub"
          subtitle={`${projNode.project.code} • Priority: ${projNode.project.priority}`}
          accent="cyan"
          badge={<Badge variant="cyan">{assigned.length} Assigned</Badge>}
          footer={
            <Button variant="ghost" size="sm" onClick={returnToOrgOverview}>
              Return to Overview
            </Button>
          }
        >
          <div className="space-y-4">
            <h2 className="text-lg font-bold text-[#F4F6FC]">{projNode.project.name}</h2>
            <ProgressBar
              label="Staffing Readiness"
              value={projNode.project.readinessPct}
              tone="cyan"
            />
            <div className="space-y-1.5 max-h-64 overflow-y-auto pr-1">
              <span className="text-[10px] font-semibold uppercase tracking-[0.08em] text-[#8D9AB2]">
                Allocated Contributors
              </span>
              {assigned.slice(0, 25).map((emp) => {
                const alloc = emp.allocations.find((a) => a.projectId === projNode.project.id);
                return (
                  <button
                    key={emp.id}
                    type="button"
                    onClick={() => selectEntity({ type: 'EMPLOYEE', id: emp.id }, true)}
                    className="flex w-full items-center justify-between gap-2 rounded-[var(--radius-sm)] bg-[#0A0F1D]/75 px-2.5 py-1.5 text-left text-xs cursor-pointer hover:bg-[#151E30]"
                  >
                    <span className="truncate font-medium text-[#F4F6FC]">{emp.displayName}</span>
                    <span className="font-mono-tech text-[11px] text-[#25D9E8] shrink-0">
                      {alloc?.allocationPct ?? 0}%
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </DataCard>
      );
    }
  }

  // 5. DEFAULT ORGANIZATIONAL OVERVIEW PANEL (Derived 100% from Live Store State)
  const counts = {
    AVAILABLE: employees.filter((e) => e.visualState === 'AVAILABLE').length,
    SUFFICIENT: employees.filter((e) => e.visualState === 'SUFFICIENT').length,
    ALLOCATED: employees.filter((e) => e.visualState === 'ALLOCATED').length,
    NEARING_CAPACITY: employees.filter((e) => e.visualState === 'NEARING_CAPACITY').length,
    OVERALLOCATED: employees.filter((e) => e.visualState === 'OVERALLOCATED').length,
  };
  const maxDeptCount = Math.max(1, ...layout.departments.map((d) => d.employeeCount));

  return (
    <div className="space-y-4">
      <DataCard
        title="Organization Digital Twin"
        subtitle={orgName}
        accent="primary"
        icon={<Globe className="h-4 w-4 text-[#7867FF]" />}
        badge={<Badge variant="cyan">{employees.length.toLocaleString()} Active</Badge>}
      >
        <div className="grid grid-cols-5 gap-1.5 text-center">
          {(
            [
              'AVAILABLE',
              'SUFFICIENT',
              'ALLOCATED',
              'NEARING_CAPACITY',
              'OVERALLOCATED',
            ] as const
          ).map((stateKey) => {
            const meta = WORKLOAD_VISUAL_META[stateKey];
            return (
              <button
                key={stateKey}
                type="button"
                onClick={() =>
                  useWorkforceStore
                    .getState()
                    .setFilter(
                      'workloadState',
                      filters.workloadState === stateKey ? null : stateKey,
                    )
                }
                className={cn(
                  'rounded-[var(--radius-sm)] border p-2 transition-colors cursor-pointer',
                  filters.workloadState === stateKey
                    ? 'border-[#7867FF] bg-[#7867FF]/18'
                    : 'border-[rgba(148,163,204,0.14)] bg-[#0A0F1D]/80 hover:border-[rgba(148,163,204,0.3)]',
                )}
              >
                <span
                  className="mx-auto block h-2 w-2 rounded-full"
                  style={{ backgroundColor: meta.colorHex }}
                />
                <span className="font-mono-tech mt-1 block text-xs font-bold text-[#F4F6FC]">
                  {counts[stateKey]}
                </span>
                <span className="block truncate text-[9px] text-[#8D9AB2]">{meta.shortLabel}</span>
              </button>
            );
          })}
        </div>
        <p className="mt-3 text-[11px] text-[#63708A]">
          Click any 3D employee avatar to open their detail panel, or double-click to focus the
          camera directly.
        </p>
      </DataCard>

      {/* Department Zones Navigator & Size Comparison */}
      <DataCard
        title="Department Zones"
        subtitle="Click to focus • Compare department sizes"
        accent="none"
        icon={<Building2 className="h-4 w-4 text-[#25D9E8]" />}
        badge={
          <Button
            variant="outline"
            size="sm"
            className="h-7 px-2 text-[11px]"
            onClick={() => setDepartmentCompareOpen(true)}
          >
            <BarChart3 className="h-3 w-3" />
            Compare
          </Button>
        }
      >
        <div className="space-y-2">
          {layout.departments.map((d) => {
            const pctWidth = Math.round((d.employeeCount / maxDeptCount) * 100);
            return (
              <button
                key={d.department.id}
                type="button"
                onClick={() => selectEntity({ type: 'DEPARTMENT', id: d.department.id }, true)}
                className="w-full rounded-[var(--radius-sm)] border border-transparent bg-[#0A0F1D]/70 p-2.5 text-left transition-colors cursor-pointer hover:border-[rgba(148,163,204,0.24)] hover:bg-[#151E30]"
              >
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="flex items-center gap-2 min-w-0 font-semibold text-[#F4F6FC]">
                    <span
                      className="h-2.5 w-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: d.department.accentColor }}
                    />
                    <span className="truncate">{d.department.name}</span>
                  </span>
                  <span className="font-mono-tech text-[11px] text-[#8D9AB2] shrink-0">
                    {d.employeeCount}p • {d.avgWorkloadPct}%
                  </span>
                </div>
                <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[#151E30]">
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${pctWidth}%`,
                      backgroundColor: d.department.accentColor,
                    }}
                  />
                </div>
              </button>
            );
          })}
        </div>

        <div className="mt-3 flex items-center justify-between border-t border-[rgba(148,163,204,0.12)] pt-2.5 text-[11px] text-[#63708A]">
          <span className="inline-flex items-center gap-1">
            <Users className="h-3.5 w-3.5 text-[#7867FF]" />
            {layout.teams.length} Teams
          </span>
          <span className="inline-flex items-center gap-1">
            <FolderKanban className="h-3.5 w-3.5 text-[#25D9E8]" />
            {layout.projects.length} Active Projects
          </span>
          <span className="inline-flex items-center gap-1">
            <Sparkles className="h-3.5 w-3.5 text-[#35C98A]" />
            Keys [ / ]
          </span>
        </div>
      </DataCard>
    </div>
  );
}
