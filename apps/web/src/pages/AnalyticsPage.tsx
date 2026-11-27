import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { BarChart3, Download, FileText } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Badge, Button, DataCard, Select, Skeleton } from '@/components/ui';
import { api } from '@/lib/api';
import { PageTransition } from '@/lib/motion/PageTransition';
import { useAuthStore } from '@/stores/authStore';
import { useNotificationStore } from '@/stores/notificationStore';

const REPORT_TYPES = [
  { value: 'workforce-utilization', label: '1. Workforce Utilization Trend' },
  { value: 'employee-allocation', label: '2. Employee Allocation Ledger' },
  { value: 'department-capacity', label: '3. Department Capacity Comparison' },
  { value: 'skill-distribution', label: '4. Skill Distribution & Demand' },
  { value: 'project-staffing', label: '5. Project Staffing Readiness' },
  { value: 'overallocation', label: '6. Overallocation Risk Report' },
  { value: 'employee-availability', label: '7. Employee Availability Pool' },
  { value: 'staffing-requests', label: '8. Staffing Request History' },
] as const;

export function AnalyticsPage() {
  const canExport = useAuthStore((s) => s.hasPermission('analytics:export'));
  const pushToast = useNotificationStore((s) => s.pushToast);

  const [reportType, setReportType] = useState<string>('department-capacity');
  const [departmentId, setDepartmentId] = useState('ALL');
  const [projectId, setProjectId] = useState('ALL');
  const [exportingPdf, setExportingPdf] = useState(false);

  const deptsQuery = useQuery({
    queryKey: ['departments'],
    queryFn: () => api.get<{ data: Array<{ id: string; name: string }> }>('/api/departments'),
  });

  const projectsQuery = useQuery({
    queryKey: ['projects'],
    queryFn: () => api.get<{ data: Array<{ id: string; code: string; name: string }> }>('/api/projects'),
  });

  const reportQuery = useQuery({
    queryKey: ['analytics', reportType, departmentId, projectId],
    queryFn: () => {
      const p = new URLSearchParams();
      if (departmentId !== 'ALL') p.set('departmentId', departmentId);
      if (projectId !== 'ALL') p.set('projectId', projectId);
      return api.get<{
        data: { reportType: string; count: number; rows: Array<Record<string, unknown>> };
      }>(`/api/analytics/reports/${reportType}?${p.toString()}`);
    },
  });

  const rows = reportQuery.data?.data.rows ?? [];
  const columns = rows.length > 0 ? Object.keys(rows[0]!) : [];

  const handleExportCsv = async () => {
    const p = new URLSearchParams({ report: reportType });
    if (departmentId !== 'ALL') p.set('departmentId', departmentId);
    if (projectId !== 'ALL') p.set('projectId', projectId);
    await api.downloadCsv(
      `/api/analytics/export?${p.toString()}`,
      `staffora-${reportType}-${new Date().toISOString().slice(0, 10)}.csv`,
    );
    pushToast({ title: 'CSV Report Exported', severity: 'SUCCESS', category: 'SYSTEM', recordInCenter: false });
  };

  const handleExportPdf = async () => {
    setExportingPdf(true);
    try {
      const [{ jsPDF }, { default: autoTable }] = await Promise.all([
        import('jspdf'),
        import('jspdf-autotable'),
      ]);
      const doc = new jsPDF({ orientation: 'landscape' });
      doc.setFontSize(14);
      doc.text(`STAFFORA SPATIAL — ${reportType.toUpperCase()} REPORT`, 14, 16);
      doc.setFontSize(9);
      doc.text(`Generated: ${new Date().toISOString()} • Live PostgreSQL Snapshot`, 14, 22);

      autoTable(doc, {
        startY: 28,
        head: [columns],
        body: rows.map((r) => columns.map((c) => String(r[c] ?? ''))),
        styles: { fontSize: 8 },
        headStyles: { fillColor: [16, 24, 39] },
      });

      doc.save(`staffora-${reportType}-${new Date().toISOString().slice(0, 10)}.pdf`);
      pushToast({ title: 'PDF Report Exported', severity: 'SUCCESS', category: 'SYSTEM', recordInCenter: false });
    } finally {
      setExportingPdf(false);
    }
  };

  // Pick numeric chart key dynamically for interactive summary chart
  const chartLabelKey = columns[0] ?? 'name';
  const numericKey =
    columns.find((c) =>
      ['utilizationPct', 'readinessPct', 'supplyCount', 'allocationPct', 'availableCapacityPct', 'requestedAllocationPct'].includes(c),
    ) ?? null;

  return (
    <PageTransition className="space-y-5">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold text-[#F4F7FC] sm:text-2xl">
              Analytics &amp; Enterprise Reporting
            </h1>
            <Badge variant="cyan">8 Live Database Reports</Badge>
          </div>
          <p className="mt-1 text-xs text-[#91A0B7]">
            Filter live PostgreSQL workforce datasets and export directly to CSV or PDF.
          </p>
        </div>

        {canExport && (
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" size="sm" onClick={() => void handleExportCsv()} disabled={rows.length === 0}>
              <Download className="h-3.5 w-3.5 text-[#43D9FF]" />
              Export CSV
            </Button>
            <Button variant="primary" size="sm" onClick={() => void handleExportPdf()} loading={exportingPdf} disabled={rows.length === 0}>
              <FileText className="h-3.5 w-3.5" />
              Export PDF
            </Button>
          </div>
        )}
      </div>

      {/* Report Selectors */}
      <div className="glass-panel rounded-xl p-3 grid grid-cols-1 gap-2.5 md:grid-cols-3">
        <Select
          ariaLabel="Report type"
          value={reportType}
          onValueChange={setReportType}
          options={[...REPORT_TYPES]}
        />
        <Select
          ariaLabel="Filter department"
          value={departmentId}
          onValueChange={setDepartmentId}
          options={[
            { value: 'ALL', label: 'All Departments' },
            ...(deptsQuery.data?.data.map((d) => ({ value: d.id, label: d.name })) ?? []),
          ]}
        />
        <Select
          ariaLabel="Filter project"
          value={projectId}
          onValueChange={setProjectId}
          options={[
            { value: 'ALL', label: 'All Projects' },
            ...(projectsQuery.data?.data.map((p) => ({ value: p.id, label: `${p.code} — ${p.name}` })) ?? []),
          ]}
        />
      </div>

      {reportQuery.isLoading ? (
        <Skeleton className="h-80 w-full rounded-2xl" />
      ) : (
        <>
          {numericKey && rows.length > 0 && (
            <DataCard
              title="Interactive Report Visualization"
              subtitle={`Metric: ${numericKey} across ${rows.length} record(s)`}
              accent="primary"
              icon={<BarChart3 className="h-4 w-4 text-[#8B7CFF]" />}
            >
              <div className="h-60 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={rows.slice(0, 14)}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,204,0.12)" />
                    <XAxis dataKey={chartLabelKey} stroke="#91A0B7" fontSize={11} />
                    <YAxis stroke="#91A0B7" fontSize={11} />
                    <RechartsTooltip
                      contentStyle={{
                        backgroundColor: '#101827',
                        border: '1px solid rgba(148,163,204,0.25)',
                        borderRadius: 10,
                        fontSize: 12,
                      }}
                    />
                    <Bar dataKey={numericKey} fill="#43D9FF" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </DataCard>
          )}

          <DataCard
            title={`Dataset Rows (${rows.length})`}
            subtitle="Canonical PostgreSQL output ready for CSV/PDF export"
            accent="cyan"
          >
            {rows.length === 0 ? (
              <p className="py-8 text-center text-xs text-[#91A0B7]">No rows match the selected filters.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#101827] text-[10px] uppercase text-[#91A0B7]">
                    <tr>
                      {columns.map((c) => (
                        <th key={c} className="px-3.5 py-2.5">
                          {c}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[rgba(148,163,204,0.1)]">
                    {rows.map((r, i) => (
                      <tr key={i} className="hover:bg-[#162235]/55">
                        {columns.map((c) => (
                          <td key={c} className="px-3.5 py-2.5 font-mono-tech text-[11px] text-[#CBD5E8]">
                            {String(r[c] ?? '—')}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </DataCard>
        </>
      )}
    </PageTransition>
  );
}
