import { useState } from 'react';
import { Link } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Plus, ShieldCheck, Target } from 'lucide-react';
import {
  Badge,
  Button,
  DataCard,
  Input,
  Modal,
  Select,
  Skeleton,
  SpatialTabs,
} from '@/components/ui';
import { api, ApiError } from '@/lib/api';
import { PageTransition } from '@/lib/motion/PageTransition';
import { useAuthStore } from '@/stores/authStore';
import { useNotificationStore } from '@/stores/notificationStore';

interface SkillCatalogItem {
  id: string;
  name: string;
  category: string;
  colorHex: string;
  supplyCount: number;
  verifiedCount: number;
  avgProficiency: number;
  demandHeadcount: number;
  relatedProjects: Array<{ id: string; code: string; name: string }>;
}

interface MatrixResponse {
  skills: Array<{ id: string; name: string; category: string; colorHex: string }>;
  rows: Array<{
    employeeId: string;
    employeeCode: string;
    fullName: string;
    position: string;
    department: { id: string; code: string; name: string };
    cells: Record<string, { proficiency: number; verified: boolean; isPrimary: boolean }>;
  }>;
}

interface GapItem {
  requirementId: string;
  project: { id: string; code: string; name: string; priority: string };
  skillName: string;
  skillCategory: string;
  roleLabel: string;
  minProficiency: number;
  requiredHeadcount: number;
  assignedCount: number;
  openSlots: number;
  qualifiedEmployeesCount: number;
  deficit: number;
  riskLevel: string;
}

const CELL_COLORS = [
  'bg-transparent text-[#475569]',
  'bg-[#1E293B] text-[#94A3B8]',
  'bg-[#43D9FF]/20 text-[#43D9FF]',
  'bg-[#8B7CFF]/28 text-[#C4B5FD]',
  'bg-[#31D6A0]/30 text-[#31D6A0]',
  'bg-[#31D6A0]/55 text-[#080D18] font-bold',
];

