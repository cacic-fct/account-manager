import { AccountManagerPermission } from '@cacic/shared-types';
import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AccountPermissionGuard } from '../auth/guards/account-permission.guard';
import { CurrentUserGuard } from '../auth/guards/current-user.guard';
import { AccountPermissionService } from '../auth/services/account-permission.service';
import { LgpdController } from './lgpd.controller';
import { LgpdService } from './lgpd.service';

describe('LGPD administrative permissions', () => {
  const session = { user: { keycloakId: 'admin', email: 'admin@example.org', isOnboarded: true }, destroy: jest.fn() };

  it.each([
    [AccountManagerPermission.LgpdExportRead, true, false, false],
    [AccountManagerPermission.LgpdExportCreate, true, true, false],
    [AccountManagerPermission.LgpdExportDownload, true, false, true],
    [AccountManagerPermission.AccountDeletionUpdate, false, false, false],
  ] as const)('checks %s', async (grant, canRead, canCreate, canDownload) => {
    const permissions = {
      hasAnyActivePermission: (_id: string, required: string[]) => Promise.resolve(required.includes(grant)),
      hasAccountManagerSuperAdminAccess: () => Promise.resolve(false),
    } as unknown as AccountPermissionService;
    const controller = new LgpdController({} as LgpdService, permissions);
    expect(await controller.exportAccess(session)).toEqual({ canRead, canCreate, canDownload });

    const guard = new AccountPermissionGuard(permissions, new Reflector(), {
      canActivate: () => Promise.resolve(true),
    } as unknown as CurrentUserGuard);
    for (const [method, allowed] of [
      ['getAdminRequests', canRead],
      ['createAdminRequest', canCreate],
      ['downloadAdminFile', canDownload],
    ] as const) {
      const result = guard.canActivate({
        // Nest reads decorator metadata from the original, unbound handler.
        // eslint-disable-next-line @typescript-eslint/unbound-method
        getHandler: () => controller[method],
        getClass: () => LgpdController,
        switchToHttp: () => ({ getRequest: () => ({ session }) }),
      } as unknown as ExecutionContext);
      if (allowed) await expect(result).resolves.toBe(true);
      else await expect(result).rejects.toBeInstanceOf(ForbiddenException);
    }
  });
});
