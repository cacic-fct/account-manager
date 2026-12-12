import { resolveRoleOrigins } from './role-origins';

describe('Keycloak role origins', () => {
  it('keeps direct and sibling membership paths through a shared parent and recursive realm composite', async () => {
    const role = { id: 'read', name: 'poll#read', clientRole: true, containerId: 'uuid' };
    const root = { id: 'root', name: 'editor', composite: true };
    const data: Record<string, unknown> = {
      'users/person/role-mappings': { clientMappings: { voto: { mappings: [role] } } },
      'groups/a': { path: '/Team/A', parentId: 'team' },
      'groups/b': { path: '/Team/B', parentId: 'team' },
      'groups/a/role-mappings': {},
      'groups/b/role-mappings': {},
      'groups/team': { path: '/Team' },
      'groups/team/role-mappings': { realmMappings: [root] },
      'roles-by-id/root/composites': [{ id: 'nested', name: 'nested', composite: true }],
      'roles-by-id/nested/composites': [root, role, { ...role, id: 'hidden', name: 'uma_protection' }],
    };
    const requests: string[] = [];
    const origins = await resolveRoleOrigins(
      {
        userId: 'person',
        groups: [
          { id: 'a', name: 'A' },
          { id: 'b', name: 'B' },
        ],
      },
      new Map([['uuid', 'cacic-voto']]),
      <T>(path: string) => {
        requests.push(path);
        return Promise.resolve(data[path] as T);
      },
    );
    expect(origins).toEqual({
      'cacic-voto:poll#read': [
        { rootPermission: 'cacic-voto:poll#read' },
        expect.objectContaining({ membershipId: 'a', groupId: 'team', composite: 'editor' }),
        expect.objectContaining({ membershipId: 'b', groupId: 'team', composite: 'editor' }),
      ],
    });
    expect(requests.filter((path) => path === 'groups/team/role-mappings')).toHaveLength(1);
  });
});
