import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import {
  AccountManagerPermission,
  KEYCLOAK_PERMISSION_CLIENTS,
  type KeycloakPermissionLiveAccess,
  type KeycloakPermissionOrigin,
} from '@cacic/shared-types';

export function directRemovalNotice(access: KeycloakPermissionLiveAccess | null, permission: string): string {
  const inherited = access?.origins[permission]?.some((origin) => origin.groupId || origin.composite);
  return inherited ? ' A permissão continuará ativa por herança.' : '';
}

function groupName(path?: string): string {
  return path?.split('/').filter(Boolean).at(-1) ?? 'grupo';
}

function describeOrigin(origin: KeycloakPermissionOrigin, managed: boolean, groupId?: string) {
  const { groupPath, membershipPath, composite } = origin;
  if (origin.groupId && origin.groupId !== groupId) {
    const parent = !groupId && origin.membershipId && origin.membershipId !== origin.groupId;
    const via = parent ? ` via ${groupName(membershipPath)}` : '';
    return {
      icon: 'groups',
      label: `Herdada de ${groupName(groupPath)}${via}`,
      detail: composite ? `Função composta “${composite}”` : '',
    };
  }
  if (composite) {
    return { icon: 'account_tree', label: `Herdada da função “${composite}”`, detail: '' };
  }
  return { icon: 'key', label: managed ? 'Direta no Account Manager' : 'Direta no Keycloak', detail: '' };
}

@Component({
  selector: 'app-effective-permissions',
  imports: [MatIconModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @for (app of applications(); track app.clientId) {
      <section>
        <h4 [attr.aria-level]="headingLevel()">{{ app.label }}</h4>
        <dl>
          @for (row of app.rows; track row.permission) {
            <div class="role">
              <dt>
                {{ row.label }}
                @if (row.superAdmin) {
                  <small>Inclui todas as permissões administrativas do Account Manager.</small>
                }
              </dt>
              @for (source of row.sources; track $index) {
                <dd>
                  <mat-icon>{{ source.icon }}</mat-icon>
                  <span
                    >{{ source.label }}
                    @if (source.detail) {
                      <small>{{ source.detail }}</small>
                    }
                  </span>
                </dd>
              } @empty {
                <dd>Origem não identificada no Keycloak</dd>
              }
            </div>
          }
        </dl>
      </section>
    } @empty {
      <p>Nenhuma permissão efetiva nos sistemas gerenciados.</p>
    }
  `,
  styleUrl: './effective-permissions.component.scss',
})
export class EffectivePermissionsComponent {
  readonly access = input.required<KeycloakPermissionLiveAccess>();
  readonly grants = input<readonly { permission: string; status: string; source: string }[]>([]);
  readonly groupId = input<string>();
  readonly headingLevel = input<2 | 4>(4);

  protected readonly applications = computed(() => {
    const access = this.access();
    const managed = new Set(
      this.grants()
        .filter((grant) => grant.status === 'active' && grant.source !== 'keycloak')
        .map((grant) => grant.permission),
    );
    return KEYCLOAK_PERMISSION_CLIENTS.map(({ clientId, label }) => {
      const rows = access.permissions
        .filter((permission) => permission.startsWith(clientId + ':'))
        .map((permission) => ({
          permission,
          label: access.labels[permission] ?? permission,
          superAdmin: permission === AccountManagerPermission.SuperAdmin,
          sources: (access.origins[permission] ?? []).map((origin) =>
            describeOrigin(origin, managed.has(permission), this.groupId()),
          ),
        }));
      return { clientId, label, rows };
    }).filter((app) => app.rows.length);
  });
}
