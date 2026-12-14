import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  CheckSquare,
  FolderKanban,
  Gauge,
  Globe,
  RefreshCw,
  Users,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Badge, Button, DataCard, ErrorState, OrbitalSpinner, Select, Skeleton } from '@/components/ui';
import { buildDigitalTwinModel } from '@/features/digital-twin/adapters/spatialBuildingAdapter';
import { api } from '@/lib/api';
import { PageTransition } from '@/lib/motion/PageTransition';
import { useWorkforceStore } from '@/stores/workforceStore';

const LazyDigitalTwinPreview = lazy(async () => {
  const mod = await import('@/features/digital-twin/components/DigitalTwinViewport');
  return { default: mod.DigitalTwinViewport };
});

function AnimatedNumber({ value, suffix = '' }: { value: number; suffix?: string }) {
  const [display, setDisplay] = useState(0);
  useEffect(() => {
    const start = performance.now();
    const duration = 520;
    let raf = 0;
    const step = (now: number) => {
      const p = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      setDisplay(Number((value * eased).toFixed(value % 1 === 0 ? 0 : 1)));
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value]);
  return (
    <span className="font-mono-tech tabular-nums">
      {display}
      {suffix}
    </span>
  );
}

interface OverviewPayload {
  kpis: {
    totalEmployees: number;
    activeProjects: number;
    planningProjects: number;
    availableCapacityHours: number;
    allocatedCapacityHours: number;
    totalNetCapacityHours: number;
    overallUtilizationPct: number;
    overallocatedEmployees: number;
    availableEmployees: number;
    pendingStaffingRequests: number;
    openConflictsCount: number;
  };
  utilizationTrend: Array<{
    weekStart: string;
    utilizationPct: number;
    allocatedHours: number;
    availableHours: number;
  }>;
  departmentPerformance: Array<{
    id: string;
    code: string;
    name: string;
    accentColor: string;
    headcount: number;
    allocatedHours: number;
    availableHours: number;
    utilizationPct: number;
    overallocatedCount: number;
  }>;
  projectAllocationOverview: Array<{
    id: string;
    code: string;
    name: string;
    status: string;
    priority: string;
    accentColor: string;
    departmentName: string;
    assignedCount: number;
    requiredSlots: number;
    readinessPct: number;
    totalWeeklyHours: number;
  }>;
  skillDistribution: Array<{ category: string; count: number; avgProficiency: number }>;
  alerts: Array<{
    id: string;
    type: string;
    severity: string;
    employeeName: string;
    employeeCode: string;
    projectCode: string | null;
    explanation: string;
    recommendedAction: string;
  }>;
  recentActivities: Array<{
    id: string;
    actorEmail: string | null;
    actorRole: string | null;
    action: string;
    summary: string;
    createdAt: string;
  }>;
}

export function DashboardPage() {
  const [departmentId, setDepartmentId] = useState('ALL');
  const [projectId, setProjectId] = useState('ALL');

  const departments = useWorkforceStore((s) => s.departments);
  const teams = useWorkforceStore((s) => s.teams);
  const projects = useWorkforceStore((s) => s.projects);
  const employees = useWorkforceStore((s) => s.employees);
  const allocations = useWorkforceStore((s) => s.allocations);
  const fetchLiveSnapshot = useWorkforceStore((s) => s.fetchLiveSnapshot);

  useEffect(() => {
    void fetchLiveSnapshot();
  }, [fetchLiveSnapshot]);

  const previewTwinModel = useMemo(
    () =>
      buildDigitalTwinModel({
        departments,
        teams,
        projects,
        employees,
        allocations,
      }),
    [departments, teams, projects, employees, allocations],
  );

  const deptsQuery = useQuery({
    queryKey: ['departments', 'filter'],
    queryFn: () => api.get<{ data: Array<{ id: string; name: string; code: string }> }>('/api/departments'),
  });

  const projectsQuery = useQuery({
    queryKey: ['projects', 'filter'],
    queryFn: () => api.get<{ data: Array<{ id: string; code: string; name: string }> }>('/api/projects'),
  });

  const overviewQuery = useQuery({
    queryKey: ['overview', departmentId, projectId],
    queryFn: () => {
      const params = new URLSearchParams();
      if (departmentId !== 'ALL') params.set('departmentId', departmentId);
      if (projectId !== 'ALL') params.set('projectId', projectId);
      const qs = params.toString();
      return api.get<{ data: OverviewPayload }>(`/api/workforce/overview${qs ? `?${qs}` : ''}`);
    },
  });

  const overview = overviewQuery.data?.data;

  const deptOptions = [
    { value: 'ALL', label: 'All Departments' },
    ...(deptsQuery.data?.data.map((d) => ({ value: d.id, label: `${d.name} (${d.code})` })) ?? []),
  ];

  const projectOptions = [
    { value: 'ALL', label: 'All Projects' },
    ...(projectsQuery.data?.data.map((p) => ({ value: p.id, label: `${p.code} — ${p.name}` })) ?? []),
  ];

  return (
    <PageTransition className="space-y-5">
      {/* Header & Filters */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-bold tracking-tight text-[#F4F7FC] sm:text-2xl">
              Executive Workforce Overview
            </h1>
            <Badge variant="cyan" dot>
              Live PostgreSQL Telemetry
            </Badge>
          </div>
          <p className="mt-1 text-xs text-[#91A0B7]">
            Real-time organizational capacity, department utilization, project staffing health, and risk alerts.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="w-48">
            <Select
              ariaLabel="Filter by department"
              value={departmentId}
              onValueChange={setDepartmentId}
              options={deptOptions}
            />
          </div>
          <div className="w-52">
            <Select
              ariaLabel="Filter by project"
              value={projectId}
              onValueChange={setProjectId}
              options={projectOptions}
            />
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => void overviewQuery.refetch()}
            loading={overviewQuery.isFetching}
          >
            <RefreshCw className="h-3.5 w-3.5 text-[#43D9FF]" />
            Refresh
          </Button>
          <Link to="/universe">
            <Button variant="primary" size="sm">
              <Globe className="h-3.5 w-3.5" />
              Open 3D Twin
            </Button>
          </Link>
        </div>
      </div>

      {overviewQuery.isError ? (
        <ErrorState
          title="Unable to Load Executive Telemetry"
          message="Failed to reach the Staffora Spatial backend API."
          onRetry={() => void overviewQuery.refetch()}
        />
      ) : overviewQuery.isLoading || !overview ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <Skeleton key={i} className="h-28 w-full rounded-2xl" />
          ))}
        </div>
      ) : (
        <>
          {/* KPI Grid (8 core metrics) */}
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
            <DataCard
              title="Total Employees"
              subtitle={`${overview.kpis.availableEmployees} with high open capacity`}
              accent="cyan"
              icon={<Users className="h-4 w-4 text-[#43D9FF]" />}
            >
              <p className="text-3xl font-bold text-[#F4F7FC]">
                <AnimatedNumber value={overview.kpis.totalEmployees} />
              </p>
            </DataCard>

            <DataCard
              title="Overall Utilization"
              subtitle={`${overview.kpis.allocatedCapacityHours}h / ${overview.kpis.totalNetCapacityHours}h net weekly`}
              accent="primary"
              icon={<Gauge className="h-4 w-4 text-[#8B7CFF]" />}
            >
              <p className="text-3xl font-bold text-[#F4F7FC]">
                <AnimatedNumber value={overview.kpis.overallUtilizationPct} suffix="%" />
              </p>
            </DataCard>

            <DataCard
              title="Available Capacity"
              subtitle={`Allocated: ${overview.kpis.allocatedCapacityHours}h / wk`}
              accent="success"
              icon={<Activity className="h-4 w-4 text-[#31D6A0]" />}
            >
              <p className="text-3xl font-bold text-[#31D6A0]">
                <AnimatedNumber value={overview.kpis.availableCapacityHours} suffix="h" />
              </p>
            </DataCard>

            <DataCard
              title="Overallocated Staff"
              subtitle={`${overview.kpis.openConflictsCount} active conflicts detected`}
              accent={overview.kpis.overallocatedEmployees > 0 ? 'danger' : 'success'}
              icon={<AlertTriangle className="h-4 w-4 text-[#FF647C]" />}
            >
              <div className="flex items-end justify-between">
                <p className="text-3xl font-bold text-[#FF647C]">
                  <AnimatedNumber value={overview.kpis.overallocatedEmployees} />
                </p>
                <Link to="/conflicts" className="text-xs text-[#43D9FF] hover:underline">
                  Resolve →
                </Link>
              </div>
            </DataCard>

            <DataCard
              title="Active Projects"
              subtitle={`${overview.kpis.planningProjects} additional in planning`}
              accent="primary"
              icon={<FolderKanban className="h-4 w-4 text-[#8B7CFF]" />}
            >
              <p className="text-2xl font-bold text-[#F4F7FC]">
                <AnimatedNumber value={overview.kpis.activeProjects} />
              </p>
            </DataCard>

            <DataCard
              title="Allocated Capacity"
              subtitle="Committed weekly engineering hours"
              accent="cyan"
            >
              <p className="text-2xl font-bold text-[#43D9FF]">
                <AnimatedNumber value={overview.kpis.allocatedCapacityHours} suffix="h" />
              </p>
            </DataCard>

            <DataCard
              title="Pending Staffing Requests"
              subtitle="Awaiting Resource Manager approval"
              accent="warning"
              icon={<CheckSquare className="h-4 w-4 text-[#FFBE5C]" />}
            >
              <div className="flex items-end justify-between">
                <p className="text-2xl font-bold text-[#FFBE5C]">
                  <AnimatedNumber value={overview.kpis.pendingStaffingRequests} />
                </p>
                <Link to="/staffing" className="text-xs text-[#43D9FF] hover:underline">
                  Review →
                </Link>
              </div>
            </DataCard>

            <DataCard
              title="Department Health"
              subtitle={`${overview.departmentPerformance.length} active org units`}
              accent="success"
            >
              <p className="text-2xl font-bold text-[#F4F7FC]">
                {overview.departmentPerformance[0]?.code ?? '—'}{' '}
                <span className="text-xs font-normal text-[#91A0B7]">
                  peak ({overview.departmentPerformance[0]?.utilizationPct ?? 0}%)
                </span>
              </p>
            </DataCard>
          </div>

          {/* Primary Charts + 3D Mini Preview */}
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
            <DataCard
              className="xl:col-span-7"
              title="Workforce Utilization Trend"
              subtitle="Weekly organization-wide utilization % computed from live capacity_records"
              accent="cyan"
            >
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={overview.utilizationTrend}>
                    <defs>
                      <linearGradient id="utilGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#43D9FF" stopOpacity={0.35} />
                        <stop offset="95%" stopColor="#43D9FF" stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,204,0.12)" />
                    <XAxis dataKey="weekStart" stroke="#91A0B7" fontSize={11} />
                    <YAxis stroke="#91A0B7" fontSize={11} unit="%" domain={[0, 120]} />
                    <RechartsTooltip
                      contentStyle={{
                        backgroundColor: '#101827',
                        border: '1px solid rgba(148,163,204,0.25)',
                        borderRadius: 10,
                        fontSize: 12,
                      }}
                    />
                    <Area
                      type="monotone"
                      dataKey="utilizationPct"
                      name="Utilization %"
                      stroke="#43D9FF"
                      strokeWidth={2.4}
                      fill="url(#utilGrad)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </DataCard>

            <DataCard
              className="xl:col-span-5"
              title="Spatial 3D Workforce Preview"
              subtitle="Live WebGL view — click Launch for full interactive explorer"
              accent="primary"
              action={
                <Link to="/universe">
                  <Button variant="secondary" size="sm">
                    Full 3D
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </Button>
                </Link>
              }
            >
              <div className="h-64 w-full rounded-xl overflow-hidden border border-[rgba(148,163,204,0.16)]">
                <Suspense
                  fallback={
                    <div className="flex h-full items-center justify-center bg-[#080D18]">
                      <OrbitalSpinner label="Loading 3-Floor Digital Twin…" />
                    </div>
                  }
                >
                  <LazyDigitalTwinPreview
                    model={previewTwinModel}
                    departments={departments}
                    isFullscreen={false}
                    onToggleFullscreen={() => {}}
                    onSyncLive={() => void fetchLiveSnapshot()}
                    loadingLive={false}
                    compact
                  />
                </Suspense>
              </div>
            </DataCard>
          </div>

          {/* Department Capacity Stacked Bar + Skill Distribution */}
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
            <DataCard
              className="xl:col-span-7"
              title="Department Capacity Comparison"
              subtitle="Allocated vs Available weekly hours per department"
              accent="primary"
            >
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={overview.departmentPerformance}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,204,0.12)" />
                    <XAxis dataKey="code" stroke="#91A0B7" fontSize={11} />
                    <YAxis stroke="#91A0B7" fontSize={11} unit="h" />
                    <RechartsTooltip
                      contentStyle={{
                        backgroundColor: '#101827',
                        border: '1px solid rgba(148,163,204,0.25)',
                        borderRadius: 10,
                        fontSize: 12,
                      }}
                    />
                    <Bar dataKey="allocatedHours" name="Allocated (h)" stackId="cap" fill="#8B7CFF" radius={[0, 0, 4, 4]} />
                    <Bar dataKey="availableHours" name="Available (h)" stackId="cap" fill="#31D6A0" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </DataCard>

            <DataCard
              className="xl:col-span-5"
              title="Skill Distribution by Domain"
              subtitle="Verified & mapped employee competencies per category"
              accent="cyan"
            >
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={overview.skillDistribution} layout="vertical">
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,204,0.12)" />
                    <XAxis type="number" stroke="#91A0B7" fontSize={11} />
                    <YAxis type="category" dataKey="category" stroke="#91A0B7" fontSize={11} width={92} />
                    <RechartsTooltip
                      contentStyle={{
                        backgroundColor: '#101827',
                        border: '1px solid rgba(148,163,204,0.25)',
                        borderRadius: 10,
                        fontSize: 12,
                      }}
                    />
                    <Bar dataKey="count" name="Mapped Skills" radius={[0, 6, 6, 0]}>
                      {overview.skillDistribution.map((entry, idx) => (
                        <Cell
                          key={entry.category}
                          fill={['#43D9FF', '#8B7CFF', '#31D6A0', '#FFBE5C', '#60A5FA', '#FF647C'][idx % 6]}
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </DataCard>
          </div>

          {/* Project Allocation Overview + Workforce Alerts + Recent Activity */}
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
            <DataCard
              className="xl:col-span-5"
              title="Project Staffing Overview"
              subtitle="Live staffing readiness & committed hours"
              accent="primary"
              action={
                <Link to="/projects" className="text-xs text-[#43D9FF] hover:underline">
                  All Projects →
                </Link>
              }
            >
              <div className="space-y-3">
                {overview.projectAllocationOverview.map((p) => (
                  <Link
                    key={p.id}
                    to={`/projects/${p.id}`}
                    className="block rounded-xl border border-[rgba(148,163,204,0.14)] bg-[#101827]/70 p-3 hover:border-[#43D9FF]/40 transition-colors"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <span className="font-mono-tech text-[10px] text-[#43D9FF]">{p.code}</span>
                        <p className="truncate text-xs font-semibold text-[#F4F7FC]">{p.name}</p>
                      </div>
                      <Badge
                        variant={
                          p.readinessPct >= 100
                            ? 'success'
                            : p.readinessPct >= 70
                              ? 'warning'
                              : 'danger'
                        }
                      >
                        {p.readinessPct}% ready
                      </Badge>
                    </div>
                    <div className="mt-2 h-1.5 w-full rounded-full bg-[#162235] overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{ width: `${p.readinessPct}%`, backgroundColor: p.accentColor }}
                      />
                    </div>
                    <div className="mt-1.5 flex items-center justify-between text-[11px] text-[#91A0B7]">
                      <span>
                        {p.assignedCount}/{p.requiredSlots} roles filled
                      </span>
                      <span className="font-mono-tech">{p.totalWeeklyHours}h / wk</span>
                    </div>
                  </Link>
                ))}
              </div>
            </DataCard>

            <DataCard
              className="xl:col-span-4"
              title="Active Workforce Alerts"
              subtitle="Backend-detected capacity & scheduling risks"
              accent="danger"
              action={
                <Link to="/conflicts" className="text-xs text-[#43D9FF] hover:underline">
                  Conflict Center →
                </Link>
              }
            >
              {overview.alerts.length === 0 ? (
                <p className="py-6 text-center text-xs text-[#91A0B7]">
                  No active allocation conflicts detected.
                </p>
              ) : (
                <div className="space-y-2.5 max-h-[360px] overflow-y-auto pr-1">
                  {overview.alerts.map((a) => (
                    <div
                      key={a.id}
                      className="rounded-xl border border-[#FF647C]/25 bg-[#FF647C]/[0.06] p-3 space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-[#F4F7FC]">
                          {a.employeeName}
                        </span>
                        <Badge variant={a.severity === 'CRITICAL' ? 'danger' : 'warning'}>
                          {a.type.replace(/_/g, ' ')}
                        </Badge>
                      </div>
                      <p className="text-[11px] text-[#CBD5E8] leading-relaxed">{a.explanation}</p>
                      <p className="text-[10px] text-[#91A0B7]">Action: {a.recommendedAction}</p>
                    </div>
                  ))}
                </div>
              )}
            </DataCard>

            <DataCard
              className="xl:col-span-3"
              title="Recent Activity Trail"
              subtitle="Immutable backend audit feed"
              accent="cyan"
            >
              <div className="space-y-2.5 max-h-[360px] overflow-y-auto pr-1">
                {overview.recentActivities.map((act) => (
                  <div
                    key={act.id}
                    className="rounded-lg border border-[rgba(148,163,204,0.12)] bg-[#101827]/70 p-2.5"
                  >
                    <p className="text-[11px] font-medium text-[#F4F7FC] leading-snug">
                      {act.summary}
                    </p>
                    <div className="mt-1 flex items-center justify-between text-[10px] text-[#91A0B7]">
                      <span className="truncate">{act.actorEmail ?? 'system'}</span>
                      <span className="font-mono-tech shrink-0">
                        {new Date(act.createdAt).toLocaleDateString()}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </DataCard>
          </div>
        </>
      )}
    </PageTransition>
  );
}
