import { useState } from 'react';
import {
  AlertTriangle,
  Bell,
  Check,
  Copy,
  Layers,
  MoreHorizontal,
  Search,
  ShieldAlert,
  Sparkles,
  Terminal,
} from 'lucide-react';
import {
  Badge,
  Breadcrumb,
  Button,
  DataCard,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  EmptyState,
  ErrorState,
  Input,
  Modal,
  OrbitalSpinner,
  ProgressBar,
  Select,
  Skeleton,
  SpatialTabs,
  Textarea,
  Tooltip,
} from '@/components/ui';
import { PageTransition } from '@/lib/motion/PageTransition';
import { useNotificationStore } from '@/stores/notificationStore';

const COLOR_TOKENS = [
  { token: '--bg-canvas', hex: '#080B14', role: 'Primary Deep Canvas' },
  { token: '--bg-elevated', hex: '#101626', role: 'Elevated Shell Surface' },
  { token: '--bg-surface', hex: '#151E30', role: 'Card & Input Surface' },
  { token: '--accent-primary', hex: '#7867FF', role: 'Primary Spatial Violet' },
  { token: '--accent-secondary', hex: '#25D9E8', role: 'Telemetry Cyan Accent' },
  { token: '--status-success', hex: '#35C98A', role: 'Optimal / Verified' },
  { token: '--status-warning', hex: '#FFB84D', role: 'High Load / Warning' },
  { token: '--status-danger', hex: '#FF5C75', role: 'Conflict / Overloaded' },
  { token: '--text-primary', hex: '#F4F6FC', role: 'Primary Ink' },
  { token: '--text-secondary', hex: '#8D9AB2', role: 'Secondary Metadata' },
] as const;

