import { useNavigate, useParams } from 'react-router';
import { ArrowLeft, Box, Database, Palette } from 'lucide-react';
import { Badge, Button, DataCard, EmptyState } from '@/components/ui';
import { NAV_ITEMS } from '@/config/navigation';
import { PageTransition } from '@/lib/motion/PageTransition';

export function ModuleBlueprintPage() {
  const { slug } = useParams();
  const navigate = useNavigate();

  const item = NAV_ITEMS.find((n) => n.path === `/modules/${slug}`);
  const Icon = item?.icon ?? Box;

  return (
    <PageTransition className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Badge variant="outline">Planned Roadmap Module • {item?.targetPhase ?? 'Upcoming'}</Badge>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-[#F4F6FC]">
            {item?.label ?? 'Enterprise Module'}
          </h1>
          <p className="mt-1 text-xs text-[#8D9AB2]">
            {item?.description ??
              'Scheduled in the phase-gated architecture roadmap after the Phase 1 foundation.'}
          </p>
        </div>
        <Button variant="secondary" size="sm" onClick={() => navigate('/spatial-foundation')}>
          <ArrowLeft className="h-3.5 w-3.5" />
          Return to 3D Engine
        </Button>
      </div>

      <EmptyState
        icon={<Icon className="h-6 w-6" />}
        title={`${item?.label ?? 'Module'} Backend & Domain Logic Begin in ${item?.targetPhase ?? 'Upcoming Phase'}`}
        description="Per Phase 1 execution boundaries, no placeholder business data or fake CRUD forms are rendered here. Once the NestJS + PostgreSQL persistence layer is wired in subsequent phases, this view connects directly to live canonical records."
        action={
          <>
            <Button variant="primary" size="sm" onClick={() => navigate('/spatial-foundation')}>
              <Box className="h-3.5 w-3.5" />
              Inspect 3D Foundation
            </Button>
            <Button variant="outline" size="sm" onClick={() => navigate('/design-system')}>
              <Palette className="h-3.5 w-3.5" />
              Inspect Design System
            </Button>
          </>
        }
      />

      {item?.plannedEntities && item.plannedEntities.length > 0 && (
        <DataCard
          title="Specified Canonical Database Entities"
          subtitle="Defined in docs/DATABASE_SCHEMA.md"
          accent="cyan"
          icon={<Database className="h-4 w-4 text-[#25D9E8]" />}
        >
          <div className="flex flex-wrap gap-2">
            {item.plannedEntities.map((entity) => (
              <Badge key={entity} variant="cyan">
                {entity}
              </Badge>
            ))}
          </div>
        </DataCard>
      )}
    </PageTransition>
  );
}
