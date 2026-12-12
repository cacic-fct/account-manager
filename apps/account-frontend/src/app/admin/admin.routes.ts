import { Routes } from '@angular/router';

export const adminRoutes: Routes = [
  {
    path: '',
    loadComponent: () => import('./admin.component').then((m) => m.AdminComponent),
  },
  {
    path: 'applications',
    loadComponent: () => import('./application-visibility.component').then((m) => m.ApplicationVisibilityComponent),
  },
  {
    path: 'student-verification',
    loadComponent: () =>
      import('./student-verification/admin-student-verification.component').then(
        (m) => m.AdminStudentVerificationComponent,
      ),
  },
  {
    path: 'discord-integration',
    loadComponent: () =>
      import('./discord-integration/discord-integration.component').then((m) => m.DiscordIntegrationComponent),
  },
  {
    path: 'discord-role-overrides',
    loadComponent: () =>
      import('./discord-managed-role-overrides/discord-managed-role-overrides.component').then(
        (m) => m.DiscordManagedRoleOverridesComponent,
      ),
  },
  {
    path: 'lgpd',
    loadComponent: () => import('./admin-lgpd.component').then((m) => m.AdminLgpdComponent),
  },
  {
    path: 'account-deletion',
    loadComponent: () =>
      import('./account-deletion/admin-account-deletion.component').then((m) => m.AdminAccountDeletionComponent),
  },
  {
    path: 'account-merges',
    loadComponent: () =>
      import('./account-merges/admin-account-merges.component').then((m) => m.AdminAccountMergesComponent),
  },
  {
    path: 'keycloak-permissions',
    loadComponent: () =>
      import('./keycloak-permissions/keycloak-permissions.component').then((m) => m.KeycloakPermissionsComponent),
  },
];
