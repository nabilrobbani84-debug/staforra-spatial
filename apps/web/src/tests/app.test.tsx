import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { describe, expect, it } from 'vitest';
import { DEFAULT_WORKFORCE_THRESHOLDS } from '@staffora/shared';
import {
  buildDigitalTwinModel,
  useDigitalTwinStore,
} from '@/features/digital-twin';
import {
  classifyAvailabilityStatus,
  classifyWorkloadVisualState,
  hydrateEmployees,
} from '@/services/workforce/workforceClassifier';
import { workforceRepository } from '@/services/workforce/workforceService';
import { LoginPage } from '@/pages/LoginPage';
import { useAuthStore } from '@/stores/authStore';

describe('STAFORRA SPATIAL Frontend Unit & Component Suite', () => {
  it('classifies workload visual states and availability bands accurately', () => {
    expect(classifyWorkloadVisualState(30, DEFAULT_WORKFORCE_THRESHOLDS)).toBe('AVAILABLE');
    expect(classifyWorkloadVisualState(65, DEFAULT_WORKFORCE_THRESHOLDS)).toBe('SUFFICIENT');
    expect(classifyWorkloadVisualState(85, DEFAULT_WORKFORCE_THRESHOLDS)).toBe('ALLOCATED');
    expect(classifyWorkloadVisualState(95, DEFAULT_WORKFORCE_THRESHOLDS)).toBe('NEARING_CAPACITY');
    expect(classifyWorkloadVisualState(115, DEFAULT_WORKFORCE_THRESHOLDS)).toBe('OVERALLOCATED');

    expect(classifyAvailabilityStatus(true, 100, 0)).toBe('ON_LEAVE');
    expect(classifyAvailabilityStatus(false, 0, 110)).toBe('UNAVAILABLE');
    expect(classifyAvailabilityStatus(false, 60, 40)).toBe('AVAILABLE');
  });

  it('enforces RBAC permission helpers on auth store state', () => {
    useAuthStore.setState({
      user: {
        id: 'u1',
        email: 'pm@staffora.io',
        fullName: 'Lucas Meyer',
        status: 'ACTIVE',
        roles: ['PROJECT_MANAGER'],
        permissions: ['projects:read', 'projects:write', 'staffing:create'],
        employeeId: null,
        departmentId: null,
        preferences: {},
      },
      accessToken: 'test-token',
      initialized: true,
    });

    expect(useAuthStore.getState().hasPermission('projects:write')).toBe(true);
    expect(useAuthStore.getState().hasPermission('users:manage')).toBe(false);
    expect(useAuthStore.getState().hasRole('PROJECT_MANAGER')).toBe(true);
    expect(useAuthStore.getState().hasRole('SUPER_ADMIN')).toBe(false);
  });

  it('maps live workforce records onto the 3-floor architectural digital twin accurately', () => {
    const snap = workforceRepository.fetchSnapshot('STANDARD');
    const hydrated = hydrateEmployees(
      snap.employees,
      snap.allocations,
      snap.projects,
      DEFAULT_WORKFORCE_THRESHOLDS,
    );

    const model = buildDigitalTwinModel({
      departments: snap.departments,
      teams: snap.teams,
      projects: snap.projects,
      employees: hydrated,
      allocations: snap.allocations,
    });

    expect(model.zones.length).toBe(10);
    expect(model.heatmaps.length).toBe(3);
    expect(model.paths.length).toBeGreaterThanOrEqual(4);
    expect(model.avatars.length).toBeGreaterThan(0);
    expect(model.avatars.length).toBeLessThanOrEqual(48);

    // Every floor 0, 1, 2 has mapped architectural zones
    expect(model.zones.some((z) => z.floor === 0)).toBe(true);
    expect(model.zones.some((z) => z.floor === 1)).toBe(true);
    expect(model.zones.some((z) => z.floor === 2)).toBe(true);

    // KPI counts stay mathematically consistent with placed occupants
    expect(model.kpis.visibleOccupants).toBe(model.avatars.length);
    expect(model.kpis.totalEmployees).toBe(hydrated.length);
  });

  it('manages digital twin explode, floor isolation, layer toggles, and reset state cleanly', () => {
    const store = useDigitalTwinStore.getState();
    store.resetViewport();

    store.setExplodeFactor(1.4);
    expect(useDigitalTwinStore.getState().explodeFactor).toBe(1);

    store.setActiveFloor(1);
    expect(useDigitalTwinStore.getState().activeFloor).toBe(1);

    const prevHeatmap = useDigitalTwinStore.getState().layers.heatmap;
    store.toggleLayer('heatmap');
    expect(useDigitalTwinStore.getState().layers.heatmap).toBe(!prevHeatmap);

    store.selectEntity({ type: 'ZONE', id: 'ZN-COLLAB' }, true);
    expect(useDigitalTwinStore.getState().selected?.id).toBe('ZN-COLLAB');

    const reserved = store.toggleReserveZone('ZN-VERIFIED');
    expect(reserved).toBe(true);
    expect(useDigitalTwinStore.getState().reservedZoneIds).toContain('ZN-VERIFIED');

    store.resetViewport();
    expect(useDigitalTwinStore.getState().activeFloor).toBe('ALL');
    expect(useDigitalTwinStore.getState().explodeFactor).toBe(0);
    expect(useDigitalTwinStore.getState().selected).toBeNull();
  });

  it('renders LoginPage with unified Staforra Spatial branding and validates password', async () => {
    render(
      <MemoryRouter>
        <LoginPage />
      </MemoryRouter>,
    );

    expect(screen.getByText(/Sign in to Staforra Spatial/i)).toBeInTheDocument();
    expect(screen.getByText(/Super Admin/i)).toBeInTheDocument();

    const submitBtn = screen.getByRole('button', { name: /Sign In to Command Center/i });
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(screen.getByText(/Password must be at least 6 characters/i)).toBeInTheDocument();
    });
  });
});
