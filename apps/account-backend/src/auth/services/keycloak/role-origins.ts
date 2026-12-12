import {
  HIDDEN_KEYCLOAK_ROLE_NAMES,
  buildKeycloakPermissionId,
  type KeycloakPermissionOrigin,
  type KeycloakPermissionOrigins,
} from '@cacic/shared-types';
import type { KeycloakGroup, KeycloakRole } from './keycloak.types';

export type RoleTarget = { userId: string; groups: KeycloakGroup[] } | { groupId: string };
type Group = KeycloakGroup & { parentId?: string };
interface Mappings {
  realmMappings?: KeycloakRole[];
  clientMappings?: Record<string, { mappings: KeycloakRole[] }>;
}

// Cache reads only within one snapshot. Separate membership paths may share an ancestor.
export async function resolveRoleOrigins(
  target: RoleTarget,
  clients: ReadonlyMap<string, string>,
  read: <T>(path: string) => Promise<T>,
): Promise<KeycloakPermissionOrigins> {
  const origins: KeycloakPermissionOrigins = {};
  const requests = new Map<string, Promise<unknown>>();
  function load<T>(path: string): Promise<T> {
    const pending = requests.get(path) ?? read<T>(path);
    requests.set(path, pending);
    return pending as Promise<T>;
  }

  function permissionOf(role: KeycloakRole) {
    const client = role.clientRole && role.containerId && clients.get(role.containerId);
    if (!client || HIDDEN_KEYCLOAK_ROLE_NAMES.some((name) => name === role.name)) return undefined;
    return buildKeycloakPermissionId(client, role.name);
  }

  async function collect(path: string, source: KeycloakPermissionOrigin) {
    const mappings = await load<Mappings>(path + '/role-mappings');
    const roots = [
      ...(mappings.realmMappings ?? []),
      ...Object.values(mappings.clientMappings ?? {}).flatMap((client) => client.mappings),
    ];
    for (const root of roots) {
      const rootPermission = permissionOf(root);
      const visited = new Set<string>();
      const pending = [root];
      while (pending.length) {
        const role = pending.pop();
        if (!role?.id) throw new Error('Incomplete Keycloak role mapping');
        if (visited.has(role.id)) continue;
        visited.add(role.id);
        const permission = permissionOf(role);
        if (permission) {
          const origin = { ...source, rootPermission, composite: role === root ? undefined : root.name };
          (origins[permission] ??= []).push(origin);
        }
        if (role.composite) {
          pending.push(...(await load<KeycloakRole[]>(`roles-by-id/${encodeURIComponent(role.id)}/composites`)));
        }
      }
    }
  }

  if ('userId' in target) {
    await collect(`users/${encodeURIComponent(target.userId)}`, {});
  }
  const ids = 'userId' in target ? target.groups.map(({ id }) => id) : [target.groupId];
  for (const membershipId of ids) {
    let id: string | undefined = membershipId;
    let membershipPath: string | undefined;
    const visited = new Set<string>();
    while (id) {
      if (visited.has(id)) throw new Error('Cyclic Keycloak group ancestry');
      visited.add(id);
      const path = `groups/${encodeURIComponent(id)}`;
      const group: Group = await load<Group>(path);
      membershipPath ??= group.path ?? group.name;
      await collect(path, { groupId: id, groupPath: group.path ?? group.name, membershipId, membershipPath });
      id = group.parentId;
    }
  }
  return origins;
}
