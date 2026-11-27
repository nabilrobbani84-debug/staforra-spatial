import { useState } from 'react';
import { Link } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, Calendar, Gauge, Plus, Trash2 } from 'lucide-react';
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

interface CapacityPayload {
  weeks: string[];
  summary: {
    totalEmployees: number;
    availableCount: number;
    partiallyAllocatedCount: number;
    fullyAllocatedCount: number;
    overallocatedCount: number;
    unavailableCount: number;
    totalWeeklyNetHours: number;
    totalWeeklyAllocatedHours: number;
    totalWeeklyRemainingHours: number;
  };
  rows: Array<{
    employeeId: string;
    employeeCode: string;
    fullName: string;
    position: string;
    employmentStatus: string;
    department: { id: string; code: string; name: string; accentColor: string };
    weeklyCapacityHours: number;
    netAvailableHours: number;
    allocatedHours: number;
    remainingHours: number;
    utilizationPct: number;
    remainingCapacityPct: number;
    statusBand: string;
    monthlyAvailableHours: number;
    monthlyAllocatedHours: number;
    monthlyRemainingHours: number;
    weeks: Array<{
      weekStart: string;
      netAvailableHours: number;
      allocatedHours: number;
      remainingHours: number;
      leaveHours: number;
      holidayHours: number;
      utilizationPct: number;
      statusBand: string;
    }>;
  }>;
  holidays: Array<{ id: string; name: string; date: string; region: string; hoursDeducted: number }>;
  upcomingLeaves: Array<{
    id: string;
    employeeId: string;
    employeeName: string;
    employeeCode: string;
    leaveType: string;
    startDate: string;
    endDate: string;
    hoursPerDay: number;
    reason: string | null;
  }>;
}

function CircularCapacityGauge({
  label,
  valuePct,
  subtitle,
  color,
}: {
  label: string;
  valuePct: number;
  subtitle: string;
  color: string;
}) {
  const radius = 32;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, valuePct));
  const offset = circumference - (clamped / 100) * circumference;

  return (
    <div className="glass-card rounded-2xl p-4 flex items-center gap-4">
      <div className="relative h-20 w-20 shrink-0">
        <svg className="h-20 w-20 -rotate-90" viewBox="0 0 80 80" aria-hidden="true">
          <circle
            cx="40"
            cy="40"
            r={radius}
            fill="none"
            stroke="rgba(255,255,255,0.08)"
            strokeWidth="6"
          />
          <circle
            cx="40"
            cy="40"
            r={radius}
            fill="none"
            stroke={color}
            strokeWidth="6"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            className="transition-all duration-700"
          />
        </svg>
        <span
          className="font-mono-tech absolute inset-0 flex items-center justify-center text-sm font-bold"
          style={{ color }}
        >
          {Math.round(valuePct)}%
        </span>
      </div>
      <div className="min-w-0">
        <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#94A3B8]">
          {label}
        </p>
        <p className="mt-1 text-xs text-[#CBD5E8]">{subtitle}</p>
      </div>
    </div>
  );
}

function heatCellClass(pct: number, band: string): string {
  if (band === 'UNAVAILABLE') return 'bg-[#334155]/60 text-[#94A3B8]';
  if (pct > 100) return 'bg-[#FF647C]/35 text-[#FFB3BF] border border-[#FF647C]/50 font-bold';
  if (pct >= 90) return 'bg-[#FFBE5C]/30 text-[#FFE0A6] border border-[#FFBE5C]/40';
  if (pct > 40) return 'bg-[#8B7CFF]/25 text-[#D8D2FF]';
  return 'bg-[#31D6A0]/20 text-[#86F2CE]';
}