export function SkillsPage() {
  const queryClient = useQueryClient();
  const hasPermission = useAuthStore((s) => s.hasPermission);
  const pushToast = useNotificationStore((s) => s.pushToast);
  const canCreateSkill = hasPermission('skills:write');
  const canVerify = hasPermission('skills:verify');

  const [activeTab, setActiveTab] = useState<'HEATMAP' | 'GAPS' | 'CATALOG'>('HEATMAP');
  const [departmentId, setDepartmentId] = useState('ALL');
  const [category, setCategory] = useState('ALL');
  const [createOpen, setCreateOpen] = useState(false);
  const [newSkill, setNewSkill] = useState({ name: '', category: 'Backend', colorHex: '#43D9FF', description: '' });

  const deptsQuery = useQuery({
    queryKey: ['departments'],
    queryFn: () => api.get<{ data: Array<{ id: string; name: string }> }>('/api/departments'),
  });

  const skillsQuery = useQuery({
    queryKey: ['skills', category],
    queryFn: () =>
      api.get<{ data: SkillCatalogItem[] }>(
        `/api/skills${category !== 'ALL' ? `?category=${encodeURIComponent(category)}` : ''}`,
      ),
  });

  const matrixQuery = useQuery({
    queryKey: ['skills', 'matrix', departmentId, category],
    queryFn: () => {
      const p = new URLSearchParams();
      if (departmentId !== 'ALL') p.set('departmentId', departmentId);
      if (category !== 'ALL') p.set('category', category);
      return api.get<{ data: MatrixResponse }>(`/api/skills/matrix?${p.toString()}`);
    },
  });

  const gapsQuery = useQuery({
    queryKey: ['skills', 'gaps'],
    queryFn: () => api.get<{ data: GapItem[] }>('/api/skills/gap-analysis'),
  });

  const createSkillMut = useMutation({
    mutationFn: () => api.post('/api/skills', newSkill),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['skills'] });
      setCreateOpen(false);
      setNewSkill({ name: '', category: 'Backend', colorHex: '#43D9FF', description: '' });
      pushToast({ title: 'Skill Added to Catalog', severity: 'SUCCESS', category: 'SYSTEM', recordInCenter: false });
    },
    onError: (err) => {
      pushToast({
        title: 'Cannot Create Skill',
        description: err instanceof ApiError ? err.message : 'Failed to save skill.',
        severity: 'CRITICAL',
        category: 'SYSTEM',
        recordInCenter: false,
      });
    },
  });

  const verifyMut = useMutation({
    mutationFn: ({ employeeId, skillId }: { employeeId: string; skillId: string }) =>
      api.post(`/api/employees/${employeeId}/skills/${skillId}/verify`),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['skills'] });
      pushToast({ title: 'Competency Verified', severity: 'SUCCESS', category: 'SYSTEM', recordInCenter: false });
    },
  });

  const categories = ['ALL', 'Frontend', 'Backend', 'AI/ML', 'Cloud/Infra', 'Design', 'Data', 'Security', 'QA', 'Management'];

  return (
    <PageTransition className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold text-[#F4F7FC] sm:text-2xl">Skill Intelligence</h1>
            <Badge variant="primary">Proficiency L1–L5 Heatmap</Badge>
          </div>
          <p className="mt-1 text-xs text-[#91A0B7]">
            Interactive competency matrix, skill verification, and live supply-vs-demand gap analysis.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canCreateSkill && (
            <Button variant="primary" size="sm" onClick={() => setCreateOpen(true)}>
              <Plus className="h-4 w-4" />
              New Skill
            </Button>
          )}
        </div>
      </div>

      {/* Tabs & Filters */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <SpatialTabs
          value={activeTab}
          onValueChange={(v) => setActiveTab(v as 'HEATMAP' | 'GAPS' | 'CATALOG')}
          layoutId="skills-tabs"
          options={[
            { value: 'HEATMAP', label: 'Skill Matrix Heatmap' },
            { value: 'GAPS', label: 'Skill Gap Analysis' },
            { value: 'CATALOG', label: 'Skill Catalog' },
          ]}
        />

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
          <div className="w-40">
            <Select
              ariaLabel="Filter category"
              value={category}
              onValueChange={setCategory}
              options={categories.map((c) => ({ value: c, label: c === 'ALL' ? 'All Categories' : c }))}
            />
          </div>
        </div>
      </div>

      {activeTab === 'HEATMAP' && (
        <DataCard
          title="Interactive Employee × Skill Proficiency Heatmap"
          subtitle="Scale: L1 Beginner • L2 Basic • L3 Intermediate • L4 Advanced • L5 Expert. Click an unverified cell to endorse."
          accent="cyan"
        >
          {matrixQuery.isLoading ? (
            <Skeleton className="h-80 w-full rounded-xl" />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-[11px]">
                <thead>
                  <tr className="border-b border-[rgba(148,163,204,0.14)] text-[#91A0B7]">
                    <th className="sticky left-0 z-10 bg-[#101827] px-3 py-2.5 min-w-[180px]">
                      Employee
                    </th>
                    {(matrixQuery.data?.data.skills ?? []).map((sk) => (
                      <th key={sk.id} className="px-2 py-2.5 text-center font-medium min-w-[78px]">
                        <span className="block truncate max-w-[84px]" title={sk.name}>
                          {sk.name}
                        </span>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[rgba(148,163,204,0.08)]">
                  {(matrixQuery.data?.data.rows ?? []).map((row) => (
                    <tr key={row.employeeId} className="hover:bg-[#162235]/50">
                      <td className="sticky left-0 z-10 bg-[#0D1424] px-3 py-2">
                        <Link
                          to={`/employees/${row.employeeId}`}
                          className="font-semibold text-[#F4F7FC] hover:text-[#43D9FF]"
                        >
                          {row.fullName}
                        </Link>
                        <p className="text-[10px] text-[#91A0B7]">{row.department.code}</p>
                      </td>
                      {(matrixQuery.data?.data.skills ?? []).map((sk) => {
                        const cell = row.cells[sk.id];
                        return (
                          <td key={sk.id} className="px-1.5 py-1.5 text-center">
                            {cell ? (
                              <button
                                type="button"
                                disabled={!canVerify || cell.verified}
                                title={
                                  cell.verified
                                    ? `Verified L${cell.proficiency}`
                                    : canVerify
                                      ? `Click to verify L${cell.proficiency}`
                                      : `Self-reported L${cell.proficiency}`
                                }
                                onClick={() =>
                                  verifyMut.mutate({ employeeId: row.employeeId, skillId: sk.id })
                                }
                                className={`inline-flex h-7 w-11 items-center justify-center gap-0.5 rounded-md font-mono-tech text-[11px] transition-transform hover:scale-105 ${CELL_COLORS[cell.proficiency]} ${!cell.verified && canVerify ? 'cursor-pointer ring-1 ring-dashed ring-[#FFBE5C]/60' : ''}`}
                              >
                                L{cell.proficiency}
                                {cell.verified && <CheckCircle2 className="h-2.5 w-2.5" />}
                              </button>
                            ) : (
                              <span className="text-[#334155]">·</span>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </DataCard>
      )}

      {activeTab === 'GAPS' && (
        <DataCard
          title="Skill Gap Analysis vs Active Project Demand"
          subtitle="Identifies unfilled roles and scarce competencies across active & planning projects"
          accent="warning"
        >
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#101827]/90 text-[10px] uppercase tracking-wider text-[#91A0B7]">
                <tr>
                  <th className="px-4 py-3">Project</th>
                  <th className="px-4 py-3">Required Role &amp; Skill</th>
                  <th className="px-4 py-3">Min Level</th>
                  <th className="px-4 py-3">Filled / Needed</th>
                  <th className="px-4 py-3">Qualified Org Pool</th>
                  <th className="px-4 py-3">Risk Level</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[rgba(148,163,204,0.1)]">
                {(gapsQuery.data?.data ?? []).map((g) => (
                  <tr key={g.requirementId} className="hover:bg-[#162235]/60">
                    <td className="px-4 py-3">
                      <Link to={`/projects/${g.project.id}`} className="font-semibold text-[#43D9FF] hover:underline">
                        {g.project.code}
                      </Link>
                      <p className="text-[11px] text-[#91A0B7]">{g.project.name}</p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-[#F4F7FC]">{g.roleLabel}</p>
                      <p className="text-[11px] text-[#91A0B7]">
                        {g.skillName} • {g.skillCategory}
                      </p>
                    </td>
                    <td className="px-4 py-3 font-mono-tech">L{g.minProficiency}+</td>
                    <td className="px-4 py-3 font-mono-tech">
                      {g.assignedCount} / {g.requiredHeadcount}
                    </td>
                    <td className="px-4 py-3 font-mono-tech text-[#CBD5E8]">
                      {g.qualifiedEmployeesCount} specialists
                    </td>
                    <td className="px-4 py-3">
                      <Badge
                        variant={
                          g.riskLevel === 'CRITICAL'
                            ? 'danger'
                            : g.riskLevel === 'HIGH'
                              ? 'warning'
                              : g.riskLevel === 'MEDIUM'
                                ? 'primary'
                                : 'success'
                        }
                      >
                        {g.riskLevel}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </DataCard>
      )}

      {activeTab === 'CATALOG' && (
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
          {(skillsQuery.data?.data ?? []).map((sk) => (
            <DataCard
              key={sk.id}
              title={sk.name}
              subtitle={sk.category}
              accent="cyan"
              icon={<Target className="h-4 w-4" style={{ color: sk.colorHex }} />}
            >
              <div className="grid grid-cols-3 gap-2 text-center pt-1">
                <div className="rounded-lg bg-[#101827] p-2">
                  <p className="font-mono-tech text-base font-bold text-[#F4F7FC]">{sk.supplyCount}</p>
                  <p className="text-[10px] text-[#91A0B7]">Supply</p>
                </div>
                <div className="rounded-lg bg-[#101827] p-2">
                  <p className="font-mono-tech text-base font-bold text-[#31D6A0]">{sk.verifiedCount}</p>
                  <p className="text-[10px] text-[#91A0B7]">Verified</p>
                </div>
                <div className="rounded-lg bg-[#101827] p-2">
                  <p className="font-mono-tech text-base font-bold text-[#43D9FF]">L{sk.avgProficiency}</p>
                  <p className="text-[10px] text-[#91A0B7]">Avg Level</p>
                </div>
              </div>
              {sk.relatedProjects.length > 0 && (
                <div className="mt-2.5 flex flex-wrap gap-1">
                  {sk.relatedProjects.map((rp) => (
                    <Badge key={rp.id} variant="outline">
                      {rp.code}
                    </Badge>
                  ))}
                </div>
              )}
            </DataCard>
          ))}
        </div>
      )}

      <Modal open={createOpen} onOpenChange={setCreateOpen} title="Add Canonical Skill" size="sm">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createSkillMut.mutate();
          }}
          className="space-y-4"
        >
          <Input
            label="Skill Name"
            required
            placeholder="e.g. Rust, GraphQL, Kubernetes"
            value={newSkill.name}
            onChange={(e) => setNewSkill((s) => ({ ...s, name: e.target.value }))}
          />
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-[#CBD5E8]">Category</label>
            <Select
              ariaLabel="Skill category"
              value={newSkill.category}
              onValueChange={(v) => setNewSkill((s) => ({ ...s, category: v }))}
              options={categories.filter((c) => c !== 'ALL').map((c) => ({ value: c, label: c }))}
            />
          </div>
          <Input
            label="Description"
            value={newSkill.description}
            onChange={(e) => setNewSkill((s) => ({ ...s, description: e.target.value }))}
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={createSkillMut.isPending}>
              <ShieldCheck className="h-4 w-4" />
              Create Skill
            </Button>
          </div>
        </form>
      </Modal>
    </PageTransition>
  );
}
