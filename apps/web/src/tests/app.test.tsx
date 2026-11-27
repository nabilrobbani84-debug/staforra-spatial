import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { describe, expect, it } from 'vitest';
import { DEFAULT_WORKFORCE_THRESHOLDS } from '@staffora/shared';
import {
  classifyAvailabilityStatus,
  classifyWorkloadVisualState,
} from '@/services/workforce/workforceClassifier';
import { LoginPage } from '@/pages/LoginPage';
import { useAuthStore } from '@/stores/authStore';

describe('STAFFORA SPATIAL Frontend Unit & Component Suite', () => {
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

  it('renders LoginPage and validates password length before submitting', async () => {
    render(
      <MemoryRouter>
        <LoginPage />
      </MemoryRouter>,
    );

    expect(screen.getByText(/Sign in to Staffora Spatial/i)).toBeInTheDocument();
    expect(screen.getByText(/Super Admin/i)).toBeInTheDocument();

    const submitBtn = screen.getByRole('button', { name: /Sign In to Command Center/i });
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(screen.getByText(/Password must be at least 6 characters/i)).toBeInTheDocument();
    });
  });
});