export function CapacityPage() {
  const queryClient = useQueryClient();
  const canWrite = useAuthStore((s) => s.hasPermission('capacity:write'));
  const pushToast = useNotificationStore((s) => s.pushToast);

  const [departmentId, setDepartmentId] = useState('ALL');
  const [weeksCount, setWeeksCount] = useState('8');
  const [holidayModalOpen, setHolidayModalOpen] = useState(false);
  const [holidayForm, setHolidayForm] = useState({
    name: '',
    date: new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10),
    region: 'GLOBAL',
    hoursDeducted: '8',
  });

  const deptsQuery = useQuery({
    queryKey: ['departments'],
    queryFn: () => api.get<{ data: Array<{ id: string; name: string }> }>('/api/departments'),
  });

  const capacityQuery = useQuery({
    queryKey: ['capacity', departmentId, weeksCount],
    queryFn: () => {
      const p = new URLSearchParams({ weeks: weeksCount });
      if (departmentId !== 'ALL') p.set('departmentId', departmentId);
      return api.get<{ data: CapacityPayload }>(`/api/workforce/capacity?${p.toString()}`);
    },
  });

  const addHolidayMut = useMutation({
    mutationFn: () =>
      api.post('/api/workforce/holidays', {
        ...holidayForm,
        hoursDeducted: Number(holidayForm.hoursDeducted),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['capacity'] });
      void queryClient.invalidateQueries({ queryKey: ['overview'] });
      setHolidayModalOpen(false);
      setHolidayForm({ name: '', date: new Date().toISOString().slice(0, 10), region: 'GLOBAL', hoursDeducted: '8' });
      pushToast({
        title: 'Holiday Added & All Capacities Recalculated',
        severity: 'SUCCESS',
        category: 'SYSTEM',
        recordInCenter: false,
      });
    },
    onError: (err) => {
      pushToast({
        title: 'Unable to Add Holiday',
        description: err instanceof ApiError ? err.message : 'Check holiday fields.',
        severity: 'CRITICAL',
        category: 'SYSTEM',
        recordInCenter: false,
      });
    },
  });

  const deleteHolidayMut = useMutation({
    mutationFn: (id: string) => api.delete(`/api/workforce/holidays/${id}`),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['capacity'] }),
  });

  const cap = capacityQuery.data?.data;

  return (
    <PageTransition className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold text-[#F4F7FC] sm:text-2xl">
              Workload &amp; Capacity Monitoring
            </h1>
            <Badge variant="cyan">Remaining = Available − Active Allocation</Badge>
          </div>
          <p className="mt-1 text-xs text-[#91A0B7]">
            Individual schedules, approved leaves, company holidays, and active assignment date ranges computed weekly &amp; monthly.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="w-44">
            <Select
              ariaLabel="Filter department"
              value={departmentId}
              onValueChange={setDepartmentId}
              options={[
                { value: 'ALL', label: 'All Departments' },
                ...(deptsQuery.data?.data.map((d) => ({ value: d.id, label: d.name })) ?? []),
              ]}
            />
          </div>
          <div className="w-32">
            <Select
              ariaLabel="Weeks horizon"
              value={weeksCount}
              onValueChange={setWeeksCount}
              options={[
                { value: '6', label: '6 Weeks' },
                { value: '8', label: '8 Weeks' },
                { value: '12', label: '12 Weeks' },
              ]}
            />
          </div>
          {canWrite && (
            <Button variant="primary" size="sm" onClick={() => setHolidayModalOpen(true)}>
              <Plus className="h-4 w-4" />
              Add Holiday
            </Button>
          )}
        </div>
      </div>

      {capacityQuery.isError ? (
        <ErrorState
          title="Failed to Load Capacity Ledger"
          message="Could not retrieve weekly capacity timeline."
          onRetry={() => void capacityQuery.refetch()}
        />
      ) : capacityQuery.isLoading || !cap ? (
        <Skeleton className="h-96 w-full rounded-2xl" />
      ) : (
        <>
          {/* Animated Circular Capacity Ring Telemetry */}
          <div className="grid grid-cols-1 gap-3.5 md:grid-cols-3">
            <CircularCapacityGauge
              label="Org Committed Load"
              valuePct={
                cap.summary.totalWeeklyNetHours > 0
                  ? (cap.summary.totalWeeklyAllocatedHours / cap.summary.totalWeeklyNetHours) * 100
                  : 0
              }
              subtitle={`${cap.summary.totalWeeklyAllocatedHours}h allocated / ${cap.summary.totalWeeklyNetHours}h net`}
              color="#8B7CFF"
            />
            <CircularCapacityGauge
              label="Remaining Open Capacity"
              valuePct={
                cap.summary.totalWeeklyNetHours > 0
                  ? (cap.summary.totalWeeklyRemainingHours / cap.summary.totalWeeklyNetHours) * 100
                  : 0
              }
              subtitle={`${cap.summary.totalWeeklyRemainingHours}h weekly bench headroom`}
              color="#32D6A1"
            />
            <CircularCapacityGauge
              label="Overallocation Risk Share"
              valuePct={
                cap.summary.totalEmployees > 0
                  ? (cap.summary.overallocatedCount / cap.summary.totalEmployees) * 100
                  : 0
              }
              subtitle={`${cap.summary.overallocatedCount} of ${cap.summary.totalEmployees} staff above 100%`}
              color={cap.summary.overallocatedCount > 0 ? '#FF647C' : '#4ADFFF'}
            />
          </div>

          {/* Status Distribution Strip */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            <DataCard title="Available" accent="cyan">
              <p className="font-mono-tech text-2xl font-bold text-[#43D9FF]">{cap.summary.availableCount}</p>
            </DataCard>
            <DataCard title="Partial" accent="primary">
              <p className="font-mono-tech text-2xl font-bold text-[#8B7CFF]">
                {cap.summary.partiallyAllocatedCount}
              </p>
            </DataCard>
            <DataCard title="Fully Allocated" accent="warning">
              <p className="font-mono-tech text-2xl font-bold text-[#FFBE5C]">
                {cap.summary.fullyAllocatedCount}
              </p>
            </DataCard>
            <DataCard title="Overallocated" accent="danger">
              <p className="font-mono-tech text-2xl font-bold text-[#FF647C]">
                {cap.summary.overallocatedCount}
              </p>
            </DataCard>
            <DataCard title="Unavailable" accent="none">
              <p className="font-mono-tech text-2xl font-bold text-[#91A0B7]">
                {cap.summary.unavailableCount}
              </p>
            </DataCard>
            <DataCard title="Open Headroom" accent="success">
              <p className="font-mono-tech text-2xl font-bold text-[#31D6A0]">
                {cap.summary.totalWeeklyRemainingHours}h
              </p>
            </DataCard>
          </div>

          {/* Interactive Weekly Capacity Timeline */}
          <DataCard
            title="Interactive Weekly & Monthly Capacity Timeline"
            subtitle="Hover any cell to inspect net available hours, leave/holiday deductions, and active allocation"
            accent="cyan"
            icon={<Gauge className="h-4 w-4 text-[#43D9FF]" />}
          >
            <div className="overflow-x-auto">
              <table className="w-full text-left text-[11px]">
                <thead>
                  <tr className="border-b border-[rgba(148,163,204,0.14)] text-[#91A0B7]">
                    <th className="sticky left-0 z-10 bg-[#101827] px-3 py-2.5 min-w-[180px]">
                      Employee
                    </th>
                    <th className="px-2.5 py-2.5 text-center">Wk Cap</th>
                    <th className="px-2.5 py-2.5 text-center">Monthly Free</th>
                    {cap.weeks.map((w) => (
                      <th key={w} className="px-2 py-2.5 text-center font-mono-tech min-w-[78px]">
                        {w.slice(5)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[rgba(148,163,204,0.08)]">
                  {cap.rows.map((row) => (
                    <tr key={row.employeeId} className="hover:bg-[#162235]/50">
                      <td className="sticky left-0 z-10 bg-[#0D1424] px-3 py-2">
                        <Link
                          to={`/employees/${row.employeeId}`}
                          className="font-semibold text-[#F4F7FC] hover:text-[#43D9FF]"
                        >
                          {row.fullName}
                        </Link>
                        <p className="text-[10px] text-[#91A0B7]">
                          {row.department.code} • {row.statusBand.replace(/_/g, ' ')}
                        </p>
                      </td>
                      <td className="px-2.5 py-2 text-center font-mono-tech text-[#CBD5E8]">
                        {row.weeklyCapacityHours}h
                      </td>
                      <td className="px-2.5 py-2 text-center font-mono-tech text-[#31D6A0]">
                        {row.monthlyRemainingHours}h
                      </td>
                      {row.weeks.map((wk) => (
                        <td key={wk.weekStart} className="px-1 py-1.5 text-center">
                          <div
                            title={`Week ${wk.weekStart}: ${wk.allocatedHours}h allocated / ${wk.netAvailableHours}h net (Leave: ${wk.leaveHours}h, Holiday: ${wk.holidayHours}h, Remaining: ${wk.remainingHours}h)`}
                            className={`mx-auto rounded-md px-1.5 py-1 font-mono-tech text-[11px] ${heatCellClass(wk.utilizationPct, wk.statusBand)}`}
                          >
                            <div>{Math.round(wk.utilizationPct)}%</div>
                            <div className="text-[9px] opacity-80">
                              {wk.leaveHours > 0 ? `PTO ${wk.leaveHours}h` : `${wk.remainingHours}h`}
                            </div>
                          </div>
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </DataCard>

          {/* Upcoming Leaves & Company Holidays */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <DataCard
              title="Approved Employee Leaves"
              subtitle="Automatically deducted from weekly available working capacity"
              accent="warning"
              icon={<AlertTriangle className="h-4 w-4 text-[#FFBE5C]" />}
            >
              {cap.upcomingLeaves.length === 0 ? (
                <p className="py-4 text-xs text-[#91A0B7]">No upcoming leaves in this window.</p>
              ) : (
                <div className="space-y-2">
                  {cap.upcomingLeaves.map((l) => (
                    <div
                      key={l.id}
                      className="flex items-center justify-between gap-2 rounded-xl border border-[rgba(148,163,204,0.14)] bg-[#101827]/75 px-3 py-2 text-xs"
                    >
                      <div>
                        <Link to={`/employees/${l.employeeId}`} className="font-semibold text-[#F4F7FC] hover:text-[#43D9FF]">
                          {l.employeeName} ({l.employeeCode})
                        </Link>
                        <p className="font-mono-tech text-[11px] text-[#91A0B7]">
                          {l.startDate} → {l.endDate} • {l.hoursPerDay}h/day
                        </p>
                      </div>
                      <Badge variant="warning">{l.leaveType}</Badge>
                    </div>
                  ))}
                </div>
              )}
            </DataCard>

            <DataCard
              title="Organization Holidays"
              subtitle="Deducted across matching employee regions/timezones"
              accent="primary"
              icon={<Calendar className="h-4 w-4 text-[#8B7CFF]" />}
            >
              <div className="space-y-2">
                {cap.holidays.map((h) => (
                  <div
                    key={h.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-[rgba(148,163,204,0.14)] bg-[#101827]/75 px-3 py-2 text-xs"
                  >
                    <div>
                      <p className="font-semibold text-[#F4F7FC]">{h.name}</p>
                      <p className="font-mono-tech text-[11px] text-[#91A0B7]">
                        {h.date} • Region: {h.region} • −{h.hoursDeducted}h
                      </p>
                    </div>
                    {canWrite && (
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label={`Delete ${h.name}`}
                        onClick={() => deleteHolidayMut.mutate(h.id)}
                      >
                        <Trash2 className="h-3.5 w-3.5 text-[#FF647C]" />
                      </Button>
                    )}
                  </div>
                ))}
              </div>
            </DataCard>
          </div>
        </>
      )}

      <Modal open={holidayModalOpen} onOpenChange={setHolidayModalOpen} title="Add Company Holiday" size="sm">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            addHolidayMut.mutate();
          }}
          className="space-y-4"
        >
          <Input
            label="Holiday Name"
            required
            placeholder="e.g. Q1 Recharge Day"
            value={holidayForm.name}
            onChange={(e) => setHolidayForm((h) => ({ ...h, name: e.target.value }))}
          />
          <Input
            label="Date"
            type="date"
            required
            value={holidayForm.date}
            onChange={(e) => setHolidayForm((h) => ({ ...h, date: e.target.value }))}
          />
          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Region"
              value={holidayForm.region}
              onChange={(e) => setHolidayForm((h) => ({ ...h, region: e.target.value }))}
            />
            <Input
              label="Hours Deducted"
              type="number"
              min="1"
              max="12"
              value={holidayForm.hoursDeducted}
              onChange={(e) => setHolidayForm((h) => ({ ...h, hoursDeducted: e.target.value }))}
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setHolidayModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={addHolidayMut.isPending}>
              Add &amp; Recalculate
            </Button>
          </div>
        </form>
      </Modal>
    </PageTransition>
  );
}
