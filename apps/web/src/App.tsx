import { BrowserRouter, Navigate, Route, Routes } from 'react-router';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { TooltipProvider } from '@/components/ui';
import { AppShell } from '@/components/shell/AppShell';
import { ProtectedRoute } from '@/components/shell/ProtectedRoute';
import { AiAssistantPage } from '@/pages/AiAssistantPage';
import { AnalyticsPage } from '@/pages/AnalyticsPage';
import { CapacityPage } from '@/pages/CapacityPage';
import { ConflictsPage } from '@/pages/ConflictsPage';
import { DashboardPage } from '@/pages/DashboardPage';
import { DesignSystemPage } from '@/pages/DesignSystemPage';
import { EmployeeDetailPage } from '@/pages/EmployeeDetailPage';
import { EmployeesPage } from '@/pages/EmployeesPage';
import { LandingPage } from '@/pages/LandingPage';
import { LoginPage } from '@/pages/LoginPage';
import { MotionSystemPage } from '@/pages/MotionSystemPage';
import { NotificationsPage } from '@/pages/NotificationsPage';
import { ProjectDetailPage } from '@/pages/ProjectDetailPage';
import { ProjectsPage } from '@/pages/ProjectsPage';
import { RegisterPage } from '@/pages/RegisterPage';
import { SettingsPage } from '@/pages/SettingsPage';
import { SkillsPage } from '@/pages/SkillsPage';
import { SpatialFoundationPage } from '@/pages/SpatialFoundationPage';
import { StaffingPage } from '@/pages/StaffingPage';
import { WorkforceUniversePage } from '@/pages/WorkforceUniversePage';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 15_000,
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider delayDuration={180}>
        <BrowserRouter>
          <Routes>
            {/* Public Cinematic Landing & Real Auth Routes */}
            <Route path="/" element={<LandingPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />

            {/* Protected Enterprise Command Center */}
            <Route element={<ProtectedRoute />}>
              <Route element={<AppShell />}>
                <Route path="/dashboard" element={<DashboardPage />} />
                <Route path="/universe" element={<WorkforceUniversePage />} />
                <Route path="/employees" element={<EmployeesPage />} />
                <Route path="/employees/:id" element={<EmployeeDetailPage />} />
                <Route path="/skills" element={<SkillsPage />} />
                <Route path="/capacity" element={<CapacityPage />} />
                <Route path="/projects" element={<ProjectsPage />} />
                <Route path="/projects/:id" element={<ProjectDetailPage />} />
                <Route path="/conflicts" element={<ConflictsPage />} />
                <Route path="/staffing" element={<StaffingPage />} />
                <Route path="/ai-assistant" element={<AiAssistantPage />} />
                <Route path="/analytics" element={<AnalyticsPage />} />
                <Route path="/notifications" element={<NotificationsPage />} />
                <Route path="/settings" element={<SettingsPage />} />

                {/* Preserved Phase 1 Spatial & Design System Labs */}
                <Route path="/spatial-foundation" element={<SpatialFoundationPage />} />
                <Route path="/design-system" element={<DesignSystemPage />} />
                <Route path="/motion" element={<MotionSystemPage />} />
              </Route>
            </Route>

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
