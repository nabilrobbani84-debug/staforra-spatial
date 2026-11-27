import { useState } from 'react';
import { Link } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowRight, FolderKanban, Plus, Search } from 'lucide-react';
import {
  Badge,
  Button,
  DataCard,
  EmptyState,
  Input,
  Modal,
  Select,
  Skeleton,
} from '@/components/ui';
import { api, ApiError } from '@/lib/api';
import { PageTransition } from '@/lib/motion/PageTransition';
import { useAuthStore } from '@/stores/authStore';
import { useNotificationStore } from '@/stores/notificationStore';

interface ProjectListItem {
  id: string;
  code: string;
  name: string;
  description: string | null;
  clientName: string | null;
  status: string;
  priority: string;
  accentColor: string;
  startDate: string;
  endDate: string;
  requiredSlots: number;
  assignedCount: number;
  readinessPct: number;
  allocatedHoursPerWeek: number;
  openConflictsCount: number;
  pendingRequestsCount: number;
  department: { id: string; code: string; name: string };
}

export function ProjectsPage() {
  const queryClient = useQueryClient();
  const canWrite = useAuthStore((s) => s.hasPermission('projects:write'));
  const pushToast = useNotificationStore((s) => s.pushToast);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [createOpen, setCreateOpen] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [form, setForm] = useState({
    code: '',
    name: '',
    clientName: 'Internal Enterprise',
    departmentId: '',
    status: 'PLANNING',
    priority: 'HIGH',
    accentColor: '#43D9FF',
    startDate: new Date().toISOString().slice(0, 10),
    endDate: new Date(Date.now() + 90 * 86400000).toISOString().slice(0, 10),
    budgetHours: '1200',
    description: '',
  });

  const deptsQuery = useQuery({
    queryKey: ['departments'],
    queryFn: () => api.get<{ data: Array<{ id: string; name: string }> }>('/api/departments'),
  });

  const projectsQuery = useQuery({
    queryKey: ['projects', search, statusFilter],
    queryFn: () => {
      const p = new URLSearchParams();
      if (search.trim()) p.set('search', search.trim());
      if (statusFilter !== 'ALL') p.set('status', statusFilter);
      return api.get<{ data: ProjectListItem[] }>(`/api/projects?${p.toString()}`);
    },
  });

  const createMut = useMutation({
    mutationFn: () =>
      api.post('/api/projects', {
        ...form,
        budgetHours: form.budgetHours ? Number(form.budgetHours) : undefined,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['projects'] });
      void queryClient.invalidateQueries({ queryKey: ['overview'] });
      setCreateOpen(false);
      pushToast({ title: 'Project Created', severity: 'SUCCESS', category: 'SYSTEM', recordInCenter: false });
    },
    onError: (err) => setFormError(err instanceof ApiError ? err.message : 'Failed to create project.'),
  });

  const projects = projectsQuery.data?.data ?? [];
  const departments = deptsQuery.data?.data ?? [];

  return (
    <PageTransition className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold text-[#F4F7FC] sm:text-2xl">
              Projects &amp; Resource Allocation
            </h1>
            <Badge variant="primary">{projects.length} Initiatives</Badge>
          </div>
          <p className="mt-1 text-xs text-[#91A0B7]">
            Define staffing requirements, evaluate candidates, and assign resources with 6-point backend conflict validation.
          </p>
        </div>

        {canWrite && (
          <Button
            variant="primary"
            size="sm"
            onClick={() => {
              setFormError(null);
              setForm((f) => ({ ...f, departmentId: f.departmentId || departments[0]?.id || '' }));
              setCreateOpen(true);
            }}
          >
            <Plus className="h-4 w-4" />
            Create Project
          </Button>
        )}
      </div>

      <div className="glass-panel rounded-xl p-3 grid grid-cols-1 gap-2.5 sm:grid-cols-12">
        <div className="sm:col-span-8">
          <Input
            placeholder="Search projects by name, code, or client…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            leadingIcon={<Search className="h-4 w-4" />}
            clearable
            onClear={() => setSearch('')}
          />
        </div>
        <div className="sm:col-span-4">
          <Select
            ariaLabel="Filter project status"
            value={statusFilter}
            onValueChange={setStatusFilter}
            options={[
              { value: 'ALL', label: 'All Statuses' },
              { value: 'ACTIVE', label: 'Active' },
              { value: 'PLANNING', label: 'Planning' },
              { value: 'ON_HOLD', label: 'On Hold' },
              { value: 'COMPLETED', label: 'Completed' },
            ]}
          />
        </div>
      </div>

      {projectsQuery.isLoading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-56 w-full rounded-2xl" />
          ))}
        </div>
      ) : projects.length === 0 ? (
        <EmptyState
          icon={<FolderKanban className="h-6 w-6" />}
          title="No Matching Projects"
          description="Adjust your search filter or create a new enterprise initiative."
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {projects.map((p) => (
            <DataCard
              key={p.id}
              title={p.name}
              subtitle={`${p.code} • ${p.department.name}`}
              accent={p.openConflictsCount > 0 ? 'danger' : p.status === 'ACTIVE' ? 'cyan' : 'primary'}
              badge={
                <Badge variant={p.priority === 'CRITICAL' ? 'danger' : p.priority === 'HIGH' ? 'warning' : 'cyan'}>
                  {p.priority}
                </Badge>
              }
              footer={
                <div className="flex items-center justify-between">
                  <span className="font-mono-tech text-[11px] text-[#91A0B7]">
                    {p.startDate} → {p.endDate}
                  </span>
                  <Link to={`/projects/${p.id}`}>
                    <Button variant="secondary" size="sm">
                      Allocate &amp; Manage
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Button>
                  </Link>
                </div>
              }
            >
              <div className="space-y-3">
                <p className="text-xs text-[#91A0B7] line-clamp-2 min-h-[32px]">
                  {p.description ?? 'Enterprise delivery initiative.'}
                </p>

                <div className="space-y-1">
                  <div className="flex justify-between text-[11px]">
                    <span className="text-[#CBD5E8]">Staffing Readiness</span>
                    <span className="font-mono-tech font-semibold text-[#43D9FF]">{p.readinessPct}%</span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-[#101827] overflow-hidden">
                    <div
                      className="h-full rounded-full"
                      style={{ width: `${p.readinessPct}%`, backgroundColor: p.accentColor }}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="rounded-lg bg-[#101827]/80 p-2">
                    <p className="font-mono-tech text-sm font-bold text-[#F4F7FC]">
                      {p.assignedCount}/{p.requiredSlots}
                    </p>
                    <p className="text-[10px] text-[#91A0B7]">Roles</p>
                  </div>
                  <div className="rounded-lg bg-[#101827]/80 p-2">
                    <p className="font-mono-tech text-sm font-bold text-[#31D6A0]">
                      {p.allocatedHoursPerWeek}h
                    </p>
                    <p className="text-[10px] text-[#91A0B7]">Wk Hrs</p>
                  </div>
                  <div className="rounded-lg bg-[#101827]/80 p-2">
                    <p
                      className={`font-mono-tech text-sm font-bold ${
                        p.openConflictsCount > 0 ? 'text-[#FF647C]' : 'text-[#91A0B7]'
                      }`}
                    >
                      {p.openConflictsCount}
                    </p>
                    <p className="text-[10px] text-[#91A0B7]">Conflicts</p>
                  </div>
                </div>
              </div>
            </DataCard>
          ))}
        </div>
      )}

      <Modal open={createOpen} onOpenChange={setCreateOpen} title="Create Enterprise Project" size="lg">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setFormError(null);
            createMut.mutate();
          }}
          className="space-y-4"
        >
          {formError && (
            <div className="rounded-xl border border-[#FF647C]/40 bg-[#FF647C]/12 px-3.5 py-2 text-xs text-[#FFB3BF]">
              {formError}
            </div>
          )}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Input
              label="Project Code"
              required
              placeholder="PRJ-NOVA"
              value={form.code}
              onChange={(e) => setForm((f) => ({ ...f, code: e.target.value }))}
            />
            <Input
              label="Project Name"
              required
              placeholder="Nova Spatial Analytics"
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
            />
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[#CBD5E8]">Department</label>
              <Select
                ariaLabel="Department"
                value={form.departmentId}
                onValueChange={(v) => setForm((f) => ({ ...f, departmentId: v }))}
                options={departments.map((d) => ({ value: d.id, label: d.name }))}
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[#CBD5E8]">Priority</label>
              <Select
                ariaLabel="Priority"
                value={form.priority}
                onValueChange={(v) => setForm((f) => ({ ...f, priority: v }))}
                options={[
                  { value: 'LOW', label: 'Low' },
                  { value: 'MEDIUM', label: 'Medium' },
                  { value: 'HIGH', label: 'High' },
                  { value: 'CRITICAL', label: 'Critical' },
                ]}
              />
            </div>
            <Input
              label="Start Date"
              type="date"
              required
              value={form.startDate}
              onChange={(e) => setForm((f) => ({ ...f, startDate: e.target.value }))}
            />
            <Input
              label="End Date"
              type="date"
              required
              value={form.endDate}
              onChange={(e) => setForm((f) => ({ ...f, endDate: e.target.value }))}
            />
            <Input
              label="Client / Sponsor"
              value={form.clientName}
              onChange={(e) => setForm((f) => ({ ...f, clientName: e.target.value }))}
            />
            <Input
              label="Budget Hours"
              type="number"
              value={form.budgetHours}
              onChange={(e) => setForm((f) => ({ ...f, budgetHours: e.target.value }))}
            />
          </div>
          <Input
            label="Description"
            value={form.description}
            onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={createMut.isPending}>
              Create Project
            </Button>
          </div>
        </form>
      </Modal>
    </PageTransition>
  );
}
