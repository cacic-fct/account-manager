import { BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { KeycloakService } from './keycloak.service';
import { ApplicationVisibilityService } from './application-visibility.service';

describe('ApplicationVisibilityService', () => {
  const clients = [{ id: 'a' }, { id: 'b' }];
  const upsert = jest.fn();
  const findUnique = jest.fn();
  const service = new ApplicationVisibilityService(
    { getUserApplications: () => Promise.resolve(clients) } as unknown as KeycloakService,
    { applicationVisibility: { findUnique, upsert } } as unknown as PrismaService,
  );

  it('distinguishes unconfigured, selected and explicitly empty lists', async () => {
    findUnique
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ visibleClientIds: ['b'] })
      .mockResolvedValueOnce({ visibleClientIds: [] });
    const visible = async () => (await service.list('user')).filter((row) => row.visible).map((row) => row.client.id);
    expect(await visible()).toEqual(['a', 'b']);
    expect(await visible()).toEqual(['b']);
    expect(await visible()).toEqual([]);
  });

  it('rejects ineligible IDs before replacing the selection', async () => {
    await expect(service.save('admin', ['unknown'])).rejects.toThrow(BadRequestException);
    expect(upsert).not.toHaveBeenCalled();
    await service.save('admin', ['b']);
    expect(upsert).toHaveBeenCalledWith({
      where: { id: 1 },
      create: { id: 1, visibleClientIds: ['b'] },
      update: { visibleClientIds: ['b'] },
    });
  });
});
