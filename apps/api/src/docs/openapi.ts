export const openApiSpec = {
  openapi: '3.0.3',
  info: {
    title: 'STAFFORA SPATIAL — 3D Workforce Intelligence API',
    version: '1.0.0',
    description:
      'Production REST + WebSocket API powering the STAFFORA SPATIAL 3D Workforce Intelligence & Resource Allocation Platform. Authenticated via JWT Bearer Access Tokens + HttpOnly Rotating Refresh Cookies with granular RBAC.',
  },
  servers: [{ url: 'http://localhost:4010', description: 'Local Development API' }],
  components: {
    securitySchemes: {
      bearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
      },
    },
  },
  security: [{ bearerAuth: [] }],
  paths: {
    '/api/health': { get: { tags: ['Health'], summary: 'Liveness probe', security: [], responses: { '200': { description: 'Healthy' } } } },
    '/api/health/ready': { get: { tags: ['Health'], summary: 'PostgreSQL readiness probe', security: [], responses: { '200': { description: 'Database connected' } } } },
    '/api/auth/login': { post: { tags: ['Authentication'], summary: 'Sign in with email & password', security: [], responses: { '200': { description: 'Access token + refresh cookie issued' } } } },
    '/api/auth/register': { post: { tags: ['Authentication'], summary: 'Register employee account', security: [], responses: { '201': { description: 'Account created' } } } },
    '/api/auth/refresh': { post: { tags: ['Authentication'], summary: 'Rotate refresh cookie & issue new JWT', security: [], responses: { '200': { description: 'Token rotated' } } } },
    '/api/auth/logout': { post: { tags: ['Authentication'], summary: 'Revoke refresh session', responses: { '200': { description: 'Logged out' } } } },
    '/api/auth/me': { get: { tags: ['Authentication'], summary: 'Hydrated current principal & RBAC permissions', responses: { '200': { description: 'Current user profile' } } } },
    '/api/workforce/overview': { get: { tags: ['Workforce'], summary: 'Executive KPIs, trends, alerts & activities', responses: { '200': { description: 'Overview snapshot' } } } },
    '/api/workforce/spatial': { get: { tags: ['Workforce'], summary: 'Unified 3D Spatial Universe snapshot', responses: { '200': { description: 'Spatial digital twin payload' } } } },
    '/api/workforce/capacity': { get: { tags: ['Workforce'], summary: 'Weekly & monthly capacity timeline across employees', responses: { '200': { description: 'Capacity timeline' } } } },
    '/api/workforce/utilization': { get: { tags: ['Workforce'], summary: 'Weekly utilization trend series', responses: { '200': { description: 'Utilization series' } } } },
    '/api/employees': {
      get: { tags: ['Employees'], summary: 'Paginated employee directory with filters', responses: { '200': { description: 'Employee list' } } },
      post: { tags: ['Employees'], summary: 'Create employee + initialize capacity ledger', responses: { '201': { description: 'Employee created' } } },
    },
    '/api/employees/{id}': {
      get: { tags: ['Employees'], summary: '360-degree employee profile & history', responses: { '200': { description: 'Employee detail' } } },
      patch: { tags: ['Employees'], summary: 'Update employee profile & recompute capacity', responses: { '200': { description: 'Employee updated' } } },
      delete: { tags: ['Employees'], summary: 'Soft-deactivate employee', responses: { '200': { description: 'Employee deactivated' } } },
    },
    '/api/departments': {
      get: { tags: ['Departments'], summary: 'Departments with teams and live capacity telemetry', responses: { '200': { description: 'Department list' } } },
      post: { tags: ['Departments'], summary: 'Create department', responses: { '201': { description: 'Department created' } } },
    },
    '/api/skills': {
      get: { tags: ['Skills'], summary: 'Skill catalog with supply & demand telemetry', responses: { '200': { description: 'Skill list' } } },
      post: { tags: ['Skills'], summary: 'Create skill', responses: { '201': { description: 'Skill created' } } },
    },
    '/api/skills/matrix': { get: { tags: ['Skills'], summary: 'Employee x Skill proficiency heatmap matrix', responses: { '200': { description: 'Matrix' } } } },
    '/api/skills/gap-analysis': { get: { tags: ['Skills'], summary: 'Skill supply vs project requirement gap analysis', responses: { '200': { description: 'Gap analysis' } } } },
    '/api/projects': {
      get: { tags: ['Projects'], summary: 'Project portfolio with staffing readiness', responses: { '200': { description: 'Project list' } } },
      post: { tags: ['Projects'], summary: 'Create project & staffing requirements', responses: { '201': { description: 'Project created' } } },
    },
    '/api/allocations': {
      get: { tags: ['Allocations'], summary: 'List resource allocations', responses: { '200': { description: 'Allocations' } } },
      post: { tags: ['Allocations'], summary: 'Create validated allocation in DB transaction', responses: { '201': { description: 'Allocation created' } } },
    },
    '/api/allocations/validate': { post: { tags: ['Allocations'], summary: '6-point pre-assignment validation & simulation', responses: { '200': { description: 'Validation report' } } } },
    '/api/conflicts': { get: { tags: ['Conflicts'], summary: 'Detected resource conflicts queue', responses: { '200': { description: 'Conflicts list' } } } },
    '/api/conflicts/{id}/resolve': { post: { tags: ['Conflicts'], summary: 'Execute transactional conflict resolution', responses: { '200': { description: 'Conflict resolved' } } } },
    '/api/staffing-requests': {
      get: { tags: ['Staffing'], summary: 'List staffing requests & approval history', responses: { '200': { description: 'Staffing requests' } } },
      post: { tags: ['Staffing'], summary: 'Submit staffing request with backend validation', responses: { '201': { description: 'Staffing request created' } } },
    },
    '/api/staffing-requests/{id}/approve': { post: { tags: ['Staffing'], summary: 'Approve request & create assignment transactionally', responses: { '200': { description: 'Approved' } } } },
    '/api/staffing-requests/{id}/reject': { post: { tags: ['Staffing'], summary: 'Reject staffing request with reason', responses: { '200': { description: 'Rejected' } } } },
    '/api/ai/query': { post: { tags: ['AI Assistant'], summary: 'Natural-language workforce intelligence grounded in live DB', responses: { '200': { description: 'Grounded AI response' } } } },
    '/api/analytics/reports/{reportType}': { get: { tags: ['Analytics'], summary: 'Generate live database report dataset', responses: { '200': { description: 'Report rows' } } } },
    '/api/analytics/export': { get: { tags: ['Analytics'], summary: 'Download RFC-4180 CSV report', responses: { '200': { description: 'CSV file' } } } },
    '/api/notifications': { get: { tags: ['Notifications'], summary: 'User notification center feed', responses: { '200': { description: 'Notifications' } } } },
    '/api/settings/organization': {
      get: { tags: ['Settings'], summary: 'Get organization capacity policy settings', responses: { '200': { description: 'Settings' } } },
      patch: { tags: ['Settings'], summary: 'Update capacity thresholds & recompute', responses: { '200': { description: 'Updated settings' } } },
    },
  },
};