export function DesignSystemPage() {
  const pushToast = useNotificationStore((s) => s.pushToast);
  const [copiedToken, setCopiedToken] = useState<string | null>(null);
  const [demoModalOpen, setDemoModalOpen] = useState(false);
  const [loadingBtn, setLoadingBtn] = useState(false);
  const [searchValue, setSearchValue] = useState('');
  const [selectValue, setSelectValue] = useState('glass-card');
  const [activeTab, setActiveTab] = useState('tokens');
  const [simulatedError, setSimulatedError] = useState(false);

  const handleCopy = async (token: string, hex: string) => {
    try {
      await navigator.clipboard.writeText(hex);
    } catch {
      // Fallback safely when clipboard permission is unavailable
    }
    setCopiedToken(token);
    pushToast({
      title: `Copied ${hex}`,
      description: `Design token ${token} ready to paste.`,
      severity: 'SUCCESS',
      category: 'DESIGN',
    });
    window.setTimeout(() => setCopiedToken(null), 1600);
  };

  return (
    <PageTransition className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <Badge variant="cyan" dot>
            Phase 1 Visual Architecture
          </Badge>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-[#F4F6FC] sm:text-3xl">
            STAFFORA SPATIAL Design System
          </h1>
          <p className="mt-1 max-w-2xl text-xs leading-relaxed text-[#8D9AB2]">
            Calibrated dark obsidian tokens, glass elevation layers, accessible Radix primitives,
            and enterprise state patterns engineered for high-density 3D/2D intelligence interfaces.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="primary" size="sm" onClick={() => setDemoModalOpen(true)}>
            Open Dialog Demo
          </Button>
          <Button
            variant="cyan"
            size="sm"
            onClick={() =>
              pushToast({
                title: 'Telemetry Toast Dispatched',
                description: 'Recorded inside both ToastViewport and the header Notification Center.',
                severity: 'INFO',
                category: 'DESIGN',
              })
            }
          >
            <Bell className="h-3.5 w-3.5" />
            Trigger Toast
          </Button>
        </div>
      </div>

      {/* Section Switcher */}
      <SpatialTabs
        value={activeTab}
        onValueChange={setActiveTab}
        layoutId="design-system-tabs"
        options={[
          { value: 'tokens', label: 'Tokens & Surfaces', badge: 10 },
          { value: 'controls', label: 'Controls & Inputs' },
          { value: 'states', label: 'Cards, Loading & States' },
        ]}
      />

      {activeTab === 'tokens' && (
        <div className="space-y-6">
          {/* Color Tokens Grid */}
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold uppercase tracking-[0.08em] text-[#8D9AB2]">
                Color Token Palette (Click to Copy)
              </h2>
              <span className="font-mono-tech text-[11px] text-[#63708A]">tokens.css</span>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
              {COLOR_TOKENS.map((item) => (
                <button
                  key={item.token}
                  type="button"
                  onClick={() => handleCopy(item.token, item.hex)}
                  className="glass-card group flex flex-col overflow-hidden rounded-[var(--radius-md)] text-left transition-all cursor-pointer hover:border-[#7867FF]/50 hover:-translate-y-0.5"
                >
                  <div
                    className="h-14 w-full border-b border-[rgba(148,163,204,0.14)]"
                    style={{ backgroundColor: item.hex }}
                  />
                  <div className="p-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono-tech text-xs font-semibold text-[#F4F6FC]">
                        {item.hex}
                      </span>
                      {copiedToken === item.token ? (
                        <Check className="h-3.5 w-3.5 text-[#35C98A]" />
                      ) : (
                        <Copy className="h-3.5 w-3.5 text-[#63708A] group-hover:text-[#F4F6FC]" />
                      )}
                    </div>
                    <p className="font-mono-tech mt-0.5 truncate text-[10px] text-[#7867FF]">
                      {item.token}
                    </p>
                    <p className="mt-1 text-[11px] text-[#8D9AB2]">{item.role}</p>
                  </div>
                </button>
              ))}
            </div>
          </section>

          {/* Glass Surfaces & Typography */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <DataCard
              title="Glass Elevation Hierarchy"
              subtitle="Calibrated over atmospheric spatial luminance"
              accent="primary"
              className="lg:col-span-7"
            >
              <div className="relative overflow-hidden rounded-[var(--radius-md)] bg-[#080B14] p-5 border border-[rgba(148,163,204,0.14)]">
                <div
                  className="pointer-events-none absolute -left-8 -top-8 h-36 w-36 rounded-full bg-[#7867FF]/30 blur-3xl"
                  aria-hidden="true"
                />
                <div
                  className="pointer-events-none absolute -bottom-8 -right-8 h-36 w-36 rounded-full bg-[#25D9E8]/25 blur-3xl"
                  aria-hidden="true"
                />
                <div className="relative grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div className="glass-panel rounded-[var(--radius-md)] p-3.5">
                    <Badge variant="outline">Tier 1</Badge>
                    <p className="font-mono-tech mt-2 text-xs font-semibold text-[#F4F6FC]">
                      .glass-panel
                    </p>
                    <p className="mt-1 text-[11px] text-[#8D9AB2]">
                      Sidebar, TopBar, floating 3D HUD toolbars.
                    </p>
                  </div>
                  <div className="glass-card rounded-[var(--radius-md)] p-3.5">
                    <Badge variant="primary">Tier 2</Badge>
                    <p className="font-mono-tech mt-2 text-xs font-semibold text-[#F4F6FC]">
                      .glass-card
                    </p>
                    <p className="mt-1 text-[11px] text-[#8D9AB2]">
                      Data cards, inspectors, spatial widgets.
                    </p>
                  </div>
                  <div className="glass-overlay rounded-[var(--radius-md)] p-3.5">
                    <Badge variant="cyan">Tier 3</Badge>
                    <p className="font-mono-tech mt-2 text-xs font-semibold text-[#F4F6FC]">
                      .glass-overlay
                    </p>
                    <p className="mt-1 text-[11px] text-[#8D9AB2]">
                      Modals, command palette, tooltips, menus.
                    </p>
                  </div>
                </div>
              </div>
            </DataCard>

            <DataCard
              title="Typography & Tabular Numerals"
              subtitle="Plus Jakarta Sans + JetBrains Mono"
              accent="cyan"
              className="lg:col-span-5"
            >
              <div className="space-y-3">
                <div>
                  <span className="font-mono-tech text-[10px] text-[#63708A]">DISPLAY / 700</span>
                  <p className="text-2xl font-bold tracking-tight text-[#F4F6FC]">
                    Spatial Intelligence
                  </p>
                </div>
                <div>
                  <span className="font-mono-tech text-[10px] text-[#63708A]">HEADING / 600</span>
                  <p className="text-base font-semibold text-[#F4F6FC]">
                    Enterprise Resource Architecture
                  </p>
                </div>
                <div>
                  <span className="font-mono-tech text-[10px] text-[#63708A]">BODY / 400</span>
                  <p className="text-xs leading-relaxed text-[#8D9AB2]">
                    High-contrast ink balance designed for extended analytical workflows across dark
                    WebGL workspaces.
                  </p>
                </div>
                <div className="rounded-[var(--radius-sm)] border border-[rgba(148,163,204,0.14)] bg-[#0A0F1D]/80 px-3 py-2 font-mono-tech text-xs text-[#25D9E8]">
                  POS(14.20, 0.00, -8.45) • 60 FPS • 14 DRAWS
                </div>
              </div>
            </DataCard>
          </div>

          {/* 12-Column Responsive Grid Visualizer */}
          <DataCard
            title="12-Column Spatial Grid System"
            subtitle="4px base spacing scale • Responsive gutter cadence"
            accent="none"
          >
            <div className="grid grid-cols-4 gap-2 sm:grid-cols-6 lg:grid-cols-12">
              {Array.from({ length: 12 }, (_, idx) => (
                <div
                  key={idx}
                  className="font-mono-tech flex h-10 items-center justify-center rounded-[var(--radius-sm)] border border-[#7867FF]/25 bg-[#7867FF]/10 text-[11px] text-[#BFB6FF]"
                >
                  {String(idx + 1).padStart(2, '0')}
                </div>
              ))}
            </div>
          </DataCard>
        </div>
      )}

      {activeTab === 'controls' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Buttons & Tooltips */}
          <DataCard
            title="Buttons, Dropdowns & Tooltips"
            subtitle="All variants, sizes, and active loading states"
            accent="primary"
            className="lg:col-span-6"
          >
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2.5">
                <Button variant="primary">Primary Action</Button>
                <Button variant="cyan">Cyan Telemetry</Button>
                <Button variant="secondary">Secondary</Button>
                <Button variant="outline">Outline</Button>
                <Button variant="ghost">Ghost</Button>
                <Button variant="danger">Danger</Button>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 border-t border-[rgba(148,163,204,0.12)] pt-4">
                <Button
                  variant="primary"
                  size="sm"
                  loading={loadingBtn}
                  onClick={() => {
                    setLoadingBtn(true);
                    window.setTimeout(() => {
                      setLoadingBtn(false);
                      pushToast({
                        title: 'Async Action Verified',
                        description: 'Button loading spinner & aria-busy lock completed cleanly.',
                        severity: 'SUCCESS',
                        category: 'DESIGN',
                      });
                    }, 900);
                  }}
                >
                  Test Loading State
                </Button>

                <Tooltip content="Enterprise glass tooltip with shortcut" shortcut="⌘K">
                  <Button variant="outline" size="sm">
                    Hover for Tooltip
                  </Button>
                </Tooltip>

                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="secondary" size="sm">
                      <MoreHorizontal className="h-4 w-4" />
                      Dropdown Menu
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="start">
                    <DropdownMenuLabel>Quick Actions</DropdownMenuLabel>
                    <DropdownMenuItem
                      onSelect={() =>
                        pushToast({
                          title: 'Dropdown Command Executed',
                          severity: 'INFO',
                          category: 'DESIGN',
                        })
                      }
                    >
                      <Sparkles className="h-3.5 w-3.5 text-[#7867FF]" />
                      Run Spatial Calibration
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onSelect={() =>
                        pushToast({
                          title: 'Warning Toast Preview',
                          description: 'Demonstrates high-utilization amber alert tone.',
                          severity: 'WARNING',
                          category: 'DESIGN',
                        })
                      }
                    >
                      <AlertTriangle className="h-3.5 w-3.5 text-[#FFB84D]" />
                      Dispatch Warning Toast
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      destructive
                      onSelect={() =>
                        pushToast({
                          title: 'Critical Alert Preview',
                          description: 'Demonstrates destructive / conflict crimson alert tone.',
                          severity: 'CRITICAL',
                          category: 'DESIGN',
                        })
                      }
                    >
                      <ShieldAlert className="h-3.5 w-3.5" />
                      Dispatch Critical Toast
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>

              <div className="flex flex-wrap items-center gap-2 border-t border-[rgba(148,163,204,0.12)] pt-4">
                <Badge variant="default">Default</Badge>
                <Badge variant="primary" dot>
                  Primary
                </Badge>
                <Badge variant="cyan" dot>
                  Cyan
                </Badge>
                <Badge variant="success" dot>
                  Success
                </Badge>
                <Badge variant="warning" dot>
                  Warning
                </Badge>
                <Badge variant="danger" dot>
                  Critical
                </Badge>
              </div>
            </div>
          </DataCard>

          {/* Inputs & Select */}
          <DataCard
            title="Inputs, Select & Navigation Primitives"
            subtitle="Accessible labels, password reveal, clearable search & validation"
            accent="cyan"
            className="lg:col-span-6"
          >
            <div className="space-y-4">
              <Input
                label="Clearable Search Field"
                placeholder="Type to verify clear button…"
                value={searchValue}
                onChange={(e) => setSearchValue(e.target.value)}
                leadingIcon={<Search className="h-4 w-4" />}
                clearable
                onClear={() => setSearchValue('')}
              />

              <form
                onSubmit={(e) => e.preventDefault()}
                className="grid grid-cols-1 gap-3 sm:grid-cols-2"
              >
                <Input
                  label="Password Input"
                  type="password"
                  autoComplete="new-password"
                  defaultValue="StafforaSpatial2026"
                  hint="Toggle visibility icon"
                />
                <Input
                  label="Validation Error State"
                  defaultValue="invalid@domain"
                  error="Must match enterprise domain format."
                />
              </form>

              <Select
                label="Glass Surface Preset"
                value={selectValue}
                onValueChange={setSelectValue}
                options={[
                  { value: 'glass-panel', label: 'Glass Panel (16px blur)', description: 'Shell bars & HUD controls' },
                  { value: 'glass-card', label: 'Glass Card (14px blur)', description: 'Primary operational containers' },
                  { value: 'glass-overlay', label: 'Glass Overlay (22px blur)', description: 'Modals & command palette' },
                ]}
              />

              <Textarea
                label="Structured Notes Input"
                placeholder="Enter architectural annotation…"
                hint="Supports accessible keyboard focus ring & auto-border feedback."
              />

              <div className="rounded-[var(--radius-sm)] border border-[rgba(148,163,204,0.14)] bg-[#0A0F1D]/80 px-3 py-2.5">
                <Breadcrumb
                  items={[
                    { label: 'Staffora Spatial', to: '/spatial-foundation' },
                    { label: 'Design System' },
                    { label: 'Controls & Primitives' },
                  ]}
                />
              </div>
            </div>
          </DataCard>
        </div>
      )}

      {activeTab === 'states' && (
        <div className="space-y-5">
          {/* Structural Data Cards */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <DataCard
              title="Surface Elevation"
              subtitle="Interactive Hover Card"
              value="3 Tiers"
              accent="primary"
              interactive
              badge={<Badge variant="primary">Verified</Badge>}
              icon={<Layers className="h-4 w-4" />}
              footer="glass-panel, glass-card, and glass-overlay calibrated for WebGL overlays."
            />
            <DataCard
              title="Loading Telemetry"
              subtitle="Progress & Orbital States"
              accent="cyan"
              icon={<Terminal className="h-4 w-4 text-[#25D9E8]" />}
            >
              <div className="space-y-3">
                <ProgressBar label="Shader Pipeline" value={100} tone="success" />
                <ProgressBar label="Adaptive LOD Scale" value={74} tone="cyan" />
                <div className="flex items-center gap-3 pt-1">
                  <Skeleton className="h-8 w-8 rounded-full shrink-0" />
                  <div className="flex-1 space-y-1.5">
                    <Skeleton className="h-3 w-3/4" />
                    <Skeleton className="h-2.5 w-1/2" />
                  </div>
                </div>
              </div>
            </DataCard>
            <DataCard
              title="Orbital Loader"
              subtitle="Suspense Fallback Component"
              accent="success"
              className="flex flex-col justify-between"
            >
              <div className="flex items-center justify-center py-4">
                <OrbitalSpinner size="md" label="Initializing Spatial Context…" />
              </div>
            </DataCard>
          </div>

          {/* Empty & Error States */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <EmptyState
              title="Reusable Empty State Pattern"
              description="Used across directories, filtered tables, and unpopulated enterprise views with clear hierarchy and primary recovery CTA."
              action={
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() =>
                    pushToast({
                      title: 'Empty State Action Triggered',
                      severity: 'INFO',
                      category: 'DESIGN',
                    })
                  }
                >
                  Run Primary Action
                </Button>
              }
            />

            {simulatedError ? (
              <ErrorState
                title="Simulated Connection Fault"
                description="Demonstrates the enterprise ErrorState component with diagnostic error code and working recovery handler."
                code="ERR_SIMULATED_DEMO"
                retryLabel="Recover Component"
                onRetry={() => {
                  setSimulatedError(false);
                  pushToast({
                    title: 'Recovered From Error State',
                    severity: 'SUCCESS',
                    category: 'DESIGN',
                  });
                }}
              />
            ) : (
              <DataCard
                title="Error State Verification"
                subtitle="Resilient error UI & retry contract"
                accent="danger"
                className="flex flex-col justify-between"
              >
                <p className="text-xs leading-relaxed text-[#8D9AB2]">
                  Click below to swap this container into the production <code>ErrorState</code>{' '}
                  component and test its accessible alert role and recovery handler.
                </p>
                <div className="mt-5">
                  <Button variant="danger" size="sm" onClick={() => setSimulatedError(true)}>
                    Simulate Error State
                  </Button>
                </div>
              </DataCard>
            )}
          </div>
        </div>
      )}

      <Modal
        open={demoModalOpen}
        onOpenChange={setDemoModalOpen}
        title="Enterprise Glass Dialog"
        description="Built on Radix Dialog with focus trapping, Escape dismissal, and Motion spring transitions."
        footer={
          <>
            <Button variant="ghost" size="sm" onClick={() => setDemoModalOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={() => {
                setDemoModalOpen(false);
                pushToast({
                  title: 'Modal Confirmed',
                  description: 'Dialog closed cleanly with focus restored to trigger.',
                  severity: 'SUCCESS',
                  category: 'DESIGN',
                });
              }}
            >
              Confirm Action
            </Button>
          </>
        }
      >
        <p className="text-xs leading-relaxed text-[#CBD5E8]">
          All enterprise dialogs automatically collapse spring motion to instant transitions when
          Reduced Motion is active, maintaining full keyboard navigation and WCAG contrast.
        </p>
      </Modal>
    </PageTransition>
  );
}
