import { useState } from 'react';
import { Link } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ChevronLeft,
  ChevronRight,
  Edit3,
  Eye,
  Plus,
  Search,
  Trash2,
  Users,
} from 'lucide-react';
import {
  Badge,
  Button,
  EmptyState,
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

interface EmployeeListItem {
  id: string;
  employeeCode: string;
  fullName: string;
  email: string;
  position: string;
  seniority: string;
  employmentStatus: string;
  departmentId: string;
  departmentName: string;
  departmentColor: string;
  teamId: string;
  teamName: string;
  location: string;
  joinDate: string;
  defaultWeeklyHours: number;
  currentWorkloadPct: number;
  availableCapacityPct: number;
  remainingHours: number;
  capacityStatus: string;
  openConflictCount: number;
  skills: Array<{ skillId: string; name: string; proficiencyLevel: number; isPrimary: boolean }>;
}

interface DepartmentItem {
  id: string;
  code: string;
  name: string;
  teams: Array<{ id: string; name: string }>;
}

export function EmployeesPage() {
  const queryClient = useQueryClient();
  const hasPermission = useAuthStore((s) => s.hasPermission);
  const pushToast = useNotificationStore((s) => s.pushToast);
  const canWrite = hasPermission('employees:write');
  const canDelete = hasPermission('employees:delete');

  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [departmentId, setDepartmentId] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [sortBy, setSortBy] = useState('fullName');

  const [formModalOpen, setFormModalOpen] = useState(false);
  const [editingEmp, setEditingEmp] = useState<EmployeeListItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<EmployeeListItem | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const [form, setForm] = useState({
    fullName: '',
    email: '',
    position: '',
    seniority: 'Senior',
    employmentStatus: 'ACTIVE',
    departmentId: '',
    teamId: '',
    location: 'Remote',
    joinDate: new Date().toISOString().slice(0, 10),
    defaultWeeklyHours: '40',
  });

  const deptsQuery = useQuery({
    queryKey: ['departments'],
    queryFn: () => api.get<{ data: DepartmentItem[] }>('/api/departments'),
  });

  const employeesQuery = useQuery({
    queryKey: ['employees', page, search, departmentId, statusFilter, sortBy],
    queryFn: () => {
      const p = new URLSearchParams({
        page: String(page),
        limit: '12',
        sortBy,
      });
      if (search.trim()) p.set('search', search.trim());
      if (departmentId !== 'ALL') p.set('departmentId', departmentId);
      if (statusFilter !== 'ALL') p.set('status', statusFilter);
      return api.get<{
        data: EmployeeListItem[];
        meta: { page: number; total: number; totalPages: number };
      }>(`/api/employees?${p.toString()}`);
    },
  });

  const saveMutation = useMutation({
    mutationFn: async () => {
      const payload = {
        fullName: form.fullName,
        email: form.email,
        position: form.position,
        seniority: form.seniority,
        employmentStatus: form.employmentStatus,
        departmentId: form.departmentId,
        ...(form.teamId ? { teamId: form.teamId } : {}),
        location: form.location,
        joinDate: form.joinDate,
        defaultWeeklyHours: Number(form.defaultWeeklyHours),
      };
      if (editingEmp) {
        return api.patch(`/api/employees/${editingEmp.id}`, payload);
      }
      return api.post('/api/employees', payload);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['employees'] });
      void queryClient.invalidateQueries({ queryKey: ['overview'] });
      setFormModalOpen(false);
      pushToast({
        title: editingEmp ? 'Employee Updated' : 'Employee Created',
        description: `${form.fullName} saved to PostgreSQL and capacity ledger initialized.`,
        severity: 'SUCCESS',
        category: 'SYSTEM',
        recordInCenter: false,
      });
    },
    onError: (err) => {
      setFormError(err instanceof ApiError ? err.message : 'Failed to save employee.');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/api/employees/${id}?force=true`),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['employees'] });
      void queryClient.invalidateQueries({ queryKey: ['overview'] });
      setDeleteTarget(null);
      pushToast({
        title: 'Employee Deactivated',
        severity: 'INFO',
        category: 'SYSTEM',
        recordInCenter: false,
      });
    },
    onError: (err) => {
      pushToast({
        title: 'Delete Failed',
        description: err instanceof ApiError ? err.message : 'Unable to deactivate employee.',
        severity: 'CRITICAL',
        category: 'SYSTEM',
        recordInCenter: false,
      });
    },
  });

  const departments = deptsQuery.data?.data ?? [];
  const selectedDeptTeams =
    departments.find((d) => d.id === form.departmentId)?.teams ?? [];

  const openCreateModal = () => {
    setEditingEmp(null);
    setFormError(null);
    const defaultDept = departments[0];
    setForm({
      fullName: '',
      email: '',
      position: '',
      seniority: 'Senior',
      employmentStatus: 'ACTIVE',
      departmentId: defaultDept?.id ?? '',
      teamId: defaultDept?.teams[0]?.id ?? '',
      location: 'Remote',
      joinDate: new Date().toISOString().slice(0, 10),
      defaultWeeklyHours: '40',
    });
    setFormModalOpen(true);
  };

  const openEditModal = (emp: EmployeeListItem) => {
    setEditingEmp(emp);
    setFormError(null);
    setForm({
      fullName: emp.fullName,
      email: emp.email,
      position: emp.position,
      seniority: emp.seniority,
      employmentStatus: emp.employmentStatus,
      departmentId: emp.departmentId,
      teamId: emp.teamId,
      location: emp.location,
      joinDate: emp.joinDate,
      defaultWeeklyHours: String(emp.defaultWeeklyHours),
    });
    setFormModalOpen(true);
  };

  const employees = employeesQuery.data?.data ?? [];
  const meta = employeesQuery.data?.meta;

  return (
    <PageTransition className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold text-[#F4F7FC] sm:text-2xl">Employee Management</h1>
            <Badge variant="cyan">{meta?.total ?? 0} Records</Badge>
          </div>
          <p className="mt-1 text-xs text-[#91A0B7]">
            Manage employee profiles, departments, skills, schedules, and live capacity utilization.
          </p>
        </div>

        {canWrite && (
          <Button variant="primary" size="sm" onClick={openCreateModal}>
            <Plus className="h-4 w-4" />
            Add Employee
          </Button>
        )}
      </div>

      {/* Filters Toolbar */}
      <div className="glass-panel rounded-xl p-3 grid grid-cols-1 gap-2.5 md:grid-cols-12">
        <div className="md:col-span-4">
          <Input
            placeholder="Search name, code, email, position, skill…"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            leadingIcon={<Search className="h-4 w-4" />}
            clearable
            onClear={() => {
              setSearch('');
              setPage(1);
            }}
          />
        </div>
        <div className="md:col-span-3">
          <Select
            ariaLabel="Filter by department"
            value={departmentId}
            onValueChange={(v) => {
              setDepartmentId(v);
              setPage(1);
            }}
            options={[
              { value: 'ALL', label: 'All Departments' },
              ...departments.map((d) => ({ value: d.id, label: d.name })),
            ]}
          />
        </div>
        <div className="md:col-span-2">
          <Select
            ariaLabel="Filter by status"
            value={statusFilter}
            onValueChange={(v) => {
              setStatusFilter(v);
              setPage(1);
            }}
            options={[
              { value: 'ALL', label: 'All Statuses' },
              { value: 'ACTIVE', label: 'Active' },
              { value: 'ON_LEAVE', label: 'On Leave' },
              { value: 'PROBATION', label: 'Probation' },
              { value: 'OFFBOARDING', label: 'Offboarding' },
            ]}
          />
        </div>
        <div className="md:col-span-3">
          <Select
            ariaLabel="Sort employees"
            value={sortBy}
            onValueChange={setSortBy}
            options={[
              { value: 'fullName', label: 'Sort: Full Name' },
              { value: 'employeeCode', label: 'Sort: Employee ID' },
              { value: 'joinDate', label: 'Sort: Join Date' },
              { value: 'position', label: 'Sort: Position' },
            ]}
          />
        </div>
      </div>

      {/* Table */}
      {employeesQuery.isError ? (
        <ErrorState
          title="Failed to Load Employees"
          message="Could not fetch employee records from backend."
          onRetry={() => void employeesQuery.refetch()}
        />
      ) : employeesQuery.isLoading ? (
        <div className="space-y-2.5">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-14 w-full rounded-xl" />
          ))}
        </div>
      ) : employees.length === 0 ? (
        <EmptyState
          icon={<Users className="h-6 w-6" />}
          title="No Matching Employees"
          description="Try clearing search or filter criteria, or add a new employee."
        />
      ) : (
        <div className="glass-card rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#101827]/90 text-[10px] uppercase tracking-wider text-[#91A0B7]">
                <tr>
                  <th className="px-4 py-3">Employee</th>
                  <th className="px-4 py-3">Department &amp; Team</th>
                  <th className="px-4 py-3">Top Skills</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Workload / Free</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[rgba(148,163,204,0.1)]">
                {employees.map((emp) => (
                  <tr key={emp.id} className="hover:bg-[#162235]/65 transition-colors">
                    <td className="px-4 py-3">
                      <Link
                        to={`/employees/${emp.id}`}
                        className="font-semibold text-[#F4F7FC] hover:text-[#43D9FF]"
                      >
                        {emp.fullName}
                      </Link>
                      <p className="font-mono-tech text-[10px] text-[#91A0B7]">
                        {emp.employeeCode} • {emp.position}
                      </p>
                      <p className="text-[10px] text-[#66758F]">{emp.email}</p>
                    </td>
                    <td className="px-4 py-3">
                      <span className="inline-flex items-center gap-1.5 text-[#CBD5E8]">
                        <span
                          className="h-2 w-2 rounded-full"
                          style={{ backgroundColor: emp.departmentColor }}
                        />
                        {emp.departmentName}
                      </span>
                      <p className="text-[10px] text-[#91A0B7]">{emp.teamName}</p>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1">
                        {emp.skills.slice(0, 3).map((s) => (
                          <Badge key={s.skillId} variant={s.isPrimary ? 'cyan' : 'outline'}>
                            {s.name} L{s.proficiencyLevel}
                          </Badge>
                        ))}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <Badge
                        variant={
                          emp.employmentStatus === 'ACTIVE'
                            ? 'success'
                            : emp.employmentStatus === 'ON_LEAVE'
                              ? 'warning'
                              : 'outline'
                        }
                        dot
                      >
                        {emp.employmentStatus}
                      </Badge>
                    </td>
                    <td className="px-4 py-3">
                      <div className="w-32 space-y-1">
                        <div className="flex justify-between font-mono-tech text-[11px]">
                          <span
                            className={
                              emp.currentWorkloadPct > 100
                                ? 'text-[#FF647C] font-bold'
                                : emp.currentWorkloadPct >= 85
                                  ? 'text-[#FFBE5C]'
                                  : 'text-[#31D6A0]'
                            }
                          >
                            {emp.currentWorkloadPct}%
                          </span>
                          <span className="text-[#91A0B7]">{emp.availableCapacityPct}% free</span>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-[#101827] overflow-hidden">
                          <div
                            className="h-full rounded-full"
                            style={{
                              width: `${Math.min(100, emp.currentWorkloadPct)}%`,
                              backgroundColor:
                                emp.currentWorkloadPct > 100
                                  ? '#FF647C'
                                  : emp.currentWorkloadPct >= 85
                                    ? '#FFBE5C'
                                    : emp.currentWorkloadPct > 40
                                      ? '#8B7CFF'
                                      : '#43D9FF',
                            }}
                          />
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        <Link to={`/employees/${emp.id}`}>
                          <Button variant="ghost" size="icon-sm" aria-label={`View ${emp.fullName}`}>
                            <Eye className="h-3.5 w-3.5 text-[#43D9FF]" />
                          </Button>
                        </Link>
                        {canWrite && (
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            aria-label={`Edit ${emp.fullName}`}
                            onClick={() => openEditModal(emp)}
                          >
                            <Edit3 className="h-3.5 w-3.5 text-[#91A0B7]" />
                          </Button>
                        )}
                        {canDelete && (
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            aria-label={`Delete ${emp.fullName}`}
                            onClick={() => setDeleteTarget(emp)}
                          >
                            <Trash2 className="h-3.5 w-3.5 text-[#FF647C]" />
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          {meta && meta.totalPages > 1 && (
            <div className="flex items-center justify-between border-t border-[rgba(148,163,204,0.12)] px-4 py-3 text-xs text-[#91A0B7]">
              <span>
                Page {meta.page} of {meta.totalPages} ({meta.total} employees)
              </span>
              <div className="flex items-center gap-1.5">
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => p - 1)}
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  Prev
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={page >= meta.totalPages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next
                  <ChevronRight className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Create / Edit Modal */}
      <Modal
        open={formModalOpen}
        onOpenChange={setFormModalOpen}
        title={editingEmp ? `Edit Employee — ${editingEmp.employeeCode}` : 'Add New Employee'}
        description="Updates immediately recalculate weekly capacity records and sync to the 3D Workforce Universe."
        size="lg"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setFormError(null);
            saveMutation.mutate();
          }}
          className="space-y-4"
        >
          {formError && (
            <div className="rounded-xl border border-[#FF647C]/40 bg-[#FF647C]/12 px-3.5 py-2.5 text-xs text-[#FFB3BF]">
              {formError}
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Input
              label="Full Name"
              required
              value={form.fullName}
              onChange={(e) => setForm((f) => ({ ...f, fullName: e.target.value }))}
            />
            <Input
              label="Work Email"
              type="email"
              required
              value={form.email}
              onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
            />
            <Input
              label="Position / Role Title"
              required
              value={form.position}
              onChange={(e) => setForm((f) => ({ ...f, position: e.target.value }))}
            />
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[#CBD5E8]">Seniority</label>
              <Select
                ariaLabel="Seniority level"
                value={form.seniority}
                onValueChange={(v) => setForm((f) => ({ ...f, seniority: v }))}
                options={['Junior', 'Mid', 'Senior', 'Staff', 'Principal', 'Director'].map((s) => ({
                  value: s,
                  label: s,
                }))}
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[#CBD5E8]">Department</label>
              <Select
                ariaLabel="Department"
                value={form.departmentId}
                onValueChange={(v) => {
                  const dept = departments.find((d) => d.id === v);
                  setForm((f) => ({ ...f, departmentId: v, teamId: dept?.teams[0]?.id ?? '' }));
                }}
                options={departments.map((d) => ({ value: d.id, label: d.name }))}
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[#CBD5E8]">Team</label>
              <Select
                ariaLabel="Team"
                value={form.teamId}
                onValueChange={(v) => setForm((f) => ({ ...f, teamId: v }))}
                options={selectedDeptTeams.map((t) => ({ value: t.id, label: t.name }))}
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[#CBD5E8]">Employment Status</label>
              <Select
                ariaLabel="Employment status"
                value={form.employmentStatus}
                onValueChange={(v) => setForm((f) => ({ ...f, employmentStatus: v }))}
                options={[
                  { value: 'ACTIVE', label: 'Active' },
                  { value: 'ON_LEAVE', label: 'On Leave' },
                  { value: 'PROBATION', label: 'Probation' },
                  { value: 'OFFBOARDING', label: 'Offboarding' },
                ]}
              />
            </div>

            <Input
              label="Weekly Capacity (Hours)"
              type="number"
              min={8}
              max={60}
              required
              value={form.defaultWeeklyHours}
              onChange={(e) => setForm((f) => ({ ...f, defaultWeeklyHours: e.target.value }))}
            />
            <Input
              label="Location"
              value={form.location}
              onChange={(e) => setForm((f) => ({ ...f, location: e.target.value }))}
            />
            <Input
              label="Join Date"
              type="date"
              required
              value={form.joinDate}
              onChange={(e) => setForm((f) => ({ ...f, joinDate: e.target.value }))}
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={() => setFormModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={saveMutation.isPending}>
              {editingEmp ? 'Save Changes' : 'Create Employee'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title="Confirm Employee Deactivation"
        description="This soft-deactivates the employee record and cancels any active assignments while preserving historical audit records."
        size="sm"
      >
        {deleteTarget && (
          <div className="space-y-4">
            <p className="text-xs text-[#CBD5E8]">
              Are you sure you want to deactivate <strong>{deleteTarget.fullName}</strong> (
              {deleteTarget.employeeCode})?
            </p>
            <div className="flex justify-end gap-2">
              <Button variant="ghost" onClick={() => setDeleteTarget(null)}>
                Cancel
              </Button>
              <Button
                variant="danger"
                loading={deleteMutation.isPending}
                onClick={() => deleteMutation.mutate(deleteTarget.id)}
              >
                Confirm Deactivate
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </PageTransition>
  );
}
