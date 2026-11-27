import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Plus,
  ShieldAlert,
  Sparkles,
  Trash2,
  UserPlus,
  XCircle,
} from 'lucide-react';
import {
  Badge,
  Button,
  DataCard,
  ErrorState,
  Input,
  Modal,
  Select,
  Skeleton,
} from '@/components/ui';
import { api, ApiError } from '@/lib/api';
import { PageTransition } from '@/lib/motion/PageTransition';
import { useAuthStore } from '@/stores/authStore';
import { useNotificationStore } from '@/stores/notificationStore';

interface ProjectDetailDTO {
  id: string;
  code: string;
  name: string;
  description: string | null;
  clientName: string | null;
  status: string;
  priority: string;
  startDate: string;
  endDate: string;
  budgetHours: number | null;
  department: { id: string; code: string; name: string };
  requirements: Array<{
    id: string;
    skillId: string;
    skillName: string;
    roleLabel: string;
    minProficiency: number;
    requiredHeadcount: number;
    fulfilledCount: number;
    requestedAllocationPct: number;
    startDate: string;
    endDate: string;
    isMandatory: boolean;
  }>;
  assignments: Array<{
    id: string;
    employeeId: string;
    employeeName: string;
    employeeCode: string;
    departmentName: string;
    roleOnProject: string;
    allocationPct: number;
    allocatedHoursPerWeek: number;
    startDate: string;
    endDate: string;
    status: string;
    overrideAuthorized: boolean;
  }>;
}

interface ValidationResult {
  valid: boolean;
  canProceedWithOverride: boolean;
  requiresOverride: boolean;
  projectedPeakUtilizationPct: number;
  checks: Array<{ check: string; passed: boolean; severity: string; message: string }>;
  conflicts: Array<{ conflictType: string; severity: string; explanation: string; recommendedAction: string }>;
}

