import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { History, Save, Settings, ShieldCheck, Users } from 'lucide-react';
import {
  Badge,
  Button,
  DataCard,
  Input,
  Select,
  SpatialTabs,
} from '@/components/ui';
import { api, ApiError } from '@/lib/api';
import { PageTransition } from '@/lib/motion/PageTransition';
import { useAuthStore } from '@/stores/authStore';
import { useNotificationStore } from '@/stores/notificationStore';

export function SettingsPage() {
  const queryClient = useQueryClient();
  const hasPermission = useAuthStore((s) => s.hasPermission);
  const pushToast = useNotificationStore((s) => s.pushToast);

  const canWriteSettings = hasPermission('settings:write');
  const canManageUsers = hasPermission('users:manage');
  const canReadAudit = hasPermission('audit:read');

  const [tab, setTab] = useState<'ORG' | 'RBAC' | 'USERS' | 'AUDIT'>('ORG');
  const [orgForm, setOrgForm] = useState({
    orgName: 'Staffora Spatial Enterprise',
    availableMaxPct: '40',
    sufficientMaxPct: '75',
    allocatedMaxPct: '90',
    nearingCapacityMaxPct: '100',
    hardCeilingPct: '120',
    defaultWeeklyHours: '40',
    approvalSlaHours: '48',
  });

  const orgQuery = useQuery({
    queryKey: ['settings', 'org'],
    queryFn: () =>
      api.get<{
        data: {
          orgName: string;
          availableMaxPct: number;
          sufficientMaxPct: number;
          allocatedMaxPct: number;
          nearingCapacityMaxPct: number;
          hardCeilingPct: number;
          defaultWeeklyHours: number;
          approvalSlaHours: number;
        };
      }>('/api/settings/organization'),
  });

  useEffect(() => {
    const d = orgQuery.data?.data;
    if (d) {
      setOrgForm({
        orgName: d.orgName,
        availableMaxPct: String(d.availableMaxPct),
        sufficientMaxPct: String(d.sufficientMaxPct),
        allocatedMaxPct: String(d.allocatedMaxPct),
        nearingCapacityMaxPct: String(d.nearingCapacityMaxPct),
        hardCeilingPct: String(d.hardCeilingPct),
        defaultWeeklyHours: String(d.defaultWeeklyHours),
        approvalSlaHours: String(d.approvalSlaHours),
      });
    }
  }, [orgQuery.data]);

  const rolesQuery = useQuery({
    queryKey: ['settings', 'roles'],
    queryFn: () =>
      api.get<{
        data: Array<{
          id: string;
          code: string;
          name: string;
          description: string;
          userCount: number;
          permissions: string[];
        }>;
      }>('/api/settings/roles'),
  });

  const usersQuery = useQuery({
    queryKey: ['settings', 'users'],
    queryFn: () =>
      api.get<{
        data: Array<{
          id: string;
          email: string;
          fullName: string;
          status: string;
          roles: Array<{ code: string; name: string }>;
        }>;
      }>('/api/settings/users'),
    enabled: canManageUsers,
  });

  const auditQuery = useQuery({
    queryKey: ['settings', 'audit'],
    queryFn: () =>
      api.get<{
        data: Array<{
          id: string;
          actorEmail: string | null;
          actorRole: string | null;
          action: string;
          entityType: string;
          summary: string;
          createdAt: string;
        }>;
      }>('/api/settings/activity-logs?limit=50'),
    enabled: canReadAudit,
  });

  const saveOrgMut = useMutation({
    mutationFn: () =>
      api.patch('/api/settings/organization', {
        orgName: orgForm.orgName,
        availableMaxPct: Number(orgForm.availableMaxPct),
        sufficientMaxPct: Number(orgForm.sufficientMaxPct),
        allocatedMaxPct: Number(orgForm.allocatedMaxPct),
        nearingCapacityMaxPct: Number(orgForm.nearingCapacityMaxPct),
        hardCeilingPct: Number(orgForm.hardCeilingPct),
        defaultWeeklyHours: Number(orgForm.defaultWeeklyHours),
        approvalSlaHours: Number(orgForm.approvalSlaHours),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['settings'] });
      void queryClient.invalidateQueries({ queryKey: ['overview'] });
      pushToast({
        title: 'Organization Policy Saved',
        description: 'All capacity status bands recalculated across PostgreSQL.',
        severity: 'SUCCESS',
        category: 'SYSTEM',
        recordInCenter: false,
      });
    },
    onError: (err) =>
      pushToast({
        title: 'Invalid Policy Thresholds',
        description: err instanceof ApiError ? err.message : 'Check threshold ordering.',
        severity: 'CRITICAL',
        category: 'SYSTEM',
        recordInCenter: false,
      }),
  });

  const updateUserRoleMut = useMutation({
    mutationFn: ({ userId, roleCode }: { userId: string; roleCode: string }) =>
      api.patch(`/api/settings/users/${userId}/role`, { roleCode }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['settings', 'users'] });
      pushToast({ title: 'User Role Updated', severity: 'SUCCESS', category: 'SYSTEM', recordInCenter: false });
    },
  });

  return (
    <PageTransition className="space-y-5">
      <div>
        <div className="flex items-center gap-2">
          <h1 className="text-xl font-bold text-[#F4F7FC] sm:text-2xl">
            Settings &amp; Access Control
          </h1>
          <Badge variant="success" dot>
            Backend RBAC Enforced
          </Badge>
        </div>
        <p className="mt-1 text-xs text-[#91A0B7]">
          Configure enterprise capacity policies, inspect the 6-role RBAC permission matrix, manage user access, and review audit logs.
        </p>
      </div>

      <SpatialTabs
        value={tab}
        onValueChange={(v) => setTab(v as typeof tab)}
        layoutId="settings-tabs"
        options={[
          { value: 'ORG', label: 'Organization Policy' },
          { value: 'RBAC', label: 'RBAC Roles Matrix' },
          ...(canManageUsers ? [{ value: 'USERS', label: 'User Access' }] : []),
          ...(canReadAudit ? [{ value: 'AUDIT', label: 'Audit Logs' }] : []),
        ]}
      />

      {tab === 'ORG' && (
        <DataCard
          title="Enterprise Capacity & Governance Policy"
          subtitle="Drives both backend conflict detection and 3D Workforce Universe visual thresholds"
          accent="cyan"
          icon={<Settings className="h-4 w-4 text-[#43D9FF]" />}
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              saveOrgMut.mutate();
            }}
            className="space-y-4 max-w-3xl"
          >
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Input
                label="Organization Name"
                disabled={!canWriteSettings}
                value={orgForm.orgName}
                onChange={(e) => setOrgForm((f) => ({ ...f, orgName: e.target.value }))}
              />
              <Input
                label="Default Weekly Hours"
                type="number"
                disabled={!canWriteSettings}
                value={orgForm.defaultWeeklyHours}
                onChange={(e) => setOrgForm((f) => ({ ...f, defaultWeeklyHours: e.target.value }))}
              />
              <Input
                label="Available Band Max (%)"
                type="number"
                disabled={!canWriteSettings}
                value={orgForm.availableMaxPct}
                onChange={(e) => setOrgForm((f) => ({ ...f, availableMaxPct: e.target.value }))}
              />
              <Input
                label="Sufficient Band Max (%)"
                type="number"
                disabled={!canWriteSettings}
                value={orgForm.sufficientMaxPct}
                onChange={(e) => setOrgForm((f) => ({ ...f, sufficientMaxPct: e.target.value }))}
              />
              <Input
                label="Allocated Band Max (%)"
                type="number"
                disabled={!canWriteSettings}
                value={orgForm.allocatedMaxPct}
                onChange={(e) => setOrgForm((f) => ({ ...f, allocatedMaxPct: e.target.value }))}
              />
              <Input
                label="Standard Capacity Ceiling (%)"
                type="number"
                disabled={!canWriteSettings}
                value={orgForm.nearingCapacityMaxPct}
                onChange={(e) => setOrgForm((f) => ({ ...f, nearingCapacityMaxPct: e.target.value }))}
              />
              <Input
                label="Override Hard Ceiling (%)"
                type="number"
                disabled={!canWriteSettings}
                value={orgForm.hardCeilingPct}
                onChange={(e) => setOrgForm((f) => ({ ...f, hardCeilingPct: e.target.value }))}
              />
              <Input
                label="Approval SLA Target (Hours)"
                type="number"
                disabled={!canWriteSettings}
                value={orgForm.approvalSlaHours}
                onChange={(e) => setOrgForm((f) => ({ ...f, approvalSlaHours: e.target.value }))}
              />
            </div>

            {canWriteSettings && (
              <Button type="submit" variant="primary" loading={saveOrgMut.isPending}>
                <Save className="h-4 w-4" />
                Save Policy &amp; Recompute Capacity
              </Button>
            )}
          </form>
        </DataCard>
      )}

      {tab === 'RBAC' && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {(rolesQuery.data?.data ?? []).map((r) => (
            <DataCard
              key={r.id}
              title={r.name}
              subtitle={`${r.code} • ${r.userCount} assigned user(s)`}
              accent="primary"
              icon={<ShieldCheck className="h-4 w-4 text-[#8B7CFF]" />}
              badge={<Badge variant="cyan">{r.permissions.length} perms</Badge>}
            >
              <p className="text-xs text-[#91A0B7] mb-3">{r.description}</p>
              <div className="flex flex-wrap gap-1">
                {r.permissions.map((p) => (
                  <Badge key={p} variant="outline" className="text-[10px]">
                    {p}
                  </Badge>
                ))}
              </div>
            </DataCard>
          ))}
        </div>
      )}

      {tab === 'USERS' && canManageUsers && (
        <DataCard
          title="Enterprise Users & Role Assignments"
          subtitle="Super Admin access governance"
          accent="cyan"
          icon={<Users className="h-4 w-4 text-[#43D9FF]" />}
        >
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#101827] text-[10px] uppercase text-[#91A0B7]">
                <tr>
                  <th className="px-4 py-3">User</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Assigned RBAC Role</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[rgba(148,163,204,0.1)]">
                {(usersQuery.data?.data ?? []).map((u) => (
                  <tr key={u.id}>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-[#F4F7FC]">{u.fullName}</p>
                      <p className="font-mono-tech text-[11px] text-[#91A0B7]">{u.email}</p>
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={u.status === 'ACTIVE' ? 'success' : 'warning'}>{u.status}</Badge>
                    </td>
                    <td className="px-4 py-3 w-56">
                      <Select
                        ariaLabel={`Role for ${u.fullName}`}
                        value={u.roles[0]?.code ?? 'EMPLOYEE'}
                        onValueChange={(roleCode) =>
                          updateUserRoleMut.mutate({ userId: u.id, roleCode })
                        }
                        options={[
                          { value: 'SUPER_ADMIN', label: 'Super Admin' },
                          { value: 'HR_ADMIN', label: 'HR Admin' },
                          { value: 'RESOURCE_MANAGER', label: 'Resource Manager' },
                          { value: 'PROJECT_MANAGER', label: 'Project Manager' },
                          { value: 'DEPARTMENT_MANAGER', label: 'Department Manager' },
                          { value: 'EMPLOYEE', label: 'Employee' },
                        ]}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </DataCard>
      )}

      {tab === 'AUDIT' && canReadAudit && (
        <DataCard
          title="Immutable Activity Audit Trail"
          subtitle="Append-only security & operational log from PostgreSQL"
          accent="primary"
          icon={<History className="h-4 w-4 text-[#8B7CFF]" />}
        >
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#101827] text-[10px] uppercase text-[#91A0B7]">
                <tr>
                  <th className="px-3.5 py-2.5">Timestamp</th>
                  <th className="px-3.5 py-2.5">Actor</th>
                  <th className="px-3.5 py-2.5">Action</th>
                  <th className="px-3.5 py-2.5">Summary</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[rgba(148,163,204,0.1)]">
                {(auditQuery.data?.data ?? []).map((log) => (
                  <tr key={log.id} className="hover:bg-[#162235]/50">
                    <td className="px-3.5 py-2.5 font-mono-tech text-[10px] text-[#91A0B7] whitespace-nowrap">
                      {new Date(log.createdAt).toLocaleString()}
                    </td>
                    <td className="px-3.5 py-2.5">
                      <span className="text-[#F4F7FC]">{log.actorEmail ?? 'system'}</span>
                      {log.actorRole && (
                        <span className="ml-1.5 font-mono-tech text-[10px] text-[#43D9FF]">
                          [{log.actorRole}]
                        </span>
                      )}
                    </td>
                    <td className="px-3.5 py-2.5">
                      <Badge variant="outline">{log.action}</Badge>
                    </td>
                    <td className="px-3.5 py-2.5 text-[#CBD5E8]">{log.summary}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </DataCard>
      )}
    </PageTransition>
  );
}
