import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import { ArrowRight, Building2, Palette, Search, User } from 'lucide-react';
import { Badge, Input, Modal } from '@/components/ui';
import { NAV_ITEMS } from '@/config/navigation';
import { WORKLOAD_VISUAL_META } from '@/services/workforce/workforceClassifier';
import { useAppStore } from '@/stores/appStore';
import { useWorkforceStore } from '@/stores/workforceStore';

const DESIGN_TOKEN_ENTRIES = [
  { id: 'tok-bg', label: '--bg-canvas (#080B14)', subtitle: 'Deep Spatial Obsidian Backdrop', path: '/design-system' },
  { id: 'tok-primary', label: '--accent-primary (#7867FF)', subtitle: 'Primary Spatial Violet CTA', path: '/design-system' },
  { id: 'tok-cyan', label: '--accent-secondary (#25D9E8)', subtitle: 'Telemetry Cyan Accent', path: '/design-system' },
] as const;

export function GlobalSearchPalette() {
  const navigate = useNavigate();
  const open = useAppStore((s) => s.commandPaletteOpen);
  const setOpen = useAppStore((s) => s.setCommandPaletteOpen);

  const employees = useWorkforceStore((s) => s.employees);
  const departments = useWorkforceStore((s) => s.departments);
  const selectEntity = useWorkforceStore((s) => s.selectEntity);

  const [query, setQuery] = useState('');

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setOpen(!open);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, setOpen]);

  useEffect(() => {
    if (!open) setQuery('');
  }, [open]);

  const q = query.trim().toLowerCase();

  const matchingEmployees = useMemo(() => {
    if (q.length === 0) return employees.slice(0, 4);
    return employees
      .filter(
        (emp) =>
          emp.displayName.toLowerCase().includes(q) ||
          emp.employeeCode.toLowerCase().includes(q) ||
          emp.roleTitle.toLowerCase().includes(q) ||
          emp.skills.some((s) => s.name.toLowerCase().includes(q)),
      )
      .slice(0, 6);
  }, [employees, q]);

  const matchingDepts = useMemo(
    () =>
      departments.filter(
        (d) =>
          q.length > 0 &&
          (d.name.toLowerCase().includes(q) || d.code.toLowerCase().includes(q)),
      ),
    [departments, q],
  );

  const matchingRoutes = useMemo(
    () =>
      NAV_ITEMS.filter(
        (item) =>
          q.length === 0 ||
          item.label.toLowerCase().includes(q) ||
          item.description.toLowerCase().includes(q),
      ),
    [q],
  );

  const matchingTokens = useMemo(
    () =>
      DESIGN_TOKEN_ENTRIES.filter(
        (t) =>
          q.length > 0 &&
          (t.label.toLowerCase().includes(q) || t.subtitle.toLowerCase().includes(q)),
      ),
    [q],
  );

  const hasResults =
    matchingEmployees.length > 0 ||
    matchingDepts.length > 0 ||
    matchingRoutes.length > 0 ||
    matchingTokens.length > 0;

  return (
    <Modal
      open={open}
      onOpenChange={setOpen}
      title="Global Command & Workforce Search"
      description="Search employees, skills, departments, or jump directly to any platform workspace."
      size="lg"
    >
      <div className="space-y-4">
        <Input
          autoFocus
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search employee (e.g. Elena, EMP-1001, Three.js), department, or route…"
          leadingIcon={<Search className="h-4 w-4" />}
          clearable
          onClear={() => setQuery('')}
        />

        {!hasResults ? (
          <p className="py-6 text-center text-xs text-[#63708A]">
            No matching employees, departments, or routes found for “{query}”.
          </p>
        ) : (
          <div className="space-y-4">
            {matchingEmployees.length > 0 && (
              <section className="space-y-1.5">
                <h4 className="px-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#25D9E8]">
                  Workforce Universe Employees (Focus 3D Avatar)
                </h4>
                <div className="space-y-1">
                  {matchingEmployees.map((emp) => {
                    const meta = WORKLOAD_VISUAL_META[emp.visualState];
                    return (
                      <button
                        key={emp.id}
                        type="button"
                        onClick={() => {
                          setOpen(false);
                          navigate('/universe');
                          selectEntity({ type: 'EMPLOYEE', id: emp.id }, true);
                        }}
                        className="flex w-full items-center justify-between gap-3 rounded-[var(--radius-sm)] border border-transparent px-3 py-2 text-left transition-colors cursor-pointer hover:border-[#25D9E8]/35 hover:bg-[#151E30]"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <User className="h-4 w-4 text-[#25D9E8] shrink-0" />
                          <div className="min-w-0">
                            <p className="truncate text-xs font-semibold text-[#F4F6FC]">
                              {emp.displayName}{' '}
                              <span className="font-mono-tech text-[10px] text-[#63708A]">
                                {emp.employeeCode}
                              </span>
                            </p>
                            <p className="truncate text-[11px] text-[#8D9AB2]">
                              {emp.roleTitle} • {emp.primarySkill.name} (L
                              {emp.primarySkill.proficiency})
                            </p>
                          </div>
                        </div>
                        <Badge variant={meta.badgeVariant} dot>
                          {emp.workloadPct}%
                        </Badge>
                      </button>
                    );
                  })}
                </div>
              </section>
            )}

            {matchingDepts.length > 0 && (
              <section className="space-y-1.5">
                <h4 className="px-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#7867FF]">
                  Department Zones
                </h4>
                <div className="space-y-1">
                  {matchingDepts.map((dept) => (
                    <button
                      key={dept.id}
                      type="button"
                      onClick={() => {
                        setOpen(false);
                        navigate('/universe');
                        selectEntity({ type: 'DEPARTMENT', id: dept.id }, true);
                      }}
                      className="flex w-full items-center justify-between gap-3 rounded-[var(--radius-sm)] px-3 py-2 text-left transition-colors cursor-pointer hover:bg-[#151E30]"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Building2 className="h-4 w-4 text-[#7867FF] shrink-0" />
                        <div className="min-w-0">
                          <p className="truncate text-xs font-semibold text-[#F4F6FC]">
                            {dept.name}
                          </p>
                          <p className="truncate text-[11px] text-[#63708A]">
                            {dept.code} • Lead: {dept.leadDisplayName}
                          </p>
                        </div>
                      </div>
                      <Badge variant="primary">Focus Zone</Badge>
                    </button>
                  ))}
                </div>
              </section>
            )}

            {matchingRoutes.length > 0 && (
              <section className="space-y-1.5">
                <h4 className="px-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#8D9AB2]">
                  Navigation Views
                </h4>
                <div className="space-y-1">
                  {matchingRoutes.map((item) => {
                    const Icon = item.icon;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          setOpen(false);
                          navigate(item.path);
                        }}
                        className="flex w-full items-center justify-between gap-3 rounded-[var(--radius-sm)] px-3 py-2 text-left transition-colors cursor-pointer hover:bg-[#151E30]"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <Icon className="h-4 w-4 text-[#7867FF] shrink-0" />
                          <div className="min-w-0">
                            <p className="truncate text-xs font-semibold text-[#F4F6FC]">
                              {item.label}
                            </p>
                            <p className="truncate text-[11px] text-[#63708A]">
                              {item.description}
                            </p>
                          </div>
                        </div>
                        <ArrowRight className="h-3.5 w-3.5 text-[#63708A] shrink-0" />
                      </button>
                    );
                  })}
                </div>
              </section>
            )}

            {matchingTokens.length > 0 && (
              <section className="space-y-1.5">
                <h4 className="px-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#8D9AB2]">
                  Design System Tokens
                </h4>
                <div className="space-y-1">
                  {matchingTokens.map((tok) => (
                    <button
                      key={tok.id}
                      type="button"
                      onClick={() => {
                        setOpen(false);
                        navigate(tok.path);
                      }}
                      className="flex w-full items-center justify-between gap-3 rounded-[var(--radius-sm)] px-3 py-2 text-left transition-colors cursor-pointer hover:bg-[#151E30]"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Palette className="h-4 w-4 text-[#35C98A] shrink-0" />
                        <div className="min-w-0">
                          <p className="font-mono-tech truncate text-xs text-[#F4F6FC]">
                            {tok.label}
                          </p>
                          <p className="truncate text-[11px] text-[#63708A]">{tok.subtitle}</p>
                        </div>
                      </div>
                      <ArrowRight className="h-3.5 w-3.5 text-[#63708A] shrink-0" />
                    </button>
                  ))}
                </div>
              </section>
            )}
          </div>
        )}
      </div>
    </Modal>
  );
}