export function ProjectDetailPage() {
  const { id } = useParams();
  const queryClient = useQueryClient();
  const hasPermission = useAuthStore((s) => s.hasPermission);
  const pushToast = useNotificationStore((s) => s.pushToast);

  const canAllocate = hasPermission('allocations:write');
  const canOverride = hasPermission('allocations:override');
  const canEditProject = hasPermission('projects:write');

  const [allocModalOpen, setAllocModalOpen] = useState(false);
  const [reqModalOpen, setReqModalOpen] = useState(false);
  const [validationResult, setValidationResult] = useState<ValidationResult | null>(null);
  const [allocError, setAllocError] = useState<string | null>(null);
  const [recentSpatialLink, setRecentSpatialLink] = useState<{
    employeeId: string;
    employeeName: string;
    allocationPct: number;
  } | null>(null);

  const [allocForm, setAllocForm] = useState({
    employeeId: '',
    requirementId: 'NONE',
    roleOnProject: 'Senior Engineer',
    allocationPct: '40',
    startDate: '',
    endDate: '',
    overrideAuthorized: false,
    overrideReason: '',
  });

  const [reqForm, setReqForm] = useState({
    skillId: '',
    roleLabel: '',
    minProficiency: '4',
    requiredHeadcount: '1',
    requestedAllocationPct: '50',
  });

  const projectQuery = useQuery({
    queryKey: ['projects', id],
    queryFn: () => api.get<{ data: ProjectDetailDTO }>(`/api/projects/${id}`),
    enabled: Boolean(id),
  });

  const candidatesQuery = useQuery({
    queryKey: ['projects', id, 'candidates'],
    queryFn: () =>
      api.get<{
        data: {
          candidates: Array<{
            employeeId: string;
            employeeCode: string;
            fullName: string;
            position: string;
            departmentName: string;
            currentUtilizationPct: number;
            remainingCapacityPct: number;
            matchedSkillName: string | null;
            matchedProficiency: number;
            overallFitScore: number;
          }>;
        };
      }>(`/api/projects/${id}/candidate-matches`),
    enabled: Boolean(id),
  });

  const employeesQuery = useQuery({
    queryKey: ['employees', 'all-short'],
    queryFn: () =>
      api.get<{ data: Array<{ id: string; employeeCode: string; fullName: string; currentWorkloadPct: number }> }>(
        '/api/employees?limit=100',
      ),
  });

  const skillsQuery = useQuery({
    queryKey: ['skills'],
    queryFn: () => api.get<{ data: Array<{ id: string; name: string; category: string }> }>('/api/skills'),
  });

  const validateMut = useMutation({
    mutationFn: () =>
      api.post<{ data: ValidationResult }>('/api/allocations/validate', {
        employeeId: allocForm.employeeId,
        projectId: id,
        requirementId: allocForm.requirementId === 'NONE' ? null : allocForm.requirementId,
        roleOnProject: allocForm.roleOnProject,
        allocationPct: Number(allocForm.allocationPct),
        startDate: allocForm.startDate,
        endDate: allocForm.endDate,
        overrideAuthorized: allocForm.overrideAuthorized,
        overrideReason: allocForm.overrideReason || null,
      }),
    onSuccess: (res) => setValidationResult(res.data),
    onError: (err) => setAllocError(err instanceof ApiError ? err.message : 'Validation failed.'),
  });

  const createAllocMut = useMutation({
    mutationFn: () =>
      api.post('/api/allocations', {
        employeeId: allocForm.employeeId,
        projectId: id,
        requirementId: allocForm.requirementId === 'NONE' ? null : allocForm.requirementId,
        roleOnProject: allocForm.roleOnProject,
        allocationPct: Number(allocForm.allocationPct),
        startDate: allocForm.startDate,
        endDate: allocForm.endDate,
        overrideAuthorized: allocForm.overrideAuthorized,
        overrideReason: allocForm.overrideReason || null,
      }),
    onSuccess: () => {
      const assignedEmp = employeesQuery.data?.data.find((e) => e.id === allocForm.employeeId);
      setRecentSpatialLink({
        employeeId: allocForm.employeeId,
        employeeName: assignedEmp?.fullName ?? 'Employee',
        allocationPct: Number(allocForm.allocationPct),
      });
      void queryClient.invalidateQueries({ queryKey: ['projects', id] });
      void queryClient.invalidateQueries({ queryKey: ['overview'] });
      void queryClient.invalidateQueries({ queryKey: ['conflicts'] });
      setAllocModalOpen(false);
      setValidationResult(null);
      pushToast({
        title: 'Employee Allocated Transactionally',
        description: 'Weekly capacity records, conflict engine, and 3D Universe updated.',
        severity: 'SUCCESS',
        category: 'SYSTEM',
        recordInCenter: false,
      });
    },
    onError: (err) => {
      if (err instanceof ApiError) {
        setAllocError(err.message);
        const val = (err.details as { validation?: ValidationResult } | undefined)?.validation;
        if (val) setValidationResult(val);
      } else {
        setAllocError('Failed to save allocation.');
      }
    },
  });

  const removeAllocMut = useMutation({
    mutationFn: (allocId: string) => api.delete(`/api/allocations/${allocId}`),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['projects', id] });
      void queryClient.invalidateQueries({ queryKey: ['overview'] });
      pushToast({ title: 'Assignment Released', severity: 'INFO', category: 'SYSTEM', recordInCenter: false });
    },
  });

  const addReqMut = useMutation({
    mutationFn: () =>
      api.post(`/api/projects/${id}/requirements`, {
        skillId: reqForm.skillId,
        roleLabel: reqForm.roleLabel,
        minProficiency: Number(reqForm.minProficiency),
        requiredHeadcount: Number(reqForm.requiredHeadcount),
        requestedAllocationPct: Number(reqForm.requestedAllocationPct),
        startDate: project?.startDate,
        endDate: project?.endDate,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['projects', id] });
      setReqModalOpen(false);
      pushToast({ title: 'Staffing Requirement Added', severity: 'SUCCESS', category: 'SYSTEM', recordInCenter: false });
    },
  });

  const project = projectQuery.data?.data;

  const openAllocModal = (presetEmployeeId?: string) => {
    setAllocError(null);
    setValidationResult(null);
    setAllocForm({
      employeeId: presetEmployeeId ?? employeesQuery.data?.data[0]?.id ?? '',
      requirementId: project?.requirements[0]?.id ?? 'NONE',
      roleOnProject: project?.requirements[0]?.roleLabel ?? 'Project Specialist',
      allocationPct: String(project?.requirements[0]?.requestedAllocationPct ?? 40),
      startDate: project?.startDate ?? new Date().toISOString().slice(0, 10),
      endDate: project?.endDate ?? new Date(Date.now() + 60 * 86400000).toISOString().slice(0, 10),
      overrideAuthorized: false,
      overrideReason: '',
    });
    setAllocModalOpen(true);
  };

  if (projectQuery.isError) {
    return (
      <ErrorState
        title="Project Not Found"
        message="Unable to load project workspace."
        onRetry={() => void projectQuery.refetch()}
      />
    );
  }

  if (projectQuery.isLoading || !project) {
    return <Skeleton className="h-96 w-full rounded-2xl" />;
  }

  return (
    <PageTransition className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link to="/projects">
            <Button variant="ghost" size="sm">
              <ArrowLeft className="h-4 w-4" />
              Projects
            </Button>
          </Link>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-bold text-[#F4F7FC] sm:text-2xl">{project.name}</h1>
              <Badge variant="cyan">{project.code}</Badge>
              <Badge variant={project.priority === 'CRITICAL' ? 'danger' : 'warning'}>
                {project.priority}
              </Badge>
            </div>
            <p className="mt-0.5 text-xs text-[#91A0B7]">
              {project.department.name} • {project.startDate} → {project.endDate} • Sponsor:{' '}
              {project.clientName ?? 'Internal'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {canEditProject && (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setReqForm({
                  skillId: skillsQuery.data?.data[0]?.id ?? '',
                  roleLabel: '',
                  minProficiency: '4',
                  requiredHeadcount: '1',
                  requestedAllocationPct: '50',
                });
                setReqModalOpen(true);
              }}
            >
              <Plus className="h-3.5 w-3.5" />
              Add Requirement
            </Button>
          )}
          {canAllocate && (
            <Button variant="primary" size="sm" onClick={() => openAllocModal()}>
              <UserPlus className="h-3.5 w-3.5" />
              Assign Employee
            </Button>
          )}
        </div>
      </div>

      {/* Confirmed Spatial Connection Pulse (Triggered ONLY After Backend Commit) */}
      {recentSpatialLink && (
        <div className="glass-card rounded-2xl border border-[#32D6A1]/40 bg-[#32D6A1]/[0.07] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 text-xs">
            <span className="h-2.5 w-2.5 rounded-full bg-[#32D6A1] shadow-[0_0_12px_#32D6A1]" />
            <span className="text-[#F4F7FC]">
              <strong>Spatial Conduit Linked:</strong> {recentSpatialLink.employeeName} ({recentSpatialLink.allocationPct}%) ⟶{' '}
              <span className="font-mono-tech text-[#4ADFFF]">{project.code}</span> confirmed by PostgreSQL.
            </span>
          </div>
          <Link to="/universe">
            <Button variant="cyan" size="sm">
              Inspect Link in 3D Explorer →
            </Button>
          </Link>
        </div>
      )}

      {/* Requirements + Active Allocations */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        <DataCard
          className="xl:col-span-5"
          title="Staffing Requirements"
          subtitle="Required roles, skills, minimum proficiency & allocation %"
          accent="primary"
        >
          <div className="space-y-2.5">
            {project.requirements.map((r) => (
              <div
                key={r.id}
                className="rounded-xl border border-[rgba(148,163,204,0.14)] bg-[#101827]/75 p-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-[#F4F7FC]">{r.roleLabel}</p>
                  <Badge variant={r.fulfilledCount >= r.requiredHeadcount ? 'success' : 'warning'}>
                    {r.fulfilledCount}/{r.requiredHeadcount} filled
                  </Badge>
                </div>
                <p className="mt-1 text-[11px] text-[#91A0B7]">
                  Skill: <span className="text-[#43D9FF]">{r.skillName}</span> (Min L{r.minProficiency}) • Target {r.requestedAllocationPct}%
                </p>
              </div>
            ))}
          </div>
        </DataCard>

        <DataCard
          className="xl:col-span-7"
          title={`Allocated Team Members (${project.assignments.length})`}
          subtitle="Live project assignments synced with capacity_records"
          accent="cyan"
        >
          <div className="space-y-2.5">
            {project.assignments.map((a) => (
              <div
                key={a.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[rgba(148,163,204,0.14)] bg-[#101827]/75 px-3.5 py-2.5"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <Link
                      to={`/employees/${a.employeeId}`}
                      className="text-xs font-semibold text-[#F4F7FC] hover:text-[#43D9FF]"
                    >
                      {a.employeeName}
                    </Link>
                    <span className="font-mono-tech text-[10px] text-[#91A0B7]">{a.employeeCode}</span>
                    {a.overrideAuthorized && <Badge variant="warning">Policy Override</Badge>}
                  </div>
                  <p className="text-[11px] text-[#91A0B7]">
                    {a.roleOnProject} • {a.startDate} → {a.endDate}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant="primary">
                    {a.allocationPct}% ({a.allocatedHoursPerWeek}h/wk)
                  </Badge>
                  {canAllocate && (
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`Remove ${a.employeeName}`}
                      onClick={() => removeAllocMut.mutate(a.id)}
                    >
                      <Trash2 className="h-3.5 w-3.5 text-[#FF647C]" />
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </DataCard>
      </div>

      {/* Deterministic Ranked Candidate Matches */}
      <DataCard
        title="Smart Candidate Matches (Skill + Capacity Scoring)"
        subtitle="Ranked from live employee skills and remaining weekly headroom"
        accent="success"
        icon={<Sparkles className="h-4 w-4 text-[#31D6A0]" />}
      >
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {(candidatesQuery.data?.data.candidates ?? []).slice(0, 6).map((c) => (
            <div
              key={c.employeeId}
              className="rounded-xl border border-[rgba(148,163,204,0.14)] bg-[#101827]/80 p-3 flex flex-col justify-between gap-2"
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#F4F7FC]">{c.fullName}</span>
                  <Badge variant={c.overallFitScore >= 80 ? 'success' : 'cyan'}>
                    {c.overallFitScore}% fit
                  </Badge>
                </div>
                <p className="text-[11px] text-[#91A0B7]">{c.position} • {c.departmentName}</p>
                <p className="mt-1 font-mono-tech text-[10px] text-[#43D9FF]">
                  {c.matchedSkillName ? `${c.matchedSkillName} L${c.matchedProficiency}` : 'General'} •{' '}
                  {c.remainingCapacityPct}% free
                </p>
              </div>
              {canAllocate && (
                <Button variant="secondary" size="sm" onClick={() => openAllocModal(c.employeeId)}>
                  <UserPlus className="h-3.5 w-3.5" />
                  Validate &amp; Assign
                </Button>
              )}
            </div>
          ))}
        </div>
      </DataCard>

      {/* 6-Point Pre-Assignment Validation & Allocation Modal */}
      <Modal
        open={allocModalOpen}
        onOpenChange={setAllocModalOpen}
        title="Assign Employee with 6-Point Backend Validation"
        description="Checks active status, required skill, proficiency, date availability, remaining capacity, and conflicts before saving."
        size="lg"
      >
        <div className="space-y-4">
          {allocError && (
            <div className="rounded-xl border border-[#FF647C]/40 bg-[#FF647C]/12 px-3.5 py-2.5 text-xs text-[#FFB3BF]">
              {allocError}
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[#CBD5E8]">Employee</label>
              <Select
                ariaLabel="Employee"
                value={allocForm.employeeId}
                onValueChange={(v) => {
                  setAllocForm((f) => ({ ...f, employeeId: v }));
                  setValidationResult(null);
                }}
                options={(employeesQuery.data?.data ?? []).map((e) => ({
                  value: e.id,
                  label: `${e.fullName} (${e.employeeCode} • ${e.currentWorkloadPct}% load)`,
                }))}
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[#CBD5E8]">Linked Requirement</label>
              <Select
                ariaLabel="Requirement"
                value={allocForm.requirementId}
                onValueChange={(v) => {
                  const found = project.requirements.find((r) => r.id === v);
                  setAllocForm((f) => ({
                    ...f,
                    requirementId: v,
                    roleOnProject: found?.roleLabel ?? f.roleOnProject,
                    allocationPct: found ? String(found.requestedAllocationPct) : f.allocationPct,
                  }));
                  setValidationResult(null);
                }}
                options={[
                  { value: 'NONE', label: 'General Project Allocation' },
                  ...project.requirements.map((r) => ({
                    value: r.id,
                    label: `${r.roleLabel} (${r.skillName} L${r.minProficiency}+)`,
                  })),
                ]}
              />
            </div>

            <Input
              label="Role on Project"
              value={allocForm.roleOnProject}
              onChange={(e) => setAllocForm((f) => ({ ...f, roleOnProject: e.target.value }))}
            />
            <Input
              label="Allocation %"
              type="number"
              min="5"
              max="100"
              value={allocForm.allocationPct}
              onChange={(e) => {
                setAllocForm((f) => ({ ...f, allocationPct: e.target.value }));
                setValidationResult(null);
              }}
            />
            <Input
              label="Start Date"
              type="date"
              value={allocForm.startDate}
              onChange={(e) => setAllocForm((f) => ({ ...f, startDate: e.target.value }))}
            />
            <Input
              label="End Date"
              type="date"
              value={allocForm.endDate}
              onChange={(e) => setAllocForm((f) => ({ ...f, endDate: e.target.value }))}
            />
          </div>

          {/* 6-Point Validation Panel */}
          {validationResult && (
            <div className="rounded-xl border border-[rgba(148,163,204,0.2)] bg-[#101827] p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#F4F7FC]">
                  Backend 6-Point Validation Report
                </span>
                <Badge variant={validationResult.valid ? 'success' : 'danger'}>
                  Peak Projected Load: {validationResult.projectedPeakUtilizationPct}%
                </Badge>
              </div>
              <div className="space-y-1.5">
                {validationResult.checks.map((chk) => (
                  <div key={chk.check} className="flex items-start gap-2 text-xs">
                    {chk.passed ? (
                      <CheckCircle2 className="h-4 w-4 text-[#31D6A0] shrink-0 mt-0.5" />
                    ) : chk.severity === 'WARNING' ? (
                      <AlertTriangle className="h-4 w-4 text-[#FFBE5C] shrink-0 mt-0.5" />
                    ) : (
                      <XCircle className="h-4 w-4 text-[#FF647C] shrink-0 mt-0.5" />
                    )}
                    <span className="text-[#CBD5E8]">{chk.message}</span>
                  </div>
                ))}
              </div>

              {validationResult.requiresOverride && validationResult.canProceedWithOverride && canOverride && (
                <div className="border-t border-[rgba(148,163,204,0.14)] pt-3 space-y-2">
                  <label className="flex items-center gap-2 text-xs font-medium text-[#FFBE5C] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={allocForm.overrideAuthorized}
                      onChange={(e) =>
                        setAllocForm((f) => ({ ...f, overrideAuthorized: e.target.checked }))
                      }
                    />
                    Authorize explicit over-allocation policy override (up to 120% hard ceiling)
                  </label>
                  {allocForm.overrideAuthorized && (
                    <Input
                      label="Override Justification (Recorded in Audit Log)"
                      required
                      placeholder="Explain executive approval or sprint priority..."
                      value={allocForm.overrideReason}
                      onChange={(e) =>
                        setAllocForm((f) => ({ ...f, overrideReason: e.target.value }))
                      }
                    />
                  )}
                </div>
              )}
            </div>
          )}

          <div className="flex flex-wrap justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setAllocModalOpen(false)}>
              Cancel
            </Button>
            <Button
              type="button"
              variant="secondary"
              loading={validateMut.isPending}
              onClick={() => {
                setAllocError(null);
                validateMut.mutate();
              }}
            >
              <ShieldAlert className="h-4 w-4 text-[#43D9FF]" />
              Run 6-Point Validation
            </Button>
            <Button
              type="button"
              variant="primary"
              loading={createAllocMut.isPending}
              onClick={() => {
                setAllocError(null);
                createAllocMut.mutate();
              }}
            >
              Confirm Allocation
            </Button>
          </div>
        </div>
      </Modal>

      {/* Add Requirement Modal */}
      <Modal open={reqModalOpen} onOpenChange={setReqModalOpen} title="Add Project Staffing Requirement" size="sm">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            addReqMut.mutate();
          }}
          className="space-y-4"
        >
          <Input
            label="Role Label"
            required
            placeholder="e.g. Senior Backend Architect"
            value={reqForm.roleLabel}
            onChange={(e) => setReqForm((r) => ({ ...r, roleLabel: e.target.value }))}
          />
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-[#CBD5E8]">Required Skill</label>
            <Select
              ariaLabel="Required skill"
              value={reqForm.skillId}
              onValueChange={(v) => setReqForm((r) => ({ ...r, skillId: v }))}
              options={(skillsQuery.data?.data ?? []).map((s) => ({ value: s.id, label: s.name }))}
            />
          </div>
          <div className="grid grid-cols-3 gap-2">
            <Input
              label="Min Lvl"
              type="number"
              min="1"
              max="5"
              value={reqForm.minProficiency}
              onChange={(e) => setReqForm((r) => ({ ...r, minProficiency: e.target.value }))}
            />
            <Input
              label="Headcount"
              type="number"
              min="1"
              max="20"
              value={reqForm.requiredHeadcount}
              onChange={(e) => setReqForm((r) => ({ ...r, requiredHeadcount: e.target.value }))}
            />
            <Input
              label="Target %"
              type="number"
              min="5"
              max="100"
              value={reqForm.requestedAllocationPct}
              onChange={(e) => setReqForm((r) => ({ ...r, requestedAllocationPct: e.target.value }))}
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setReqModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={addReqMut.isPending}>
              Add Requirement
            </Button>
          </div>
        </form>
      </Modal>
    </PageTransition>
  );
}
