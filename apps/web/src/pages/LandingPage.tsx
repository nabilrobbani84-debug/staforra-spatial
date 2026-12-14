import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  Bot,
  CalendarClock,
  CheckCircle2,
  Cpu,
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
import { useBlenderAssetManifest } from '@/features/spatial/assets/assetManifest';
import { useReducedMotionPreference } from '@/lib/motion/useReducedMotionPreference';
import { useAuthStore } from '@/stores/authStore';

gsap.registerPlugin(ScrollTrigger);

const LazyLandingHeroScene = lazy(async () => {
  const mod = await import('@/features/spatial/components3d/LandingHeroScene');
  return { default: mod.LandingHeroScene };
});

export function LandingPage() {
  const user = useAuthStore((s) => s.user);
  const reducedMotion = useReducedMotionPreference();
  const manifest = useBlenderAssetManifest();
  const rootRef = useRef<HTMLDivElement>(null);
  const heroTriggerRef = useRef<HTMLElement>(null);
  const [scrollProgress, setScrollProgress] = useState(0);

  useEffect(() => {
    if (reducedMotion || !rootRef.current) return;

    const ctx = gsap.context(() => {
      gsap.from('.hero-reveal', {
        y: 28,
        opacity: 0,
        duration: 0.85,
        stagger: 0.1,
        ease: 'power3.out',
      });

      if (heroTriggerRef.current) {
        ScrollTrigger.create({
          trigger: heroTriggerRef.current,
          start: 'top top',
          end: 'bottom top',
          scrub: true,
          onUpdate: (self) => setScrollProgress(self.progress),
        });
      }

      gsap.utils.toArray<HTMLElement>('.landing-section-reveal').forEach((sec) => {
        gsap.from(sec, {
          y: 34,
          opacity: 0,
          duration: 0.72,
          ease: 'power2.out',
          scrollTrigger: {
            trigger: sec,
            start: 'top 84%',
            once: true,
          },
        });
      });
    }, rootRef);

    return () => ctx.revert();
  }, [reducedMotion]);

  return (
    <div ref={rootRef} className="min-h-screen bg-[#080C15] text-[#F4F7FC] spatial-grid-backdrop">
      {/* Apple-Minimalist Precision Top Navigation */}
      <header className="glass-panel sticky top-0 z-40 border-x-0 border-t-0">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#8B7CFF] to-[#4ADFFF] text-[#080C15] shadow-[0_0_24px_rgba(74,223,255,0.3)]">
              <Layers className="h-5 w-5 stroke-[2.2]" />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="text-sm font-extrabold tracking-[0.08em]">STAFORRA</span>
                <span className="font-mono-tech text-[10px] font-semibold tracking-[0.16em] text-[#4ADFFF]">
                  SPATIAL
                </span>
              </div>
              <p className="hidden sm:block text-[10px] text-[#94A3B8]">
                3D Workforce Intelligence Platform
              </p>
            </div>
          </Link>

          <nav className="hidden lg:flex items-center gap-6 text-xs font-medium text-[#94A3B8]">
            <a href="#platform" className="hover:text-[#F4F7FC] transition-colors">
              Platform
            </a>
            <a href="#spatial-3d" className="hover:text-[#F4F7FC] transition-colors">
              3D Universe
            </a>
            <a href="#intelligence" className="hover:text-[#F4F7FC] transition-colors">
              Intelligence
            </a>
            <a href="#governance" className="hover:text-[#F4F7FC] transition-colors">
              Allocation &amp; Conflicts
            </a>
            <a href="#analytics" className="hover:text-[#F4F7FC] transition-colors">
              Analytics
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
                    Explore Workforce
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Button>
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* SECTION 1 — CINEMATIC HERO WITH INTERACTIVE 3D HEADQUARTERS MINIATURE */}
      <section
        ref={heroTriggerRef}
        className="relative mx-auto max-w-7xl px-4 pt-8 pb-16 sm:px-6 lg:pt-12 lg:pb-24"
      >
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-6 space-y-6">
            <div className="hero-reveal flex flex-wrap items-center gap-2">
              <Badge variant="cyan" dot>
                Spatial Enterprise OS
              </Badge>
              <Badge variant="outline">
                {manifest.exported ? 'Blender GLB PBR Assets Active' : 'Blender-Ready PBR Spatial Engine'}
              </Badge>
            </div>

            <h1 className="hero-reveal text-4xl font-extrabold tracking-[-0.03em] sm:text-5xl lg:text-[58px] leading-[1.03]">
              INTELLIGENCE{' '}
              <span className="bg-gradient-to-r from-[#4ADFFF] via-[#A99BFF] to-[#32D6A1] bg-clip-text text-transparent">
                BEYOND WORKFORCE.
              </span>
            </h1>

            <p className="hero-reveal text-sm sm:text-base text-[#94A3B8] leading-relaxed max-w-xl">
              An intelligent spatial workforce platform that transforms how enterprises visualize,
              allocate, and optimize human resources.
            </p>

            <div className="hero-reveal flex flex-wrap items-center gap-3 pt-1">
              <Link to={user ? '/universe' : '/login'}>
                <Button variant="primary" size="lg">
                  <Globe className="h-4 w-4" />
                  Explore Workforce
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
              <a href="#platform">
                <Button variant="secondary" size="lg">
                  Discover Platform
                </Button>
              </a>
            </div>

            <div className="hero-reveal grid grid-cols-3 gap-3 pt-2 max-w-lg">
              {[
                { value: '60 FPS', label: 'Hybrid PBR + Instanced 3D' },
                { value: '6-Point', label: 'Backend Allocation Guard' },
                { value: 'Real-Time', label: 'PostgreSQL + Socket.IO' },
              ].map((s) => (
                <div
                  key={s.label}
                  className="rounded-xl border border-white/[0.09] bg-white/[0.035] px-3.5 py-3"
                >
                  <p className="font-mono-tech text-sm sm:text-base font-bold text-[#4ADFFF]">
                    {s.value}
                  </p>
                  <p className="mt-0.5 text-[11px] text-[#94A3B8] leading-snug">{s.label}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Interactive 3D Miniature Corporate Headquarters Environment */}
          <div className="hero-reveal lg:col-span-6">
            <div className="relative h-[400px] sm:h-[500px] rounded-[24px] overflow-hidden border border-white/[0.11] bg-[#080C15] shadow-[0_32px_96px_rgba(0,0,0,0.72),0_0_48px_rgba(74,223,255,0.08)]">
              <Suspense
                fallback={
                  <div className="flex h-full w-full items-center justify-center bg-[#080C15]">
                    <OrbitalSpinner label="Initializing Futuristic Corporate HQ…" />
                  </div>
                }
              >
                <LazyLandingHeroScene
                  scrollProgress={scrollProgress}
                  reducedMotion={reducedMotion}
                />
              </Suspense>

              <div className="pointer-events-none absolute top-3.5 left-3.5 flex flex-wrap items-center gap-2">
                <span className="glass-panel rounded-full px-3 py-1 font-mono-tech text-[10px] text-[#4ADFFF]">
                  LIVE 3D HQ • CLICK HOTSPOTS • SCROLL TO ORBIT
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 2 — PLATFORM INTRODUCTION */}
      <section
        id="platform"
        className="landing-section-reveal mx-auto max-w-7xl px-4 py-16 sm:px-6 border-t border-white/[0.08]"
      >
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 items-end">
          <div className="lg:col-span-7 space-y-3">
            <Badge variant="primary">
              <Sparkles className="h-3 w-3" />
              Platform Introduction
            </Badge>
            <h2 className="text-2xl sm:text-4xl font-bold tracking-tight">
              From Static Spreadsheets to a Spatial Command Center.
            </h2>
          </div>
          <div className="lg:col-span-5">
            <p className="text-sm text-[#94A3B8] leading-relaxed">
              Every department deck, executive avatar, capacity ring, and glowing project conduit is
              driven directly by live PostgreSQL transactions and ACID-safe resource rules—combining
              Blender-grade PBR aesthetics with operational clarity.
            </p>
          </div>
        </div>
      </section>

      {/* SECTION 3 — 3D WORKFORCE VISUALIZATION */}
      <section
        id="spatial-3d"
        className="landing-section-reveal mx-auto max-w-7xl px-4 py-14 sm:px-6 border-t border-white/[0.08]"
      >
        <div className="glass-card rounded-[24px] p-6 sm:p-8 grid grid-cols-1 gap-8 lg:grid-cols-12 items-center">
          <div className="lg:col-span-6 space-y-4">
            <Badge variant="cyan" dot>
              3D Workforce Visualization
            </Badge>
            <h3 className="text-2xl sm:text-3xl font-bold">
              Articulated Avatars, Architectural Decks &amp; Studio PBR Lighting
            </h3>
            <p className="text-xs sm:text-sm text-[#94A3B8] leading-relaxed">
              Explore every employee as a full-body 3D executive avatar standing inside brushed
              aluminum and dark titanium department zones. Click any avatar for smooth GSAP camera
              focus, inspect verified skills, and toggle Table or 2D Fallback modes anytime.
            </p>
            <div className="grid grid-cols-2 gap-3 pt-1 text-xs">
              {[
                'Blender 4.x Python Asset Pipeline',
                'AnimationMixer (Idle / Working / Walk)',
                'Studio Lightformer PBR Reflections',
                'Hybrid LOD (Up to 1,200+ Nodes)',
              ].map((feat) => (
                <div key={feat} className="flex items-center gap-2 text-[#CBD5E8]">
                  <CheckCircle2 className="h-4 w-4 text-[#32D6A1] shrink-0" />
                  <span>{feat}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-6 grid grid-cols-2 gap-3">
            {[
              { title: 'Headquarters Spire', desc: 'Smoked glass atrium & exoskeleton ribs', accent: '#8B7CFF' },
              { title: 'Department Decks', desc: 'Chamfered titanium platforms with live load', accent: '#4ADFFF' },
              { title: 'Executive Avatars', desc: 'Rigged humanoids with 5 animation clips', accent: '#32D6A1' },
              { title: 'Energy Conduits', desc: 'Animated light-pulse allocation splines', accent: '#FFBF69' },
            ].map((item) => (
              <div
                key={item.title}
                className="rounded-2xl border border-white/[0.09] bg-[#0D1422]/90 p-4 space-y-1.5"
              >
                <span
                  className="inline-block h-2 w-2 rounded-full"
                  style={{ backgroundColor: item.accent, boxShadow: `0 0 10px ${item.accent}` }}
                />
                <p className="text-xs font-bold text-[#F4F7FC]">{item.title}</p>
                <p className="text-[11px] text-[#94A3B8] leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* SECTIONS 4, 5 & 6 — RESOURCE INTELLIGENCE, SKILL MAPPING & CAPACITY MANAGEMENT */}
      <section
        id="intelligence"
        className="landing-section-reveal mx-auto max-w-7xl px-4 py-14 sm:px-6 border-t border-white/[0.08]"
      >
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          {/* 4. Resource Intelligence */}
          <div className="glass-card rounded-2xl p-6 space-y-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#4ADFFF]/14 text-[#4ADFFF]">
              <Cpu className="h-5 w-5" />
            </div>
            <p className="font-mono-tech text-[10px] uppercase tracking-widest text-[#4ADFFF]">
              04 • Resource Intelligence
            </p>
            <h3 className="text-lg font-bold">Unified Organizational Telemetry</h3>
            <p className="text-xs text-[#94A3B8] leading-relaxed">
              Live executive overview correlating total headcount, active projects, department
              utilization, pending staffing approvals, and grounded AI workforce insights.
            </p>
          </div>

          {/* 5. Skill Mapping */}
          <div className="glass-card rounded-2xl p-6 space-y-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#8B7CFF]/14 text-[#8B7CFF]">
              <Target className="h-5 w-5" />
            </div>
            <p className="font-mono-tech text-[10px] uppercase tracking-widest text-[#8B7CFF]">
              05 • Skill Mapping
            </p>
            <h3 className="text-lg font-bold">L1–L5 Proficiency Heatmaps &amp; Gap Analysis</h3>
            <p className="text-xs text-[#94A3B8] leading-relaxed">
              Map employee competencies from Beginner to Expert, verify capabilities via Department
              Managers, and spot supply-vs-demand skill deficits before project kickoff.
            </p>
          </div>

          {/* 6. Capacity Management */}
          <div className="glass-card rounded-2xl p-6 space-y-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#32D6A1]/14 text-[#32D6A1]">
              <Gauge className="h-5 w-5" />
            </div>
            <p className="font-mono-tech text-[10px] uppercase tracking-widest text-[#32D6A1]">
              06 • Capacity Management
            </p>
            <h3 className="text-lg font-bold">Schedule, Leave &amp; Holiday-Aware Headroom</h3>
            <p className="text-xs text-[#94A3B8] leading-relaxed">
              Calculates exact weekly and monthly remaining capacity using individual work
              schedules, approved leaves, regional holidays, and overlapping allocation windows.
            </p>
          </div>
        </div>
      </section>

      {/* SECTIONS 7 & 8 — PROJECT ALLOCATION & CONFLICT DETECTION */}
      <section
        id="governance"
        className="landing-section-reveal mx-auto max-w-7xl px-4 py-14 sm:px-6 border-t border-white/[0.08]"
      >
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          {/* 7. Project Allocation */}
          <div className="glass-card rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <Badge variant="primary">07 • Project Allocation</Badge>
              <FolderKanban className="h-5 w-5 text-[#8B7CFF]" />
            </div>
            <h3 className="text-xl font-bold">6-Point Pre-Assignment Validation Engine</h3>
            <p className="text-xs text-[#94A3B8] leading-relaxed">
              Before saving any allocation or approving a staffing request, the backend validates
              active status, required skill, minimum proficiency, leave dates, remaining capacity,
              and double bookings inside an atomic PostgreSQL transaction.
            </p>
            <div className="grid grid-cols-2 gap-2 text-[11px] text-[#CBD5E8]">
              <span className="rounded-lg bg-[#0D1422] px-3 py-2 border border-white/[0.07]">
                Smart Candidate Fit Scoring
              </span>
              <span className="rounded-lg bg-[#0D1422] px-3 py-2 border border-white/[0.07]">
                Transactional Staffing Approvals
              </span>
            </div>
          </div>

          {/* 8. Conflict Detection */}
          <div className="glass-card rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <Badge variant="danger" dot>
                08 • Conflict Detection
              </Badge>
              <AlertTriangle className="h-5 w-5 text-[#FF647C]" />
            </div>
            <h3 className="text-xl font-bold">Proactive Overload &amp; Schedule Clash Resolution</h3>
            <p className="text-xs text-[#94A3B8] leading-relaxed">
              Surfaces overallocated engineers, leave clashes, double bookings, and mandatory skill
              mismatches in real time—complete with ranked replacement candidates and one-click
              transactional rebalancing.
            </p>
            <div className="grid grid-cols-2 gap-2 text-[11px] text-[#CBD5E8]">
              <span className="rounded-lg bg-[#0D1422] px-3 py-2 border border-white/[0.07]">
                Scale Down % or Swap Peer
              </span>
              <span className="rounded-lg bg-[#0D1422] px-3 py-2 border border-white/[0.07]">
                Immutable Audit Trail
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 9 — ANALYTICS PREVIEW */}
      <section
        id="analytics"
        className="landing-section-reveal mx-auto max-w-7xl px-4 py-14 sm:px-6 border-t border-white/[0.08]"
      >
        <div className="glass-card rounded-[24px] p-6 sm:p-8 grid grid-cols-1 gap-6 lg:grid-cols-12 items-center">
          <div className="lg:col-span-6 space-y-3">
            <Badge variant="cyan">09 • Analytics &amp; Grounded AI</Badge>
            <h3 className="text-2xl font-bold">8 Database Reports, CSV/PDF Export &amp; Live AI</h3>
            <p className="text-xs sm:text-sm text-[#94A3B8] leading-relaxed">
              Query natural-language questions against real PostgreSQL workforce telemetry, slice
              historical utilization curves, and export board-ready CSV and PDF snapshots with full
              6-role RBAC enforcement.
            </p>
          </div>
          <div className="lg:col-span-6 grid grid-cols-3 gap-3">
            {[
              { icon: BarChart3, label: '8 Live Reports', color: '#4ADFFF' },
              { icon: Bot, label: 'Grounded AI Intel', color: '#8B7CFF' },
              { icon: CalendarClock, label: 'Weekly Forecasts', color: '#32D6A1' },
            ].map((card) => {
              const Icon = card.icon;
              return (
                <div
                  key={card.label}
                  className="rounded-xl border border-white/[0.09] bg-[#0D1422]/90 p-4 text-center space-y-2"
                >
                  <Icon className="mx-auto h-5 w-5" style={{ color: card.color }} />
                  <p className="text-xs font-semibold text-[#F4F7FC]">{card.label}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* SECTION 10 — CALL TO ACTION */}
      <section className="landing-section-reveal mx-auto max-w-7xl px-4 py-16 sm:px-6 border-t border-white/[0.08]">
        <div className="glass-overlay rounded-[24px] p-8 sm:p-10 text-center space-y-5">
          <div className="flex justify-center">
            <Badge variant="success" dot>
              <ShieldCheck className="h-3 w-3" />
              Ready for Production Exploration • 6 RBAC Personas Seeded
            </Badge>
          </div>
          <h2 className="text-2xl sm:text-4xl font-bold tracking-tight">
            Step Inside Your Spatial Workforce Command Center.
          </h2>
          <p className="mx-auto max-w-xl text-xs sm:text-sm text-[#94A3B8]">
            Sign in as Super Admin, HR Admin, Resource Manager, Project Manager, Department Manager,
            or Employee to test real PostgreSQL workflows and interactive 3D intelligence.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <Link to={user ? '/universe' : '/login'}>
              <Button variant="primary" size="lg">
                <Users className="h-4 w-4" />
                {user ? 'Launch 3D Workforce Explorer' : 'Sign In & Explore Workforce'}
                <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
            <Link to={user ? '/dashboard' : '/login'}>
              <Button variant="secondary" size="lg">
                Executive Dashboard
              </Button>
            </Link>
          </div>
        </div>
      </section>

      <footer className="border-t border-white/[0.08] py-7 text-center text-xs text-[#64748B]">
        STAFORRA SPATIAL — Enterprise 3D Workforce Intelligence &amp; Spatial Digital Twin Platform
      </footer>
    </div>
  );
}
