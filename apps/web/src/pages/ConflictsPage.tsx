import { useState } from 'react';
import { Link } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, CheckCircle2, ShieldCheck, Wrench } from 'lucide-react';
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

interface ConflictItem {
  id: string;
  conflictType: string;
  severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  status: 'OPEN' | 'ACKNOWLEDGED' | 'RESOLVED';
  startDate: string;
  endDate: string;
  peakUtilizationPct: number | null;
  explanation: string;
  recommendedAction: string;
  resolutionNote: string | null;
  employee: { id: string; employeeCode: string; fullName: string; position: string; departmentName: string };
  project: { id: string; code: string; name: string } | null;
  involvedAssignments: Array<{
    id: string;
    projectCode: string;
    projectName: string;
    roleOnProject: string;
    allocationPct: number;
  }>;
}

export function ConflictsPage() {
  const queryClient = useQueryClient();
  const canResolve = useAuthStore((s) => s.hasPermission('conflicts:resolve'));
  const pushToast = useNotificationStore((s) => s.pushToast);

  const [statusFilter, setStatusFilter] = useState('OPEN');
  const [severityFilter, setSeverityFilter] = useState('ALL');
  const [activeConflict, setActiveConflict] = useState<ConflictItem | null>(null);
  const [strategy, setStrategy] = useState<'ADJUST_ALLOCATION' | 'SWAP_EMPLOYEE' | 'MARK_RESOLVED'>('ADJUST_ALLOCATION');
  const [selectedAssignmentId, setSelectedAssignmentId] = useState('');
  const [newPct, setNewPct] = useState('30');
  const [replacementEmpId, setReplacementEmpId] = useState('');
  const [resolutionNote, setResolutionNote] = useState('');
  const [actionError, setActionError] = useState<string | null>(null);

  const conflictsQuery = useQuery({
    queryKey: ['conflicts', statusFilter, severityFilter],
    queryFn: () => {
      const p = new URLSearchParams();
      if (statusFilter !== 'ALL') p.set('status', statusFilter);
      if (severityFilter !== 'ALL') p.set('severity', severityFilter);
      return api.get<{
        data: ConflictItem[];
        summary: { open: number; acknowledged: number; resolved: number; critical: number; high: number };
      }>(`/api/conflicts?${p.toString()}`);
    },
  });

  const conflictDetailQuery = useQuery({
    queryKey: ['conflicts', 'detail', activeConflict?.id],
    queryFn: () =>
      api.get<{
        data: {
          replacementCandidates: Array<{
            employeeId: string;
            fullName: string;
            employeeCode: string;
            remainingCapacityPct: number;
            sharedSkills: string[];
          }>;
        };
      }>(`/api/conflicts/${activeConflict!.id}`),
    enabled: Boolean(activeConflict),
  });

  const resolveMut = useMutation({
    mutationFn: () =>
      api.post(`/api/conflicts/${activeConflict!.id}/resolve`, {
        strategy,
        assignmentId: selectedAssignmentId || activeConflict!.involvedAssignments[0]?.id,
        ...(strategy === 'ADJUST_ALLOCATION' ? { newAllocationPct: Number(newPct) } : {}),
        ...(strategy === 'SWAP_EMPLOYEE' ? { replacementEmployeeId: replacementEmpId } : {}),
        resolutionNote,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['conflicts'] });
      void queryClient.invalidateQueries({ queryKey: ['overview'] });
      void queryClient.invalidateQueries({ queryKey: ['capacity'] });
      setActiveConflict(null);
      pushToast({
        title: 'Conflict Resolved Transactionally',
        description: 'Capacity ledger and 3D Universe indicators recalculated.',
        severity: 'SUCCESS',
        category: 'SYSTEM',
        recordInCenter: false,
      });
    },
    onError: (err) => setActionError(err instanceof ApiError ? err.message : 'Failed to resolve conflict.'),
  });

  const ackMut = useMutation({
    mutationFn: ({ id, note }: { id: string; note: string }) =>
      api.post(`/api/conflicts/${id}/acknowledge`, { note }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['conflicts'] });
      pushToast({ title: 'Conflict Acknowledged', severity: 'INFO', category: 'SYSTEM', recordInCenter: false });
    },
  });

  const openResolveModal = (c: ConflictItem) => {
    setActiveConflict(c);
    setActionError(null);
    setStrategy(c.involvedAssignments.length > 0 ? 'ADJUST_ALLOCATION' : 'MARK_RESOLVED');
    setSelectedAssignmentId(c.involvedAssignments[0]?.id ?? '');
    setNewPct(String(Math.max(15, (c.involvedAssignments[0]?.allocationPct ?? 40) - 20)));
    setReplacementEmpId('');
    setResolutionNote('Rebalanced allocation percentage to restore <= 100% sustainable capacity.');
  };

  const summary = conflictsQuery.data?.summary;
  const conflicts = conflictsQuery.data?.data ?? [];

  return (
    <PageTransition className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold text-[#F4F7FC] sm:text-2xl">
              Conflict Detection Engine
            </h1>
            <Badge variant="danger" dot>
              Backend Verified
            </Badge>
          </div>
          <p className="mt-1 text-xs text-[#91A0B7]">
            Detects double bookings, overallocations, leave clashes, overlapping commitments, and skill mismatches.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <div className="w-36">
            <Select
              ariaLabel="Filter conflict status"
              value={statusFilter}
              onValueChange={setStatusFilter}
              options={[
                { value: 'OPEN', label: 'Open Only' },
                { value: 'ACKNOWLEDGED', label: 'Acknowledged' },
                { value: 'RESOLVED', label: 'Resolved' },
                { value: 'ALL', label: 'All Statuses' },
              ]}
            />
          </div>
          <div className="w-36">
            <Select
              ariaLabel="Filter severity"
              value={severityFilter}
              onValueChange={setSeverityFilter}
              options={[
                { value: 'ALL', label: 'All Severities' },
                { value: 'CRITICAL', label: 'Critical' },
                { value: 'HIGH', label: 'High' },
                { value: 'MEDIUM', label: 'Medium' },
              ]}
            />
          </div>
        </div>
      </div>

      {summary && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
          <DataCard title="Open Conflicts" accent="danger">
            <p className="font-mono-tech text-2xl font-bold text-[#FF647C]">{summary.open}</p>
          </DataCard>
          <DataCard title="Critical" accent="danger">
            <p className="font-mono-tech text-2xl font-bold text-[#FF647C]">{summary.critical}</p>
          </DataCard>
          <DataCard title="High Severity" accent="warning">
            <p className="font-mono-tech text-2xl font-bold text-[#FFBE5C]">{summary.high}</p>
          </DataCard>
          <DataCard title="Acknowledged" accent="primary">
            <p className="font-mono-tech text-2xl font-bold text-[#8B7CFF]">{summary.acknowledged}</p>
          </DataCard>
          <DataCard title="Resolved" accent="success">
            <p className="font-mono-tech text-2xl font-bold text-[#31D6A0]">{summary.resolved}</p>
          </DataCard>
        </div>
      )}

      {conflictsQuery.isLoading ? (
        <Skeleton className="h-72 w-full rounded-2xl" />
      ) : conflicts.length === 0 ? (
        <EmptyState
          icon={<CheckCircle2 className="h-6 w-6 text-[#31D6A0]" />}
          title="Zero Conflicts Matching Filter"
          description="All employee allocations and schedules in this filter are conflict-free."
        />
      ) : (
        <div className="space-y-3">
          {conflicts.map((c) => (
            <div
              key={c.id}
              className="glass-card rounded-2xl p-4 sm:p-5 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between"
            >
              <div className="space-y-1.5 max-w-3xl">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant={c.severity === 'CRITICAL' ? 'danger' : c.severity === 'HIGH' ? 'warning' : 'primary'}>
                    {c.severity}
                  </Badge>
                  <Badge variant="outline">{c.conflictType.replace(/_/g, ' ')}</Badge>
                  <Badge variant={c.status === 'RESOLVED' ? 'success' : c.status === 'ACKNOWLEDGED' ? 'cyan' : 'danger'} dot>
                    {c.status}
                  </Badge>
                  <span className="font-mono-tech text-[11px] text-[#91A0B7]">
                    {c.startDate} → {c.endDate}
                  </span>
                </div>

                <h3 className="text-sm font-bold text-[#F4F7FC]">
                  <Link to={`/employees/${c.employee.id}`} className="hover:text-[#43D9FF]">
                    {c.employee.fullName} ({c.employee.employeeCode})
                  </Link>
                  <span className="font-normal text-[#91A0B7]">
                    {' '}• {c.employee.departmentName}
                    {c.project ? ` • ${c.project.code}` : ''}
                    {c.peakUtilizationPct ? ` • Peak ${c.peakUtilizationPct}%` : ''}
                  </span>
                </h3>

                <p className="text-xs text-[#CBD5E8]">{c.explanation}</p>
                <p className="text-xs text-[#43D9FF]">Recommended: {c.recommendedAction}</p>

                {c.involvedAssignments.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {c.involvedAssignments.map((a) => (
                      <Badge key={a.id} variant="outline">
                        {a.projectCode}: {a.allocationPct}% ({a.roleOnProject})
                      </Badge>
                    ))}
                  </div>
                )}
              </div>

              {canResolve && c.status !== 'RESOLVED' && (
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {c.status === 'OPEN' && (
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() =>
                        ackMut.mutate({ id: c.id, note: 'Reviewed by Resource Manager; temporary peak monitored.' })
                      }
                    >
                      <ShieldCheck className="h-3.5 w-3.5" />
                      Acknowledge
                    </Button>
                  )}
                  <Button variant="primary" size="sm" onClick={() => openResolveModal(c)}>
                    <Wrench className="h-3.5 w-3.5" />
                    Resolve Conflict
                  </Button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Conflict Resolution Workflow Modal */}
      <Modal
        open={Boolean(activeConflict)}
        onOpenChange={(open) => !open && setActiveConflict(null)}
        title="Conflict Resolution Workflow"
        description="Executes atomic allocation adjustment or replacement swap and recomputes capacity records."
        size="lg"
      >
        {activeConflict && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setActionError(null);
              resolveMut.mutate();
            }}
            className="space-y-4"
          >
            {actionError && (
              <div className="rounded-xl border border-[#FF647C]/40 bg-[#FF647C]/12 px-3.5 py-2 text-xs text-[#FFB3BF]">
                {actionError}
              </div>
            )}

            <div className="rounded-xl bg-[#101827] p-3 text-xs space-y-1">
              <div className="flex items-center gap-2 font-semibold text-[#F4F7FC]">
                <AlertTriangle className="h-4 w-4 text-[#FFBE5C]" />
                {activeConflict.employee.fullName} — {activeConflict.conflictType.replace(/_/g, ' ')}
              </div>
              <p className="text-[#91A0B7]">{activeConflict.explanation}</p>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[#CBD5E8]">Resolution Strategy</label>
              <Select
                ariaLabel="Resolution strategy"
                value={strategy}
                onValueChange={(v) => setStrategy(v as typeof strategy)}
                options={[
                  { value: 'ADJUST_ALLOCATION', label: 'Scale Down Assignment Allocation %' },
                  { value: 'SWAP_EMPLOYEE', label: 'Swap Assignment to Available Peer' },
                  { value: 'MARK_RESOLVED', label: 'Mark Resolved (Manual Adjustment Done)' },
                ]}
              />
            </div>

            {strategy !== 'MARK_RESOLVED' && activeConflict.involvedAssignments.length > 0 && (
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[#CBD5E8]">Target Assignment</label>
                <Select
                  ariaLabel="Target assignment"
                  value={selectedAssignmentId}
                  onValueChange={setSelectedAssignmentId}
                  options={activeConflict.involvedAssignments.map((a) => ({
                    value: a.id,
                    label: `${a.projectCode} — ${a.roleOnProject} (${a.allocationPct}%)`,
                  }))}
                />
              </div>
            )}

            {strategy === 'ADJUST_ALLOCATION' && (
              <Input
                label="New Allocation Percentage (%)"
                type="number"
                min="5"
                max="100"
                required
                value={newPct}
                onChange={(e) => setNewPct(e.target.value)}
              />
            )}

            {strategy === 'SWAP_EMPLOYEE' && (
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[#CBD5E8]">Replacement Candidate (≥30% Free)</label>
                <Select
                  ariaLabel="Replacement employee"
                  value={replacementEmpId}
                  onValueChange={setReplacementEmpId}
                  placeholder="Choose available replacement…"
                  options={(conflictDetailQuery.data?.data.replacementCandidates ?? []).map((c) => ({
                    value: c.employeeId,
                    label: `${c.fullName} (${c.remainingCapacityPct}% free • ${c.sharedSkills.slice(0, 2).join(', ') || 'General'})`,
                  }))}
                />
              </div>
            )}

            <Input
              label="Resolution Audit Note"
              required
              value={resolutionNote}
              onChange={(e) => setResolutionNote(e.target.value)}
            />

            <div className="flex justify-end gap-2">
              <Button type="button" variant="ghost" onClick={() => setActiveConflict(null)}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" loading={resolveMut.isPending}>
                Execute Resolution
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </PageTransition>
  );
}
