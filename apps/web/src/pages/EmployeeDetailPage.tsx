import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Clock,
  FolderKanban,
  History,
  Plus,
  ShieldCheck,
  Target,
  Trash2,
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
import { EmployeeAvatarShowcase } from '@/features/spatial/components3d/EmployeeAvatarShowcase';
import { api, ApiError } from '@/lib/api';
import { PageTransition } from '@/lib/motion/PageTransition';
import { useAuthStore } from '@/stores/authStore';
import { useNotificationStore } from '@/stores/notificationStore';

interface EmployeeDetailPayload {
  id: string;
  employeeCode: string;
  fullName: string;
  email: string;
  position: string;
  seniority: string;
  employmentStatus: string;
  location: string;
  timezone: string;
  joinDate: string;
  defaultWeeklyHours: number;
  bio: string | null;
  department: { id: string; code: string; name: string; accentColor: string };
  team: { id: string; code: string; name: string };
  currentCapacity: {
    baseCapacityHours: number;
    leaveHours: number;
    holidayHours: number;
    netAvailableHours: number;
    allocatedHours: number;
    remainingHours: number;
    utilizationPct: number;
    statusBand: string;
  } | null;
  skills: Array<{
    id: string;
    skillId: string;
    name: string;
    category: string;
    colorHex: string;
    proficiencyLevel: number;
    yearsExperience: number;
    isPrimary: boolean;
    verificationStatus: string;
  }>;
  workingSchedules: Array<{
    id: string;
    effectiveFrom: string;
    hoursPerWeek: number;
    notes: string | null;
  }>;
  leaves: Array<{
    id: string;
    leaveType: string;
    startDate: string;
    endDate: string;
    hoursPerDay: number;
    status: string;
    reason: string | null;
  }>;
  assignments: Array<{
    id: string;
    projectId: string;
    projectCode: string;
    projectName: string;
    roleOnProject: string;
    allocationPct: number;
    allocatedHoursPerWeek: number;
    startDate: string;
    endDate: string;
    status: string;
  }>;
  capacityTimeline: Array<{
    weekStartDate: string;
    netAvailableHours: number;
    allocatedHours: number;
    remainingHours: number;
    utilizationPct: number;
    statusBand: string;
  }>;
  history: Array<{ id: string; action: string; summary: string; createdAt: string }>;
}

const PROFICIENCY_LABELS = ['', '1 - Beginner', '2 - Basic', '3 - Intermediate', '4 - Advanced', '5 - Expert'];

