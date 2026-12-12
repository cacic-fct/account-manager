import {
  ACCOUNT_MANAGER_ADMIN_PERMISSIONS,
  AccountManagerPermission,
  AccountManagerKeycloakRole,
  KEYCLOAK_PERMISSION_CLIENTS,
  isKeycloakBackedPermission,
  isKeycloakBackedRoleName,
  isPermissionGroupKey,
  PERMISSION_GROUP_CATALOG,
  parseKeycloakPermissionId,
} from '@cacic/shared-types';
import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { getPermissionGroupDefinition } from '../../keycloak-permissions/keycloak-permissions.helpers';
import { KeycloakService } from './keycloak.service';

@Injectable()
export class AccountPermissionService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly keycloakService: KeycloakService,
  ) {}

  async hasAnyActivePermission(userId: string, permissions: readonly string[], now = new Date()): Promise<boolean> {
    const normalizedPermissions = this.normalizePermissionList(permissions);
    if (normalizedPermissions.length === 0) {
      return false;
    }

    if (await this.hasAccountManagerSuperAdminAccess(userId)) {
      return true;
    }

    if (await this.hasAnyKeycloakBackedPermission(userId, normalizedPermissions)) {
      return true;
    }

    return this.hasAnyDbManagedPermission(userId, this.getDbManagedPermissions(normalizedPermissions), now);
  }

  async hasAllActivePermissions(userId: string, permissions: readonly string[], now = new Date()): Promise<boolean> {
    const normalizedPermissions = this.normalizePermissionList(permissions);
    if (normalizedPermissions.length === 0) {
      return false;
    }

    if (await this.hasAccountManagerSuperAdminAccess(userId)) {
      return true;
    }

    const keycloakBackedPermissions = normalizedPermissions.filter(isKeycloakBackedPermission);
    const dbManagedPermissions = this.getDbManagedPermissions(normalizedPermissions);
    const [keycloakResults, dbResults] = await Promise.all([
      Promise.all(keycloakBackedPermissions.map((permission) => this.hasKeycloakBackedPermission(userId, permission))),
      Promise.all(dbManagedPermissions.map((permission) => this.hasAnyDbManagedPermission(userId, [permission], now))),
    ]);

    return [...keycloakResults, ...dbResults].every(Boolean);
  }

  async hasAccountManagerSuperAdminGrant(userId: string): Promise<boolean> {
    return this.hasKeycloakSuperAdminBootstrapFallbackAccess(userId);
  }

  async hasAccountManagerSuperAdminAccess(userId: string): Promise<boolean> {
    return this.hasKeycloakSuperAdminBootstrapFallbackAccess(userId);
  }

  async hasKeycloakSuperAdminBootstrapAccess(userId: string): Promise<boolean> {
    const userRoles = await this.keycloakService.getUserRoles(userId);
    return userRoles.includes(AccountManagerKeycloakRole.SuperAdmin);
  }

  async hasAccountManagerAdminAccess(userId: string, now = new Date()): Promise<boolean> {
    return this.hasAnyActivePermission(userId, ACCOUNT_MANAGER_ADMIN_PERMISSIONS, now);
  }

  async hasDiscordAdminAccess(userId: string, now = new Date()): Promise<boolean> {
    return (
      (await this.hasAccountManagerSuperAdminAccess(userId)) ||
      (await this.hasAnyActivePermission(
        userId,
        [AccountManagerPermission.DiscordManagementRead, AccountManagerPermission.DiscordManagementUpdate],
        now,
      ))
    );
  }

  async canAssignPermission(actorId: string, permission: string, now = new Date()): Promise<boolean> {
    return this.canManagePermission(actorId, permission, AccountManagerPermission.PermissionGrantAssign, now);
  }

  async canRevokePermission(actorId: string, permission: string, now = new Date()): Promise<boolean> {
    return this.canManagePermission(actorId, permission, AccountManagerPermission.PermissionGrantRevoke, now);
  }

  private async canManagePermission(
    actorId: string,
    permission: string,
    operationPermission: string,
    now: Date,
  ): Promise<boolean> {
    const parsedPermission = parseKeycloakPermissionId(permission);
    if (!parsedPermission) {
      return false;
    }

    if (!(await this.hasAnyActivePermission(actorId, [operationPermission], now))) {
      return false;
    }

    if (await this.hasClientSuperAdminPermission(actorId, parsedPermission.clientId)) {
      return true;
    }

    if (isKeycloakBackedRoleName(parsedPermission.roleName)) {
      return false;
    }

    if (isKeycloakBackedPermission(permission)) {
      return this.hasAnyEffectiveKeycloakPermission(actorId, [permission], now);
    }

    return this.hasAnyDbManagedPermission(actorId, [permission], now);
  }

  async hasClientSuperAdminPermission(userId: string, clientId: string): Promise<boolean> {
    try {
      const userRoles = await this.keycloakService.getUserClientRoles(userId, clientId);
      return userRoles.includes(AccountManagerKeycloakRole.SuperAdmin);
    } catch {
      return false;
    }
  }

  private async hasAnyDbManagedPermission(userId: string, permissions: readonly string[], now: Date): Promise<boolean> {
    if (permissions.length === 0) {
      return false;
    }

    const dbManagedPermissions = this.getDbManagedPermissions(permissions);
    if (dbManagedPermissions.length === 0) {
      return false;
    }

    if (await this.hasAnyDirectPermissionGrant(userId, dbManagedPermissions, now)) {
      return true;
    }

    if (await this.hasAnyGroupPermissionGrant(userId, dbManagedPermissions, now)) {
      return true;
    }

    try {
      return await this.hasAnyEffectiveKeycloakPermission(userId, dbManagedPermissions, now);
    } catch {
      return false;
    }
  }

  private async hasAnyEffectiveKeycloakPermission(
    userId: string,
    permissions: readonly string[],
    now: Date,
  ): Promise<boolean> {
    const rolesByClient = new Map<string, Set<string>>();
    for (const permission of permissions) {
      const parsed = parseKeycloakPermissionId(permission);
      if (!parsed || !KEYCLOAK_PERMISSION_CLIENTS.some((client) => client.clientId === parsed.clientId)) {
        continue;
      }
      const roles = rolesByClient.get(parsed.clientId) ?? new Set<string>();
      roles.add(parsed.roleName);
      rolesByClient.set(parsed.clientId, roles);
    }

    const results = await Promise.all(
      [...rolesByClient.keys()].map(async (clientId) => {
        try {
          // Effective roles include direct, group, parent-group, and composite assignments.
          const roles = await this.keycloakService.getUserClientRoles(userId, clientId);
          return { clientId, roles };
        } catch {
          return { clientId, roles: [] };
        }
      }),
    );
    const livePermissions = results.flatMap(({ clientId, roles }) =>
      roles.filter((role) => rolesByClient.get(clientId)?.has(role)).map((role) => `${clientId}:${role}`),
    );
    if (livePermissions.length === 0) {
      return false;
    }
    return this.hasValidSource(userId, livePermissions, now);
  }

  private async hasValidSource(userId: string, permissions: string[], now: Date): Promise<boolean> {
    // A composite can span clients. Check validity at the mapping that supplied the role.
    const window = { deletedAt: true, validFrom: true, validUntil: true, permission: true } as const;
    const membershipWindow = { deletedAt: true, mandateStart: true, mandateEnd: true } as const;
    const [direct, memberships, groupGrants] = await Promise.all([
      this.prisma.keycloakPermissionGrant.findMany({
        where: { userId },
        select: { ...window, studentEntityMembership: { select: membershipWindow } },
      }),
      this.prisma.studentEntityMembership.findMany({
        where: { userId },
        select: { entity: true, ...membershipWindow },
      }),
      this.prisma.keycloakGroupPermissionGrant.findMany({
        where: { groupKey: { in: PERMISSION_GROUP_CATALOG.map((group) => group.key) } },
        select: { ...window, keycloakGroupId: true },
      }),
    ]);

    const activeMembership = (membership: { deletedAt: Date | null; mandateStart: Date; mandateEnd: Date | null }) =>
      !membership.deletedAt &&
      membership.mandateStart <= now &&
      (!membership.mandateEnd || membership.mandateEnd > now);
    const activeGrant = (grant: { deletedAt: Date | null; validFrom: Date | null; validUntil: Date | null }) =>
      !grant.deletedAt && (!grant.validFrom || grant.validFrom <= now) && (!grant.validUntil || grant.validUntil > now);

    // A newer active record supersedes historical revocations of the same mapping.
    const inactiveDirect = inactiveKeys(
      direct,
      (grant) => grant.permission,
      (grant) =>
        activeGrant(grant) && (!grant.studentEntityMembership || activeMembership(grant.studentEntityMembership)),
    );
    const inactiveMemberships = inactiveKeys(
      memberships.filter((membership) => isPermissionGroupKey(membership.entity)),
      (membership) => membership.entity,
      activeMembership,
    );
    const inactiveIds = new Set<string>();
    for (const key of inactiveMemberships) {
      if (isPermissionGroupKey(key)) inactiveIds.add(getPermissionGroupDefinition(key).keycloakGroupId);
    }
    const inactiveGroups = inactiveKeys(
      groupGrants,
      (grant) => grant.keycloakGroupId + ':' + grant.permission,
      activeGrant,
    );
    if (!inactiveDirect.size && !inactiveGroups.size && !inactiveIds.size) return true;

    const groups = await this.keycloakService.getUserGroupMemberships(userId);
    const origins = await this.keycloakService.getRoleOrigins({ userId, groups });
    return permissions.some((permission) =>
      origins[permission]?.some(({ membershipId, groupId, rootPermission }) => {
        if (membershipId && inactiveIds.has(membershipId)) return false;
        if (!rootPermission) return true; // Realm or unmanaged client composite.
        return groupId ? !inactiveGroups.has(groupId + ':' + rootPermission) : !inactiveDirect.has(rootPermission);
      }),
    );
  }

  private async hasKeycloakSuperAdminBootstrapFallbackAccess(userId: string): Promise<boolean> {
    try {
      return await this.hasKeycloakSuperAdminBootstrapAccess(userId);
    } catch {
      return false;
    }
  }

  private async hasAnyDirectPermissionGrant(
    userId: string,
    permissions: readonly string[],
    now: Date,
  ): Promise<boolean> {
    const grant = await this.prisma.keycloakPermissionGrant.findFirst({
      where: {
        userId,
        deletedAt: null,
        OR: [
          { studentEntityMembershipId: null },
          {
            studentEntityMembership: {
              is: {
                deletedAt: null,
                mandateStart: { lte: now },
                OR: [{ mandateEnd: null }, { mandateEnd: { gt: now } }],
              },
            },
          },
        ],
        permission: { in: [...permissions] },
        AND: [
          { OR: [{ validFrom: null }, { validFrom: { lte: now } }] },
          { OR: [{ validUntil: null }, { validUntil: { gt: now } }] },
        ],
      },
      select: { id: true },
    });

    return !!grant;
  }

  private async hasAnyGroupPermissionGrant(
    userId: string,
    permissions: readonly string[],
    now: Date,
  ): Promise<boolean> {
    const memberships = await this.prisma.studentEntityMembership.findMany({
      where: {
        userId,
        deletedAt: null,
        mandateStart: { lte: now },
        OR: [{ mandateEnd: null }, { mandateEnd: { gt: now } }],
      },
      select: { entity: true },
    });

    const groupKeys = [...new Set(memberships.map((membership) => membership.entity).filter(isPermissionGroupKey))];
    if (groupKeys.length === 0) {
      return false;
    }

    const grant = await this.prisma.keycloakGroupPermissionGrant.findFirst({
      where: {
        groupKey: { in: groupKeys },
        deletedAt: null,
        permission: { in: [...permissions] },
        OR: [{ validFrom: null }, { validFrom: { lte: now } }],
        AND: [{ OR: [{ validUntil: null }, { validUntil: { gt: now } }] }],
      },
      select: { id: true },
    });

    return !!grant;
  }

  private normalizePermissionList(permissions: readonly string[]): string[] {
    return [
      ...new Set(permissions.map((permission) => permission.trim()).filter((permission) => permission.length > 0)),
    ];
  }

  private getDbManagedPermissions(permissions: readonly string[]): string[] {
    return permissions.filter((permission) => !isKeycloakBackedPermission(permission));
  }

  private async hasAnyKeycloakBackedPermission(userId: string, permissions: readonly string[]): Promise<boolean> {
    const keycloakBackedPermissions = permissions.filter(isKeycloakBackedPermission);
    if (keycloakBackedPermissions.length === 0) {
      return false;
    }

    const results = await Promise.all(
      keycloakBackedPermissions.map((permission) => this.hasKeycloakBackedPermission(userId, permission)),
    );
    return results.some(Boolean);
  }

  private async hasKeycloakBackedPermission(userId: string, permission: string): Promise<boolean> {
    const parsedPermission = parseKeycloakPermissionId(permission);
    if (!parsedPermission || !isKeycloakBackedPermission(permission)) {
      return false;
    }

    try {
      const userRoles = await this.keycloakService.getUserClientRoles(userId, parsedPermission.clientId);
      return userRoles.includes(parsedPermission.roleName);
    } catch {
      return false;
    }
  }
}

function inactiveKeys<T>(rows: T[], key: (row: T) => string, active: (row: T) => boolean): Set<string> {
  const inactive = new Set(rows.map(key));
  for (const row of rows) {
    if (active(row)) inactive.delete(key(row));
  }
  return inactive;
}
