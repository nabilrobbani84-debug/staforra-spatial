import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, CheckSquare, Clock, Plus, XCircle } from 'lucide-react';
import {
  Badge,
  Button,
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

interface StaffingRequestItem {
  id: string;
  requestCode: string;
  status: string;
  roleOnProject: string;
  requestedAllocationPct: number;
  startDate: string;
  endDate: string;
  justification: string;
  projectedUtilizationPct: number | null;
  project: { id: string; code: string; name: string };
  proposedEmployee: { id: string; employeeCode: string; fullName: string; position: string; departmentName: string };
  requestedBy: { id: string; fullName: string; email: string };
  approvals: Array<{
    id: string;
    stepOrder: number;
    reviewerRoleCode: string;
    action: string;
    comment: string | null;
    createdAt: string;
    reviewer: { fullName: string } | null;
  }>;
  createdAt: string;
}

export function StaffingPage() {
  const queryClient = useQueryClient();
  const hasPermission = useAuthStore((s) => s.hasPermission);
  const pushToast = useNotificationStore((s) => s.pushToast);

  const canCreate = hasPermission('staffing:create');
  const canReview = hasPermission('staffing:review');
  const canApprove = hasPermission('staffing:approve');

  const [statusFilter, setStatusFilter] = useState('ALL');
  const [createOpen, setCreateOpen] = useState(false);
  const [rejectTarget, setRejectTarget] = useState<StaffingRequestItem | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const [form, setForm] = useState({
    projectId: '',
    proposedEmployeeId: '',
    roleOnProject: 'Senior Engineer',
    requestedAllocationPct: '40',
    startDate: new Date().toISOString().slice(0, 10),
    endDate: new Date(Date.now() + 60 * 86400000).toISOString().slice(0, 10),
    justification: '',
  });

  const requestsQuery = useQuery({
    queryKey: ['staffing', statusFilter],
    queryFn: () =>
      api.get<{ data: StaffingRequestItem[] }>(
        `/api/staffing-requests${statusFilter !== 'ALL' ? `?status=${statusFilter}` : ''}`,
      ),
  });

  const projectsQuery = useQuery({
    queryKey: ['projects', 'short'],
    queryFn: () => api.get<{ data: Array<{ id: string; code: string; name: string }> }>('/api/projects'),
  });

  const employeesQuery = useQuery({
    queryKey: ['employees', 'short'],
    queryFn: () =>
      api.get<{ data: Array<{ id: string; employeeCode: string; fullName: string; currentWorkloadPct: number }> }>(
        '/api/employees?limit=100',
      ),
  });

  const createMut = useMutation({
    mutationFn: () =>
      api.post('/api/staffing-requests', {
        ...form,
        requestedAllocationPct: Number(form.requestedAllocationPct),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['staffing'] });
      void queryClient.invalidateQueries({ queryKey: ['overview'] });
      setCreateOpen(false);
      pushToast({
        title: 'Staffing Request Submitted',
        description: 'Backend capacity check completed and managers notified.',
        severity: 'SUCCESS',
        category: 'SYSTEM',
        recordInCenter: false,
      });
    },
    onError: (err) => setFormError(err instanceof ApiError ? err.message : 'Unable to submit request.'),
  });

  const reviewMut = useMutation({
    mutationFn: (id: string) =>
      api.post(`/api/staffing-requests/${id}/review`, { comment: 'Capacity and skills reviewed by manager.' }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['staffing'] });
      pushToast({ title: 'Marked Under Review', severity: 'INFO', category: 'SYSTEM', recordInCenter: false });
    },
  });

  const approveMut = useMutation({
    mutationFn: (id: string) =>
      api.post(`/api/staffing-requests/${id}/approve`, {
        comment: 'Approved; assignment created atomically.',
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['staffing'] });
      void queryClient.invalidateQueries({ queryKey: ['overview'] });
      void queryClient.invalidateQueries({ queryKey: ['capacity'] });
      pushToast({
        title: 'Request Approved & Assigned',
        description: 'Project assignment created in DB transaction and capacity updated.',
        severity: 'SUCCESS',
        category: 'SYSTEM',
        recordInCenter: false,
      });
    },
    onError: (err) =>
      pushToast({
        title: 'Approval Blocked',
        description: err instanceof ApiError ? err.message : 'Capacity validation failed.',
        severity: 'CRITICAL',
        category: 'SYSTEM',
        recordInCenter: false,
      }),
  });

  const rejectMut = useMutation({
    mutationFn: () =>
      api.post(`/api/staffing-requests/${rejectTarget!.id}/reject`, { comment: rejectReason }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['staffing'] });
      setRejectTarget(null);
      setRejectReason('');
      pushToast({ title: 'Staffing Request Rejected', severity: 'WARNING', category: 'SYSTEM', recordInCenter: false });
    },
  });

  const items = requestsQuery.data?.data ?? [];

  const statusBadgeVariant = (status: string) => {
    if (status === 'APPROVED') return 'success' as const;
    if (status === 'REJECTED' || status === 'CANCELLED') return 'danger' as const;
    if (status === 'UNDER_REVIEW') return 'cyan' as const;
    return 'warning' as const;
  };

  return (
    <PageTransition className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold text-[#F4F7FC] sm:text-2xl">
              Staffing Requests &amp; Approvals
            </h1>
            <Badge variant="primary">Transactional Governance</Badge>
          </div>
          <p className="mt-1 text-xs text-[#91A0B7]">
            Approving a staffing request atomically creates the assignment, recalculates capacity, and logs the audit trail.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <div className="w-40">
            <Select
              ariaLabel="Filter status"
              value={statusFilter}
              onValueChange={setStatusFilter}
              options={[
                { value: 'ALL', label: 'All Statuses' },
                { value: 'PENDING', label: 'Pending' },
                { value: 'UNDER_REVIEW', label: 'Under Review' },
                { value: 'APPROVED', label: 'Approved' },
                { value: 'REJECTED', label: 'Rejected' },
              ]}
            />
          </div>
          {canCreate && (
            <Button
              variant="primary"
              size="sm"
              onClick={() => {
                setFormError(null);
                setForm((f) => ({
                  ...f,
                  projectId: f.projectId || projectsQuery.data?.data[0]?.id || '',
                  proposedEmployeeId: f.proposedEmployeeId || employeesQuery.data?.data[0]?.id || '',
                }));
                setCreateOpen(true);
              }}
            >
              <Plus className="h-4 w-4" />
              New Staffing Request
            </Button>
          )}
        </div>
      </div>

      {requestsQuery.isLoading ? (
        <Skeleton className="h-72 w-full rounded-2xl" />
      ) : items.length === 0 ? (
        <EmptyState
          icon={<CheckSquare className="h-6 w-6" />}
          title="No Staffing Requests"
          description="Submit a new resource allocation request to initiate the approval workflow."
        />
      ) : (
        <div className="space-y-3.5">
          {items.map((sr) => (
            <div key={sr.id} className="glass-card rounded-2xl p-4 sm:p-5 space-y-3">
              <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono-tech text-xs font-bold text-[#43D9FF]">{sr.requestCode}</span>
                    <Badge variant={statusBadgeVariant(sr.status)} dot>
                      {sr.status.replace(/_/g, ' ')}
                    </Badge>
                    <Badge variant="outline">
                      {sr.project.code} — {sr.project.name}
                    </Badge>
                    {sr.projectedUtilizationPct !== null && (
                      <Badge variant={sr.projectedUtilizationPct > 100 ? 'danger' : 'success'}>
                        Projected Load: {sr.projectedUtilizationPct}%
                      </Badge>
                    )}
                  </div>

                  <h3 className="text-sm font-bold text-[#F4F7FC]">
                    {sr.proposedEmployee.fullName} ({sr.proposedEmployee.employeeCode}) →{' '}
                    <span className="text-[#8B7CFF]">{sr.requestedAllocationPct}%</span> as {sr.roleOnProject}
                  </h3>
                  <p className="text-xs text-[#CBD5E8]">{sr.justification}</p>
                  <p className="font-mono-tech text-[11px] text-[#91A0B7]">
                    Dates: {sr.startDate} → {sr.endDate} • Requested by {sr.requestedBy.fullName}
                  </p>
                </div>

                {['PENDING', 'UNDER_REVIEW'].includes(sr.status) && (
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {canReview && sr.status === 'PENDING' && (
                      <Button
                        variant="secondary"
                        size="sm"
                        loading={reviewMut.isPending}
                        onClick={() => reviewMut.mutate(sr.id)}
                      >
                        <Clock className="h-3.5 w-3.5 text-[#43D9FF]" />
                        Start Review
                      </Button>
                    )}
                    {canApprove && (
                      <>
                        <Button
                          variant="primary"
                          size="sm"
                          loading={approveMut.isPending}
                          onClick={() => approveMut.mutate(sr.id)}
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Approve &amp; Allocate
                        </Button>
                        <Button
                          variant="danger"
                          size="sm"
                          onClick={() => {
                            setRejectTarget(sr);
                            setRejectReason('');
                          }}
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          Reject
                        </Button>
                      </>
                    )}
                  </div>
                )}
              </div>

              {/* Approval Audit Trail */}
              {sr.approvals.length > 0 && (
                <div className="border-t border-[rgba(148,163,204,0.12)] pt-2.5 flex flex-wrap gap-2">
                  {sr.approvals.map((ap) => (
                    <div
                      key={ap.id}
                      className="rounded-lg bg-[#101827]/80 border border-[rgba(148,163,204,0.12)] px-2.5 py-1.5 text-[11px]"
                    >
                      <span className="font-semibold text-[#F4F7FC]">{ap.action}</span>{' '}
                      <span className="text-[#91A0B7]">
                        by {ap.reviewer?.fullName ?? ap.reviewerRoleCode}
                      </span>
                      {ap.comment && <p className="text-[10px] text-[#66758F] mt-0.5">“{ap.comment}”</p>}
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Create Staffing Request Modal */}
      <Modal
        open={createOpen}
        onOpenChange={setCreateOpen}
        title="Submit Staffing Request"
        description="System automatically validates employee availability and projected workload before routing to Resource Management."
        size="lg"
      >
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
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[#CBD5E8]">Target Project</label>
              <Select
                ariaLabel="Project"
                value={form.projectId}
                onValueChange={(v) => setForm((f) => ({ ...f, projectId: v }))}
                options={(projectsQuery.data?.data ?? []).map((p) => ({
                  value: p.id,
                  label: `${p.code} — ${p.name}`,
                }))}
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[#CBD5E8]">Proposed Employee</label>
              <Select
                ariaLabel="Proposed employee"
                value={form.proposedEmployeeId}
                onValueChange={(v) => setForm((f) => ({ ...f, proposedEmployeeId: v }))}
                options={(employeesQuery.data?.data ?? []).map((e) => ({
                  value: e.id,
                  label: `${e.fullName} (${e.currentWorkloadPct}% used)`,
                }))}
              />
            </div>

            <Input
              label="Role on Project"
              required
              value={form.roleOnProject}
              onChange={(e) => setForm((f) => ({ ...f, roleOnProject: e.target.value }))}
            />
            <Input
              label="Requested Allocation %"
              type="number"
              min="5"
              max="100"
              required
              value={form.requestedAllocationPct}
              onChange={(e) => setForm((f) => ({ ...f, requestedAllocationPct: e.target.value }))}
            />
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
          </div>

          <Input
            label="Business Justification"
            required
            placeholder="Describe project milestone and required skill impact..."
            value={form.justification}
            onChange={(e) => setForm((f) => ({ ...f, justification: e.target.value }))}
          />

          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={createMut.isPending}>
              Submit for Approval
            </Button>
          </div>
        </form>
      </Modal>

      {/* Reject Modal */}
      <Modal
        open={Boolean(rejectTarget)}
        onOpenChange={(open) => !open && setRejectTarget(null)}
        title={`Reject ${rejectTarget?.requestCode ?? ''}`}
        size="sm"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            rejectMut.mutate();
          }}
          className="space-y-4"
        >
          <Input
            label="Rejection Reason (Recorded in Audit History)"
            required
            placeholder="e.g. Candidate exceeds 100% load; suggest alternative..."
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setRejectTarget(null)}>
              Cancel
            </Button>
            <Button type="submit" variant="danger" loading={rejectMut.isPending}>
              Confirm Reject
            </Button>
          </div>
        </form>
      </Modal>
    </PageTransition>
  );
}