export function EmployeeDetailPage() {
  const { id } = useParams();
  const queryClient = useQueryClient();
  const hasPermission = useAuthStore((s) => s.hasPermission);
  const pushToast = useNotificationStore((s) => s.pushToast);

  const canManageSkills = hasPermission('skills:write') || hasPermission('skills:map_self');
  const canVerifySkills = hasPermission('skills:verify');
  const canManageCapacity = hasPermission('capacity:write');

  const [skillModalOpen, setSkillModalOpen] = useState(false);
  const [leaveModalOpen, setLeaveModalOpen] = useState(false);
  const [skillForm, setSkillForm] = useState({ skillId: '', proficiencyLevel: '4', yearsExperience: '3', isPrimary: false });
  const [leaveForm, setLeaveForm] = useState({
    leaveType: 'ANNUAL',
    startDate: new Date().toISOString().slice(0, 10),
    endDate: new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 10),
    hoursPerDay: '8',
    reason: '',
  });

  const detailQuery = useQuery({
    queryKey: ['employees', id],
    queryFn: () => api.get<{ data: EmployeeDetailPayload }>(`/api/employees/${id}`),
    enabled: Boolean(id),
  });

  const skillsCatalogQuery = useQuery({
    queryKey: ['skills'],
    queryFn: () => api.get<{ data: Array<{ id: string; name: string; category: string }> }>('/api/skills'),
  });

  const addSkillMut = useMutation({
    mutationFn: () =>
      api.post(`/api/employees/${id}/skills`, {
        skillId: skillForm.skillId,
        proficiencyLevel: Number(skillForm.proficiencyLevel),
        yearsExperience: Number(skillForm.yearsExperience),
        isPrimary: skillForm.isPrimary,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['employees', id] });
      setSkillModalOpen(false);
      pushToast({ title: 'Skill Mapped', severity: 'SUCCESS', category: 'SYSTEM', recordInCenter: false });
    },
    onError: (err) => {
      pushToast({
        title: 'Skill Update Failed',
        description: err instanceof ApiError ? err.message : 'Unable to save skill.',
        severity: 'CRITICAL',
        category: 'SYSTEM',
        recordInCenter: false,
      });
    },
  });

  const verifySkillMut = useMutation({
    mutationFn: (skillId: string) => api.post(`/api/employees/${id}/skills/${skillId}/verify`),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['employees', id] });
      pushToast({ title: 'Skill Verified', severity: 'SUCCESS', category: 'SYSTEM', recordInCenter: false });
    },
  });

  const removeSkillMut = useMutation({
    mutationFn: (skillId: string) => api.delete(`/api/employees/${id}/skills/${skillId}`),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['employees', id] }),
  });

  const addLeaveMut = useMutation({
    mutationFn: () =>
      api.post(`/api/employees/${id}/leaves`, {
        leaveType: leaveForm.leaveType,
        startDate: leaveForm.startDate,
        endDate: leaveForm.endDate,
        hoursPerDay: Number(leaveForm.hoursPerDay),
        reason: leaveForm.reason,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['employees', id] });
      void queryClient.invalidateQueries({ queryKey: ['capacity'] });
      setLeaveModalOpen(false);
      pushToast({
        title: 'Leave Recorded & Capacity Recalculated',
        severity: 'SUCCESS',
        category: 'SYSTEM',
        recordInCenter: false,
      });
    },
  });

  const emp = detailQuery.data?.data;

  if (detailQuery.isError) {
    return (
      <ErrorState
        title="Employee Not Found"
        message="Unable to load employee 360° intelligence profile."
        onRetry={() => void detailQuery.refetch()}
      />
    );
  }

  if (detailQuery.isLoading || !emp) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-32 w-full rounded-2xl" />
        <Skeleton className="h-72 w-full rounded-2xl" />
      </div>
    );
  }

  const primarySkill = emp.skills.find((s) => s.isPrimary) ?? emp.skills[0];

  return (
    <PageTransition className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link to="/employees">
            <Button variant="ghost" size="sm">
              <ArrowLeft className="h-4 w-4" />
              Directory
            </Button>
          </Link>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-bold text-[#F4F7FC] sm:text-2xl">{emp.fullName}</h1>
              <Badge variant="outline">{emp.employeeCode}</Badge>
              <Badge variant={emp.employmentStatus === 'ACTIVE' ? 'success' : 'warning'} dot>
                {emp.employmentStatus}
              </Badge>
            </div>
            <p className="mt-0.5 text-xs text-[#94A3B8]">
              {emp.position} ({emp.seniority}) • {emp.department.name} / {emp.team.name} •{' '}
              {emp.location}
            </p>
          </div>
        </div>
      </div>

      {/* Top Row: Live Interactive 3D Employee Avatar + Capacity Telemetry */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        <div className="xl:col-span-5">
          <EmployeeAvatarShowcase
            employeeId={emp.id}
            fullName={emp.fullName}
            positionTitle={emp.position}
            utilizationPct={emp.currentCapacity?.utilizationPct ?? 0}
            accentColor={emp.department.accentColor}
            skillColor={primarySkill?.colorHex ?? '#4ADFFF'}
          />
        </div>

        <div className="xl:col-span-7 flex flex-col gap-4">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <DataCard title="Base Capacity" accent="cyan">
              <p className="font-mono-tech text-2xl font-bold">
                {emp.currentCapacity?.baseCapacityHours ?? emp.defaultWeeklyHours}h
              </p>
              <p className="text-[11px] text-[#94A3B8]">per week</p>
            </DataCard>
            <DataCard title="Net Available" accent="primary">
              <p className="font-mono-tech text-2xl font-bold">
                {emp.currentCapacity?.netAvailableHours ?? emp.defaultWeeklyHours}h
              </p>
              <p className="text-[11px] text-[#94A3B8]">after leave &amp; holidays</p>
            </DataCard>
            <DataCard title="Allocated" accent="warning">
              <p className="font-mono-tech text-2xl font-bold">
                {emp.currentCapacity?.allocatedHours ?? 0}h
              </p>
              <p className="text-[11px] text-[#94A3B8]">active project load</p>
            </DataCard>
            <DataCard title="Remaining" accent="success">
              <p className="font-mono-tech text-2xl font-bold text-[#32D6A1]">
                {emp.currentCapacity?.remainingHours ?? emp.defaultWeeklyHours}h
              </p>
              <p className="text-[11px] text-[#94A3B8]">open headroom</p>
            </DataCard>
            <DataCard
              title="Utilization"
              accent={(emp.currentCapacity?.utilizationPct ?? 0) > 100 ? 'danger' : 'cyan'}
            >
              <p className="font-mono-tech text-2xl font-bold">
                {emp.currentCapacity?.utilizationPct ?? 0}%
              </p>
              <p className="text-[11px] text-[#94A3B8]">
                {emp.currentCapacity?.statusBand ?? 'AVAILABLE'}
              </p>
            </DataCard>
            <DataCard title="Join Date" accent="none">
              <p className="font-mono-tech text-lg font-bold text-[#F4F7FC]">{emp.joinDate}</p>
              <p className="text-[11px] text-[#94A3B8]">{emp.timezone}</p>
            </DataCard>
          </div>

          {/* Forecast Strip */}
          <DataCard
            title="Upcoming Weekly Capacity Forecast"
            subtitle="Remaining Capacity = Available Working Capacity − Active Allocation"
            accent="cyan"
            icon={<Clock className="h-4 w-4 text-[#4ADFFF]" />}
          >
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
              {emp.capacityTimeline.slice(0, 10).map((w) => (
                <div
                  key={w.weekStartDate}
                  className="rounded-xl border border-white/[0.08] bg-[#0D1422]/85 p-2.5 text-center"
                >
                  <p className="font-mono-tech text-[10px] text-[#94A3B8]">{w.weekStartDate}</p>
                  <p
                    className={`mt-1 font-mono-tech text-base font-bold ${
                      w.utilizationPct > 100
                        ? 'text-[#FF647C]'
                        : w.utilizationPct >= 85
                          ? 'text-[#FFBF69]'
                          : 'text-[#32D6A1]'
                    }`}
                  >
                    {w.utilizationPct}%
                  </p>
                  <p className="font-mono-tech text-[10px] text-[#64748B]">{w.remainingHours}h free</p>
                </div>
              ))}
            </div>
          </DataCard>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        <DataCard
          className="xl:col-span-6"
          title="Competency & Skill Profile"
          subtitle="Proficiency scale L1 (Beginner) to L5 (Expert)"
          accent="cyan"
          icon={<Target className="h-4 w-4 text-[#4ADFFF]" />}
          action={
            canManageSkills && (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  const first = skillsCatalogQuery.data?.data[0];
                  setSkillForm({
                    skillId: first?.id ?? '',
                    proficiencyLevel: '4',
                    yearsExperience: '3',
                    isPrimary: false,
                  });
                  setSkillModalOpen(true);
                }}
              >
                <Plus className="h-3.5 w-3.5" />
                Add Skill
              </Button>
            )
          }
        >
          <div className="space-y-2.5">
            {emp.skills.map((s) => (
              <div
                key={s.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/[0.08] bg-[#0D1422]/80 px-3.5 py-2.5"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-[#F4F7FC]">{s.name}</span>
                    {s.isPrimary && <Badge variant="cyan">Primary</Badge>}
                    <Badge variant={s.verificationStatus === 'VERIFIED' ? 'success' : 'outline'}>
                      {s.verificationStatus === 'VERIFIED' ? 'Verified' : 'Self-Reported'}
                    </Badge>
                  </div>
                  <p className="mt-0.5 text-[11px] text-[#94A3B8]">
                    {s.category} • {PROFICIENCY_LABELS[s.proficiencyLevel]} • {s.yearsExperience} yrs
                  </p>
                </div>

                <div className="flex items-center gap-1.5">
                  {canVerifySkills && s.verificationStatus !== 'VERIFIED' && (
                    <Button size="sm" variant="secondary" onClick={() => verifySkillMut.mutate(s.skillId)}>
                      <ShieldCheck className="h-3.5 w-3.5 text-[#32D6A1]" />
                      Verify
                    </Button>
                  )}
                  {canManageSkills && (
                    <Button size="icon-sm" variant="ghost" onClick={() => removeSkillMut.mutate(s.skillId)}>
                      <Trash2 className="h-3.5 w-3.5 text-[#FF647C]" />
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </DataCard>

        <DataCard
          className="xl:col-span-6"
          title="Project Assignment History"
          subtitle="Active and past project commitments"
          accent="primary"
          icon={<FolderKanban className="h-4 w-4 text-[#8B7CFF]" />}
        >
          {emp.assignments.length === 0 ? (
            <p className="py-6 text-center text-xs text-[#94A3B8]">No project assignments yet.</p>
          ) : (
            <div className="space-y-2.5">
              {emp.assignments.map((a) => (
                <Link
                  key={a.id}
                  to={`/projects/${a.projectId}`}
                  className="block rounded-xl border border-white/[0.08] bg-[#0D1422]/80 px-3.5 py-2.5 hover:border-[#4ADFFF]/45 transition-colors"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#F4F7FC]">
                      {a.projectCode} — {a.projectName}
                    </span>
                    <Badge variant={a.status === 'ACTIVE' ? 'primary' : 'outline'}>
                      {a.allocationPct}% ({a.allocatedHoursPerWeek}h/wk)
                    </Badge>
                  </div>
                  <p className="mt-1 text-[11px] text-[#94A3B8]">
                    {a.roleOnProject} • {a.startDate} → {a.endDate}
                  </p>
                </Link>
              ))}
            </div>
          )}
        </DataCard>
      </div>

      {/* Leaves & Activity History */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        <DataCard
          className="xl:col-span-5"
          title="Leave & Schedule Records"
          subtitle="Automatically factored into weekly capacity calculations"
          accent="warning"
          icon={<Calendar className="h-4 w-4 text-[#FFBF69]" />}
          action={
            canManageCapacity && (
              <Button variant="secondary" size="sm" onClick={() => setLeaveModalOpen(true)}>
                <Plus className="h-3.5 w-3.5" />
                Log Leave
              </Button>
            )
          }
        >
          {emp.leaves.length === 0 ? (
            <p className="py-4 text-xs text-[#94A3B8]">No leaves recorded.</p>
          ) : (
            <div className="space-y-2">
              {emp.leaves.map((l) => (
                <div
                  key={l.id}
                  className="rounded-lg border border-white/[0.08] bg-[#0D1422]/75 p-2.5 text-xs"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-[#F4F7FC]">{l.leaveType}</span>
                    <Badge variant="warning">{l.status}</Badge>
                  </div>
                  <p className="mt-0.5 font-mono-tech text-[11px] text-[#94A3B8]">
                    {l.startDate} → {l.endDate} ({l.hoursPerDay}h/day)
                  </p>
                  {l.reason && <p className="mt-0.5 text-[11px] text-[#64748B]">{l.reason}</p>}
                </div>
              ))}
            </div>
          )}
        </DataCard>

        <DataCard
          className="xl:col-span-7"
          title="Employee Activity History"
          subtitle="Audit records associated with this profile"
          accent="primary"
          icon={<History className="h-4 w-4 text-[#8B7CFF]" />}
        >
          {emp.history.length === 0 ? (
            <p className="py-4 text-xs text-[#94A3B8]">No recent activity history for this employee.</p>
          ) : (
            <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
              {emp.history.map((h) => (
                <div
                  key={h.id}
                  className="flex items-center justify-between gap-2 rounded-lg border border-white/[0.08] bg-[#0D1422]/75 px-3 py-2 text-xs"
                >
                  <span className="text-[#CBD5E8]">{h.summary}</span>
                  <span className="font-mono-tech text-[10px] text-[#64748B] shrink-0">
                    {new Date(h.createdAt).toLocaleDateString()}
                  </span>
                </div>
              ))}
            </div>
          )}
        </DataCard>
      </div>

      {/* Add Skill Modal */}
      <Modal open={skillModalOpen} onOpenChange={setSkillModalOpen} title="Map Skill to Employee" size="sm">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            addSkillMut.mutate();
          }}
          className="space-y-4"
        >
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-[#CBD5E8]">Skill</label>
            <Select
              ariaLabel="Select skill"
              value={skillForm.skillId}
              onValueChange={(v) => setSkillForm((f) => ({ ...f, skillId: v }))}
              options={(skillsCatalogQuery.data?.data ?? []).map((s) => ({
                value: s.id,
                label: `${s.name} (${s.category})`,
              }))}
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-[#CBD5E8]">Proficiency Level</label>
            <Select
              ariaLabel="Proficiency level"
              value={skillForm.proficiencyLevel}
              onValueChange={(v) => setSkillForm((f) => ({ ...f, proficiencyLevel: v }))}
              options={[1, 2, 3, 4, 5].map((lvl) => ({
                value: String(lvl),
                label: PROFICIENCY_LABELS[lvl]!,
              }))}
            />
          </div>
          <Input
            label="Years Experience"
            type="number"
            step="0.5"
            min="0"
            max="40"
            value={skillForm.yearsExperience}
            onChange={(e) => setSkillForm((f) => ({ ...f, yearsExperience: e.target.value }))}
          />
          <label className="flex items-center gap-2 text-xs text-[#CBD5E8] cursor-pointer">
            <input
              type="checkbox"
              checked={skillForm.isPrimary}
              onChange={(e) => setSkillForm((f) => ({ ...f, isPrimary: e.target.checked }))}
            />
            Set as Primary Skill
          </label>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setSkillModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={addSkillMut.isPending}>
              <CheckCircle2 className="h-4 w-4" />
              Save Skill
            </Button>
          </div>
        </form>
      </Modal>

      {/* Log Leave Modal */}
      <Modal
        open={leaveModalOpen}
        onOpenChange={setLeaveModalOpen}
        title="Record Employee Leave"
        description="Leave automatically recalculates weekly net available capacity and detects schedule clashes."
        size="sm"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            addLeaveMut.mutate();
          }}
          className="space-y-4"
        >
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-[#CBD5E8]">Leave Type</label>
            <Select
              ariaLabel="Leave type"
              value={leaveForm.leaveType}
              onValueChange={(v) => setLeaveForm((f) => ({ ...f, leaveType: v }))}
              options={[
                { value: 'ANNUAL', label: 'Annual PTO' },
                { value: 'SICK', label: 'Sick Leave' },
                { value: 'TRAINING', label: 'Training / Conference' },
                { value: 'PERSONAL', label: 'Personal Leave' },
                { value: 'SABBATICAL', label: 'Sabbatical' },
              ]}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Start Date"
              type="date"
              value={leaveForm.startDate}
              onChange={(e) => setLeaveForm((f) => ({ ...f, startDate: e.target.value }))}
            />
            <Input
              label="End Date"
              type="date"
              value={leaveForm.endDate}
              onChange={(e) => setLeaveForm((f) => ({ ...f, endDate: e.target.value }))}
            />
          </div>
          <Input
            label="Reason / Notes"
            value={leaveForm.reason}
            onChange={(e) => setLeaveForm((f) => ({ ...f, reason: e.target.value }))}
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setLeaveModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={addLeaveMut.isPending}>
              Record Leave
            </Button>
          </div>
        </form>
      </Modal>
    </PageTransition>
  );
}
