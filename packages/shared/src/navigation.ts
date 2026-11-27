export type UserRoleCode =
  | 'SUPER_ADMIN'
  | 'EXECUTIVE'
  | 'RESOURCE_MANAGER'
  | 'DEPT_MANAGER'
  | 'PROJECT_MANAGER'
  | 'EMPLOYEE'
  | 'AUDITOR';

export type NotificationSeverity = 'INFO' | 'SUCCESS' | 'WARNING' | 'CRITICAL';

export interface AppNotificationItem {
  readonly id: string;
  readonly title: string;
  readonly message: string;
  readonly severity: NotificationSeverity;
  readonly category: 'SYSTEM' | 'SPATIAL' | 'WORKSPACE' | 'DESIGN';
  readonly createdAt: string;
  readonly read: boolean;
  readonly actionPath?: string;
}
