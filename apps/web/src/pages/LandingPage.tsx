import { lazy, Suspense, useEffect, useMemo, useRef } from 'react';
import { Link } from 'react-router';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  Bot,
  CheckCircle2,
  FolderKanban,
  Gauge,
  Globe,
  Layers,
  ShieldCheck,
  Sparkles,
  Target,
  Users,
} from 'lucide-react';
import { Badge, Button, OrbitalSpinner } from '@/components/ui';
import { generateCalibrationDataset } from '@/features/spatial';
import { useReducedMotionPreference } from '@/lib/motion/useReducedMotionPreference';
import { useAuthStore } from '@/stores/authStore';

gsap.registerPlugin(ScrollTrigger);

const LazySpatialViewport = lazy(async () => {
  const mod = await import('@/features/spatial/components/SpatialViewport');
  return { default: mod.SpatialViewport };
});

const CAPABILITY_CARDS = [
  {
    icon: Globe,
    title: '3D Workforce Universe',
    color: '#43D9FF',
    desc: 'Navigate departments, teams, skills, and project connections in an interactive instanced Three.js digital twin.',
  },
  {
    icon: Target,
    title: 'Skill Intelligence Matrix',
    color: '#8B7CFF',
    desc: 'Interactive L1–L5 proficiency heatmaps, skill verification workflows, and live supply-vs-demand gap analysis.',
  },
  {
    icon: Gauge,
    title: 'True Capacity Engine',
    color: '#31D6A0',
    desc: 'Computes remaining capacity from real working schedules, approved leaves, holidays, and overlapping date ranges.',
  },
  {
    icon: AlertTriangle,
    title: 'Conflict Detection Engine',
    color: '#FF647C',
    desc: 'Backend validation catches double bookings, overallocations, leave clashes, and skill mismatches before commit.',
  },
  {
    icon: FolderKanban,
    title: 'Transactional Approvals',
    color: '#FFBE5C',
    desc: 'Multi-step staffing request reviews that atomically create assignments, update capacity, and emit live updates.',
  },
  {
    icon: Bot,
    title: 'Grounded AI Workforce Intel',
    color: '#43D9FF',
    desc: 'Natural language capacity, skill, and risk queries backed 100% by live PostgreSQL data with full citations.',
  },
] as const;

export function LandingPage() {
  const user = useAuthStore((s) => s.user);
  const reducedMotion = useReducedMotionPreference();
  const rootRef = useRef<HTMLDivElement>(null);
  const heroDataset = useMemo(() => generateCalibrationDataset(96), []);

  useEffect(() => {
    if (reducedMotion || !rootRef.current) return;
    const ctx = gsap.context(() => {
      gsap.from('.hero-stagger', {
        y: 26,
        opacity: 0,
        duration: 0.78,
        stagger: 0.1,
        ease: 'power3.out',
      });

      gsap.from('.feature-card-reveal', {
        y: 30,
        opacity: 0,
        duration: 0.65,
        stagger: 0.08,
        ease: 'power2.out',
        scrollTrigger: {
          trigger: '.features-grid-section',
          start: 'top 82%',
          once: true,
        },
      });
    }, rootRef);
    return () => ctx.revert();
  }, [reducedMotion]);

  return (
    <div ref={rootRef} className="min-h-screen bg-[#080D18] text-[#F4F7FC] spatial-grid-backdrop">
      {/* Top Glass Header */}
      <header className="glass-panel sticky top-0 z-40 border-x-0 border-t-0">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#8B7CFF] to-[#43D9FF] text-[#080D18] shadow-[0_0_22px_rgba(67,217,255,0.4)]">
              <Layers className="h-5 w-5 stroke-[2.2]" />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="text-sm font-extrabold tracking-[0.07em]">STAFFORA</span>
                <span className="font-mono-tech text-[10px] font-semibold tracking-[0.14em] text-[#43D9FF]">
                  SPATIAL
                </span>
              </div>
              <p className="hidden sm:block text-[10px] text-[#91A0B7]">
                3D Workforce Intelligence Platform
              </p>
            </div>
          </div>

          <nav className="hidden md:flex items-center gap-6 text-xs font-medium text-[#91A0B7]">
            <a href="#capabilities" className="hover:text-[#F4F7FC] transition-colors">
              Capabilities
            </a>
            <a href="#architecture" className="hover:text-[#F4F7FC] transition-colors">
              Architecture
            </a>
            <a href="#roles" className="hover:text-[#F4F7FC] transition-colors">
              RBAC Roles
            </a>
          </nav>

          <div className="flex items-center gap-2">
            {user ? (
              <Link to="/dashboard">
                <Button variant="primary" size="sm">
                  Open Command Center
                  <ArrowRight className="h-3.5 w-3.5" />
                </Button>
              </Link>
            ) : (
              <>
                <Link to="/login">
                  <Button variant="ghost" size="sm">
                    Sign In
                  </Button>
                </Link>
                <Link to="/login">
                  <Button variant="primary" size="sm">
                    Launch 3D Platform
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Button>
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Cinematic 3D Hero Section */}
      <section className="relative mx-auto max-w-7xl px-4 pt-10 pb-16 sm:px-6 lg:pt-14 lg:pb-24">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-6 space-y-6">
            <div className="hero-stagger flex flex-wrap items-center gap-2">
              <Badge variant="cyan" dot>
                Spatial Enterprise Command Center
              </Badge>
              <Badge variant="primary">Three.js + PostgreSQL + Socket.IO</Badge>
            </div>

            <h1 className="hero-stagger text-3xl font-extrabold tracking-tight sm:text-5xl lg:text-[52px] leading-[1.08]">
              Transform Workforce Tables into a{' '}
              <span className="bg-gradient-to-r from-[#43D9FF] via-[#8B7CFF] to-[#31D6A0] bg-clip-text text-transparent">
                Living 3D Organization
              </span>
            </h1>

            <p className="hero-stagger text-sm sm:text-base text-[#91A0B7] leading-relaxed max-w-xl">
              STAFFORA SPATIAL unifies interactive 3D spatial computing, real-time capacity
              calculation, backend conflict detection, multi-step staffing approvals, and grounded
              AI workforce analytics in one production platform.
            </p>

            <div className="hero-stagger flex flex-wrap items-center gap-3">
              <Link to={user ? '/universe' : '/login'}>
                <Button variant="primary" size="lg">
                  <Globe className="h-4 w-4" />
                  Explore 3D Workforce Universe
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
              <Link to={user ? '/dashboard' : '/login'}>
                <Button variant="secondary" size="lg">
                  <BarChart3 className="h-4 w-4 text-[#43D9FF]" />
                  Executive Dashboard
                </Button>
              </Link>
            </div>

            <div className="hero-stagger grid grid-cols-3 gap-3 pt-2 max-w-lg">
              {[
                { label: 'Core Modules', value: '12 Live' },
                { label: 'RBAC Roles', value: '6 Tiers' },
                { label: 'Spatial Engine', value: 'Instanced 3D' },
              ].map((stat) => (
                <div
                  key={stat.label}
                  className="glass-card rounded-xl px-3.5 py-2.5 border border-[rgba(148,163,204,0.14)]"
                >
                  <p className="font-mono-tech text-base font-bold text-[#43D9FF]">{stat.value}</p>
                  <p className="text-[11px] text-[#91A0B7]">{stat.label}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Interactive Live 3D Spatial Viewport */}
          <div className="hero-stagger lg:col-span-6">
            <div className="relative h-[380px] sm:h-[460px] rounded-2xl overflow-hidden border border-[#43D9FF]/25 shadow-[0_24px_80px_rgba(0,0,0,0.65),0_0_40px_rgba(67,217,255,0.12)]">
              <Suspense
                fallback={
                  <div className="flex h-full w-full items-center justify-center bg-[#080D18]">
                    <OrbitalSpinner label="Initializing Spatial 3D Scene…" />
                  </div>
                }
              >
                <LazySpatialViewport dataset={heroDataset} />
              </Suspense>
              <div className="pointer-events-none absolute top-3 left-3 flex items-center gap-2">
                <span className="glass-panel rounded-full px-3 py-1 text-[10px] font-mono-tech text-[#43D9FF]">
                  INTERACTIVE WEBGL • DRAG TO ORBIT
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Capabilities Grid */}
      <section
        id="capabilities"
        className="features-grid-section mx-auto max-w-7xl px-4 py-14 sm:px-6 border-t border-[rgba(148,163,204,0.12)]"
      >
        <div className="max-w-2xl space-y-2 mb-10">
          <Badge variant="primary">
            <Sparkles className="h-3 w-3" />
            12 Integrated Enterprise Modules
          </Badge>
          <h2 className="text-2xl sm:text-3xl font-bold">
            Built as a Full-Stack Workforce Operating System
          </h2>
          <p className="text-sm text-[#91A0B7]">
            Every indicator, heatmap, 3D node, and alert is computed from live PostgreSQL
            transactions—never static mockups.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {CAPABILITY_CARDS.map((card) => {
            const Icon = card.icon;
            return (
              <div
                key={card.title}
                className="feature-card-reveal glass-card rounded-2xl p-5 transition-all hover:border-[#43D9FF]/40 hover:-translate-y-0.5"
              >
                <div
                  className="flex h-10 w-10 items-center justify-center rounded-xl mb-4"
                  style={{ backgroundColor: `${card.color}1F`, color: card.color }}
                >
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="text-base font-bold text-[#F4F7FC]">{card.title}</h3>
                <p className="mt-2 text-xs leading-relaxed text-[#91A0B7]">{card.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Architecture & RBAC Highlight */}
      <section
        id="roles"
        className="mx-auto max-w-7xl px-4 py-14 sm:px-6 border-t border-[rgba(148,163,204,0.12)]"
      >
        <div
          id="architecture"
          className="glass-card rounded-2xl p-6 sm:p-8 grid grid-cols-1 gap-8 lg:grid-cols-12 items-center"
        >
          <div className="lg:col-span-7 space-y-4">
            <Badge variant="success" dot>
              Backend-Enforced Enterprise Security
            </Badge>
            <h2 className="text-2xl font-bold">6-Tier Role Governance & ACID Transactions</h2>
            <p className="text-xs sm:text-sm text-[#91A0B7] leading-relaxed">
              Authorization is enforced on every REST endpoint and Socket.IO channel across Super
              Admin, HR Admin, Resource Manager, Project Manager, Department Manager, and Employee
              roles—complete with immutable activity audit trails and Swagger OpenAPI documentation.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs text-[#CBD5E8]">
              {[
                '6-Point Pre-Assignment Validation Engine',
                'Transactional Staffing Approval to Allocation',
                'Real-Time Socket.IO Event Synchronization',
                'Interactive CSV & PDF Executive Reporting',
              ].map((item) => (
                <div key={item} className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-[#31D6A0] shrink-0" />
                  <span>{item}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-5 flex flex-col gap-3">
            <div className="rounded-xl border border-[rgba(148,163,204,0.16)] bg-[#101827]/90 p-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold">
                  <ShieldCheck className="h-4 w-4 text-[#8B7CFF]" />
                  Ready to Explore?
                </span>
                <Badge variant="cyan">Live PostgreSQL</Badge>
              </div>
              <p className="text-xs text-[#91A0B7]">
                Sign in with any of the 6 seeded RBAC accounts to experience the full platform.
              </p>
              <Link to={user ? '/dashboard' : '/login'} className="block pt-1">
                <Button variant="primary" className="w-full">
                  <Users className="h-4 w-4" />
                  {user ? 'Enter Command Center' : 'Sign In & Launch Workspace'}
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </section>

      <footer className="border-t border-[rgba(148,163,204,0.12)] py-6 text-center text-xs text-[#91A0B7]">
        STAFFORA SPATIAL — Enterprise 3D Workforce Intelligence & Resource Allocation Platform
      </footer>
    </div>
  );
}
